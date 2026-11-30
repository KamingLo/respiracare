"use client";

import { LocateFixed, MapPin, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Screen } from "@/components/screen";
import { KELURAHAN, PUSKESMAS, type Puskesmas } from "@/lib/data";

const NEARBY_RADIUS_KM = 50;
const BANJARMASIN_FALLBACK_BOUNDS = {
  south: -3.42,
  west: 114.52,
  north: -3.25,
  east: 114.65,
};
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

interface Location {
  lat: number;
  lng: number;
  label: string;
}

interface LocatedPuskesmas extends Puskesmas {
  lat: number;
  lng: number;
}

function distanceKm(from: Location, to: { lat: number; lng: number }): number {
  const toRadians = (degrees: number) => degrees * (Math.PI / 180);
  const latDelta = toRadians(to.lat - from.lat);
  const lngDelta = toRadians(to.lng - from.lng);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(toRadians(from.lat)) *
      Math.cos(toRadians(to.lat)) *
      Math.sin(lngDelta / 2) ** 2;
  const clampedA = Math.min(1, a);
  return 6371 * 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));
}

function formatDistance(distance: number): string {
  return distance < 1
    ? `${Math.round(distance * 1000)} m`
    : `${distance.toFixed(1)} km`;
}

function roundedCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function isWithinBanjarmasin(location: Location): boolean {
  return (
    location.lat >= BANJARMASIN_FALLBACK_BOUNDS.south &&
    location.lat <= BANJARMASIN_FALLBACK_BOUNDS.north &&
    location.lng >= BANJARMASIN_FALLBACK_BOUNDS.west &&
    location.lng <= BANJARMASIN_FALLBACK_BOUNDS.east
  );
}

function overpassQueryFor(location: Location): string {
  const lat = roundedCoordinate(location.lat);
  const lng = roundedCoordinate(location.lng);
  const latRadius = NEARBY_RADIUS_KM / 111.32;
  const lngRadius =
    NEARBY_RADIUS_KM / (111.32 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  const bounds = [
    Math.max(-90, lat - latRadius),
    Math.max(-180, lng - lngRadius),
    Math.min(90, lat + latRadius),
    Math.min(180, lng + lngRadius),
  ]
    .map((coordinate) => coordinate.toFixed(4))
    .join(",");
  return `[out:json][timeout:15];(nwr["name"~"puskesmas",i](${bounds}););out center tags;`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseOverpassFacilities(payload: unknown): LocatedPuskesmas[] {
  if (!isRecord(payload) || !Array.isArray(payload.elements)) {
    throw new Error("Format data OpenStreetMap tidak valid.");
  }

  const facilities = payload.elements.flatMap((element): LocatedPuskesmas[] => {
    if (!isRecord(element) || !isRecord(element.tags)) return [];
    const name = element.tags.name;
    if (typeof name !== "string" || !name.toLowerCase().includes("puskesmas")) return [];

    const center = isRecord(element.center) ? element.center : null;
    const lat = typeof element.lat === "number" ? element.lat : center?.lat;
    const lng = typeof element.lon === "number" ? element.lon : center?.lon;
    if (
      typeof lat !== "number" ||
      typeof lng !== "number" ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return [];
    }

    const type = typeof element.type === "string" ? element.type : null;
    const id =
      typeof element.id === "number" && type ? `osm-${type}-${element.id}` : null;
    if (!id) return [];

    return [{
      id,
      name,
      distance: "Belum dihitung",
      hours: "Jam layanan cek di peta",
      mapsQuery: `${lat},${lng}`,
      lat,
      lng,
    }];
  });

  facilities.sort((a, b) => {
    if (a.name.toLowerCase() === "puskesmas") return 1;
    if (b.name.toLowerCase() === "puskesmas") return -1;
    return 0;
  });

  const uniqueFacilities: LocatedPuskesmas[] = [];
  for (const facility of facilities) {
    const duplicate = uniqueFacilities.some(
      (existing) =>
        distanceKm(
          { lat: existing.lat, lng: existing.lng, label: "" },
          { lat: facility.lat, lng: facility.lng },
        ) < 0.025,
    );
    if (!duplicate) uniqueFacilities.push(facility);
  }

  return uniqueFacilities;
}

function sameFacilityLocation(a: Puskesmas, b: Puskesmas): boolean {
  if (
    typeof a.lat !== "number" ||
    typeof a.lng !== "number" ||
    typeof b.lat !== "number" ||
    typeof b.lng !== "number"
  ) {
    return false;
  }
  return distanceKm(
    { lat: a.lat, lng: a.lng, label: "" },
    { lat: b.lat, lng: b.lng },
  ) < 0.025;
}

function sameFacility(a: Puskesmas, b: Puskesmas): boolean {
  const sameName = a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
  const aHasCoordinates = typeof a.lat === "number" && typeof a.lng === "number";
  const bHasCoordinates = typeof b.lat === "number" && typeof b.lng === "number";
  return (
    (sameName && (!aHasCoordinates || !bHasCoordinates)) ||
    sameFacilityLocation(a, b)
  );
}

async function loadOverpassFacilities(
  location: Location,
  signal: AbortSignal,
): Promise<Puskesmas[]> {
  const failures: string[] = [];
  let receivedValidResponse = false;
  const query = overpassQueryFor(location);
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const requestController = new AbortController();
    const abortRequest = () => requestController.abort();
    signal.addEventListener("abort", abortRequest, { once: true });
    const timeout = window.setTimeout(abortRequest, 10_000);

    try {
      const response = await fetch(
        `${endpoint}?data=${encodeURIComponent(query)}`,
        { signal: requestController.signal },
      );
      if (!response.ok) throw new Error(`Layanan peta merespons ${response.status}.`);
      const payload: unknown = await response.json();
      const facilities = parseOverpassFacilities(payload).filter(
        (facility) =>
          typeof facility.lat === "number" &&
          typeof facility.lng === "number" &&
          distanceKm(location, { lat: facility.lat, lng: facility.lng }) <= NEARBY_RADIUS_KM,
      );
      receivedValidResponse = true;
      if (facilities.length > 0) return facilities;
    } catch (error) {
      if (signal.aborted) throw error;
      failures.push(error instanceof Error ? error.message : "Koneksi ke layanan peta gagal.");
    } finally {
      window.clearTimeout(timeout);
      signal.removeEventListener("abort", abortRequest);
    }
  }

  if (receivedValidResponse) return [];
  throw new Error(`Data peta langsung tidak tersedia (${failures.join(" ")})`);
}

function combineFacilities(fromMap: Puskesmas[], includeBanjarmasinFallback: boolean): Puskesmas[] {
  const facilities = [...fromMap];
  if (!includeBanjarmasinFallback) return facilities;
  for (const fallback of PUSKESMAS) {
    const duplicate = facilities.some((facility) => sameFacility(facility, fallback));
    if (!duplicate) facilities.push(fallback);
  }
  return facilities;
}

export function KlinikList() {
  const [location, setLocation] = useState<Location | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [selectedKelurahanId, setSelectedKelurahanId] = useState("");
  const [facilitySearch, setFacilitySearch] = useState<{
    key: string;
    facilities: Puskesmas[];
    error: string | null;
  } | null>(null);
  const locationRequestId = useRef(0);
  const autoLocateStarted = useRef(false);

  const locationKey = location ? `${location.lat},${location.lng}` : null;

  useEffect(() => {
    const key = locationKey;
    if (!location || !key) return;

    const controller = new AbortController();
    loadOverpassFacilities(location, controller.signal)
      .then((facilities) => {
        if (!controller.signal.aborted) {
          setFacilitySearch({ key, facilities, error: null });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setFacilitySearch({
          key,
          facilities: [],
          error: error instanceof Error ? error.message : "Daftar Puskesmas dari peta gagal dimuat.",
        });
      });
    return () => controller.abort();
  }, [location, locationKey]);

  const activeFacilitySearch =
      locationKey && facilitySearch?.key === locationKey
      ? facilitySearch
      : null;
  const facilityError = activeFacilitySearch?.error ?? null;
  const loadingFacilities = Boolean(location && !activeFacilitySearch);

  const allFacilities = useMemo(
    () => {
      if (!location) return [];
      return combineFacilities(
        activeFacilitySearch?.facilities ?? [],
        isWithinBanjarmasin(location),
      );
    },
    [activeFacilitySearch, location],
  );
  const nearbyPuskesmas = useMemo(
    () =>
      allFacilities.map((puskesmas, index) => {
        const distance =
          location &&
          typeof puskesmas.lat === "number" &&
          typeof puskesmas.lng === "number"
            ? distanceKm(location, { lat: puskesmas.lat, lng: puskesmas.lng })
            : null;
        return { ...puskesmas, distance, index };
      }).sort((a, b) => {
        if (a.distance === null) return b.distance === null ? a.index - b.index : 1;
        if (b.distance === null) return -1;
        return a.distance - b.distance;
      }),
    [allFacilities, location],
  );

  const locateDevice = useCallback(() => {
    const requestId = ++locationRequestId.current;
    if (!navigator.geolocation) {
      setLocation(null);
      setLocationError("Perangkat ini tidak mendukung akses lokasi.");
      return;
    }

    setLocation(null);
    setSelectedKelurahanId("");
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (requestId !== locationRequestId.current) return;
        setSelectedKelurahanId("");
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          label: "lokasi perangkat",
        });
        setLocating(false);
      },
      (geoError) => {
        if (requestId !== locationRequestId.current) return;
        const message =
          geoError.code === geoError.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Izinkan akses lokasi atau pilih kelurahan."
            : geoError.code === geoError.POSITION_UNAVAILABLE
              ? "Lokasi perangkat tidak tersedia. Coba lagi atau pilih kelurahan."
              : "Permintaan lokasi terlalu lama. Coba lagi atau pilih kelurahan.";
        setLocationError(message);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }, []);

  useEffect(() => {
    if (autoLocateStarted.current) return;
    autoLocateStarted.current = true;
    locateDevice();
  }, [locateDevice]);

  function selectKelurahan(id: string) {
    locationRequestId.current += 1;
    setSelectedKelurahanId(id);
    setLocationError(null);
    setLocating(false);
    const kelurahan = KELURAHAN.find((item) => item.id === id);
    setLocation(
      kelurahan
        ? { lat: kelurahan.lat, lng: kelurahan.lng, label: kelurahan.name }
        : null,
    );
  }

  return (
    <Screen tab="klinik">
      <header>
        <p className="t-body text-ink-soft">Cari layanan kesehatan di sekitar Anda</p>
        <h1 className="t-screen lg:text-[32px] lg:leading-10">Puskesmas Terdekat</h1>
      </header>

      <section className="flex flex-col gap-3 rounded-card border border-line bg-white p-4 lg:flex-row lg:items-end lg:p-5">
        <div className="flex flex-1 flex-col gap-2">
          <label htmlFor="clinic-location" className="t-chip">
            Atau pilih kelurahan
          </label>
          <select
            id="clinic-location"
            value={selectedKelurahanId}
            onChange={(event) => selectKelurahan(event.target.value)}
            className="t-body h-11 min-w-0 rounded-2xl border border-line bg-surface px-3 text-ink disabled:opacity-60"
          >
            <option value="">Pilih kelurahan</option>
            {KELURAHAN.map((kelurahan) => (
              <option key={kelurahan.id} value={kelurahan.id}>
                {kelurahan.name} • Kec. {kelurahan.kecamatan}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={locateDevice}
          disabled={locating}
          className="t-chip flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-brand px-4 text-white transition-colors hover:bg-brand-deep disabled:opacity-60"
        >
          {locating ? (
            <RefreshCw size={18} className="animate-spin" aria-hidden="true" />
          ) : (
            <LocateFixed size={18} aria-hidden="true" />
          )}
          {locating ? "Mencari lokasi…" : "Gunakan lokasi saya"}
        </button>
      </section>

      <div aria-live="polite">
        {location && (
          <p className="t-label text-ink-soft">
            Mencari Puskesmas hingga {NEARBY_RADIUS_KM} km dari {location.label}. Lokasi perkiraan
            digunakan untuk pencarian OpenStreetMap; jarak dihitung di perangkat Anda.
          </p>
        )}
        {locating && !location && (
          <p role="status" className="t-label text-ink-soft">
            Meminta lokasi perangkat untuk mengurutkan Puskesmas terdekat…
          </p>
        )}
        {locationError && (
          <p role="alert" className="t-label text-danger">
            {locationError}
          </p>
        )}
        {!location && !locationError && (
          <p className="t-label text-ink-soft">
            Izinkan lokasi perangkat atau pilih kelurahan untuk menghitung jarak.
          </p>
        )}
        {loadingFacilities && (
          <p role="status" className="t-label text-ink-soft">
            Sedang mencari Puskesmas di sekitar Anda…
          </p>
        )}
        {facilityError && (
          <p role="status" className="t-label text-ink-soft">
            Pencarian langsung sedang terkendala. Coba lagi atau cari melalui Google Maps.
          </p>
        )}
      </div>

      <ul className="stagger-items flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-5 xl:grid-cols-3">
        {nearbyPuskesmas.length === 0 && (
          <li className="t-body rounded-card border border-line bg-white p-4 text-ink-soft">
            {!location
              ? "Gunakan lokasi perangkat atau pilih kelurahan untuk melihat fasilitas terdekat."
              : loadingFacilities
                ? "Sedang mencari Puskesmas di sekitar Anda…"
                : facilityError
                  ? "Gunakan tautan Google Maps di bawah untuk melihat hasil di sekitar Anda."
                  : `Belum ditemukan Puskesmas dalam radius ${NEARBY_RADIUS_KM} km. Coba cari melalui Google Maps.`}
          </li>
        )}
        {nearbyPuskesmas.map((puskesmas, index) => {
          const mapQuery =
            typeof puskesmas.lat === "number" &&
            typeof puskesmas.lng === "number"
              ? `${puskesmas.lat},${puskesmas.lng}`
              : puskesmas.mapsQuery;

          return (
            <li
              key={puskesmas.id}
              className="flex items-center gap-4 rounded-card border border-line bg-white p-4 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_-18px_rgba(2,104,54,0.45)] lg:p-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="t-section">{puskesmas.name}</h2>
                  {location && index === 0 && puskesmas.distance !== null && (
                    <span className="t-label rounded-full bg-mint px-2 py-0.5 text-brand-deep">
                      Terdekat
                    </span>
                  )}
                </div>
                <p className="t-body text-ink-soft">
                  {puskesmas.distance !== null
                    ? formatDistance(puskesmas.distance)
                    : location && !puskesmas.lat
                      ? "Lokasi fasilitas belum tersedia"
                      : location
                        ? "Jarak belum tersedia"
                        : "Pilih lokasi untuk melihat jarak"}{" "}
                  • {puskesmas.hours}
                </p>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Buka ${puskesmas.name} di peta`}
                className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-white"
              >
                <MapPin size={22} aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ul>

      <p className="t-label text-ink-soft">
        Jarak berupa garis lurus. Data koordinat mengacu pada peta publik, termasuk{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          OpenStreetMap
        </a>
        .
      </p>
      {location && (
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `Puskesmas near ${roundedCoordinate(location.lat)},${roundedCoordinate(location.lng)}`,
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="t-chip text-brand-deep underline"
        >
          Cari puskesmas lainnya di Google Maps
        </a>
      )}
    </Screen>
  );
}

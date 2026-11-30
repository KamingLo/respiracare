"use client";

import { LocateFixed, MapPin, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Screen } from "@/components/screen";
import { KELURAHAN, PUSKESMAS } from "@/lib/data";

interface Location {
  lat: number;
  lng: number;
  label: string;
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

export default function Klinik() {
  const [location, setLocation] = useState<Location | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [selectedKelurahanId, setSelectedKelurahanId] = useState("");
  const locationRequestId = useRef(0);
  const autoLocateStarted = useRef(false);

  const nearbyPuskesmas = useMemo(
    () =>
      PUSKESMAS.map((puskesmas, index) => {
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
    [location],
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
            Jarak garis lurus dihitung dari {location.label}.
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
      </div>

      <ul className="stagger-items flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-5 xl:grid-cols-3">
        {nearbyPuskesmas.map((puskesmas) => {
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
                <h2 className="t-section">{puskesmas.name}</h2>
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
    </Screen>
  );
}

"use client";

import { MapPin } from "lucide-react";
import { useState } from "react";
import { Screen } from "@/components/screen";
import { PUSKESMAS } from "@/lib/data";

function distanceInKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLat = toRadians(lat2 - lat1);
  const deltaLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(deltaLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function KlinikList() {
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const clinics = PUSKESMAS.map((clinic) => ({
    ...clinic,
    distanceKm: location
      ? distanceInKm(location.lat, location.lng, clinic.lat, clinic.lng)
      : null,
  })).sort((a, b) => {
    if (a.distanceKm === null || b.distanceKm === null) return 0;
    return a.distanceKm - b.distanceKm;
  });

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setGeoError("Perangkat ini tidak mendukung lokasi.");
      return;
    }

    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => {
        setGeoError("Lokasi tidak dapat diakses. Periksa izin lokasi di browser Anda.");
        setLocating(false);
      },
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };

  return (
    <Screen tab="klinik">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="t-body text-ink-soft">
            {location ? "Diurutkan dari lokasi Anda" : "Dekat Kelayan Selatan"}
          </p>
          <h1 className="t-screen lg:text-[32px] lg:leading-10">Puskesmas Terdekat</h1>
        </div>
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="t-chip shrink-0 rounded-full bg-mint px-3 py-2 text-brand-deep disabled:opacity-60"
        >
          {locating ? "Mencari…" : "Lokasi saya"}
        </button>
      </header>
      <ul className="stagger-items flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-5 xl:grid-cols-3">
        {clinics.map((p) => (
          <li key={p.id} className="flex items-center gap-4 rounded-card border border-line bg-white p-4 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_-18px_rgba(2,104,54,0.45)] lg:p-5">
            <div className="min-w-0 flex-1">
              <h2 className="t-section">{p.name}</h2>
              <p className="t-body text-ink-soft">
                {p.distanceKm === null ? p.distance : `${p.distanceKm.toFixed(1)} km`} • {p.hours}
              </p>
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.mapsQuery)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Buka ${p.name} di peta`}
              className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-white"
            >
              <MapPin size={22} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      {geoError && <p role="alert" className="t-body text-danger">{geoError}</p>}
    </Screen>
  );
}

"use client";

import { Bell, ChevronDown, FileText, LocateFixed } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AirForecastPanel } from "@/components/air-forecast";
import { AirMap } from "@/components/air-map-loader";
import { AqiHero } from "@/components/aqi-hero";
import { IconButton, PrimaryButton, Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { aqiColor, clock, useAirForecast, useAirPoints, useReportDots, type AirPoint } from "@/lib/air";
import { getAqiInfo } from "@/lib/aqi";
import type { DiseaseFilter } from "@/lib/data";
import { saveMapContext } from "@/lib/map-context";

const FILTERS: { id: DiseaseFilter; label: string }[] = [
  { id: "semua", label: "ISPA & Diare" },
  { id: "ispa", label: "ISPA" },
  { id: "diare", label: "Diare" },
];

type Layer = "udara" | "gejala";

interface Place {
  lat: number;
  lng: number;
  label: string;
  sub: string;
  /** terisi bila lokasi ini adalah marker kelurahan */
  pointId?: string;
}

const fromPoint = (p: AirPoint): Place => ({
  lat: p.lat,
  lng: p.lng,
  label: p.name,
  sub: p.kecamatan ?? "Titik pemantauan",
  pointId: p.id,
});

export default function PetaPublik() {
  const [layer, setLayer] = useState<Layer>("udara");
  const [filter, setFilter] = useState<DiseaseFilter>("semua");
  const [picked, setPicked] = useState<Place | null>(null);
  const [sheet, setSheet] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const air = useAirPoints();
  const rep = useReportDots(layer === "gejala");

  // Sebelum pengguna memilih apa pun, tampilkan titik pantau pertama (bukan efek, murni turunan data)
  const place: Place | null = picked ?? (air.points[0] ? fromPoint(air.points[0]) : null);
  const fc = useAirForecast(place?.lat, place?.lng);

  const point = place?.pointId ? air.points.find((p) => p.id === place.pointId) : undefined;
  const aqi = fc.forecast?.current?.aqi ?? point?.aqi ?? null;
  const pm25Now = fc.forecast?.current?.pm25 ?? point?.pm25 ?? null;
  const placeLat = place?.lat;
  const placeLng = place?.lng;
  const placeLabel = place?.label;
  const placePointId = place?.pointId;
  const stamp = fc.updatedAt;
  const info = aqi !== null ? getAqiInfo(aqi) : null;

  const reports = useMemo(
    () => rep.reports.filter((r) => filter === "semua" || r.category === filter),
    [rep.reports, filter],
  );
  const cycle = () => setFilter((f) => FILTERS[(FILTERS.findIndex((x) => x.id === f) + 1) % FILTERS.length].id);

  const pickCoords = (lat: number, lng: number) =>
    setPicked({ lat, lng, label: "Titik di peta", sub: `${lat.toFixed(3)}, ${lng.toFixed(3)}` });

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setGeoError("Perangkat ini tidak mendukung lokasi.");
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPicked({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: "Lokasi Anda", sub: "Berdasarkan lokasi perangkat" });
        setLocating(false);
        setSheet(false);
      },
      () => {
        setGeoError("Lokasi tidak dapat diakses. Periksa izin lokasi di browser Anda.");
        setLocating(false);
      },
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };

  useEffect(() => {
    if (placeLat == null || placeLng == null || !placeLabel || aqi === null) return;
    saveMapContext({
      lat: placeLat, lng: placeLng, label: placeLabel, aqi, pm25: pm25Now,
      pointId: placePointId, capturedAt: new Date(stamp ?? Date.now()).toISOString(),
    });
  }, [placeLat, placeLng, placeLabel, placePointId, aqi, pm25Now, stamp]);

  return (
    <Screen
      tab="peta"
      cta={
        <PrimaryButton href="/lapor">
          <FileText size={20} aria-hidden="true" />
          Lapor Gejala
        </PrimaryButton>
      }
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="t-body text-ink-soft">Halo, Rina</p>
          <h1 className="t-screen lg:text-[32px] lg:leading-10">Pantau Udara &amp; Gejala</h1>
        </div>
        <IconButton label="Notifikasi">
          <Bell size={22} aria-hidden="true" />
        </IconButton>
      </header>

      <div className="flex flex-1 flex-col gap-5 lg:grid lg:flex-none lg:grid-cols-[minmax(340px,400px)_1fr] lg:items-stretch lg:gap-6">
        <div className="lg:self-start">
          {aqi !== null && place ? (
            <AqiHero
              title={place.label}
              subtitle={place.sub}
              aqi={aqi}
              extra={
                <button
                  type="button"
                  onClick={() => setSheet(true)}
                  className="t-chip mt-4 flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1.5 text-white ring-1 ring-white/40"
                >
                  Ganti wilayah
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
              }
            />
          ) : (
            <section
              className="shimmer flex min-h-[250px] flex-col justify-end rounded-[28px] p-5"
              role="status"
              aria-label={fc.error ? "Data udara tidak tersedia" : "Memuat data udara"}
            >
              {(fc.error || air.error) && (
                <p className="t-body text-danger">{fc.error ?? air.error}</p>
              )}
            </section>
          )}
          <p className="sr-only">Status udara: {info?.label ?? "memuat"}</p>

          <section className="mt-6 hidden flex-col gap-3 rounded-card border border-line bg-white p-5 lg:flex">
            <h2 className="t-section">Mengalami gejala?</h2>
            <p className="t-body text-ink-soft">
              Laporkan gejala ISPA atau diare di sekitar Anda. Data warga membantu petugas Puskesmas bertindak lebih cepat.
            </p>
            <PrimaryButton href="/lapor">
              <FileText size={20} aria-hidden="true" />
              Lapor Gejala
            </PrimaryButton>
          </section>
        </div>

        <section className="flex flex-col overflow-hidden rounded-card border border-line bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5">
            <div role="group" aria-label="Lapisan peta" className="flex rounded-full bg-mint p-1">
              {(
                [
                  ["udara", "Kualitas udara"],
                  ["gejala", "Laporan gejala"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={layer === id}
                  onClick={() => setLayer(id)}
                  className={`t-chip rounded-full px-3.5 py-1.5 transition-colors ${
                    layer === id ? "bg-white text-brand-deep shadow-sm" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={locate}
              disabled={locating}
              className="t-chip flex items-center gap-1.5 rounded-full bg-mint px-3 py-1.5 text-brand-deep disabled:opacity-60"
            >
              <LocateFixed size={16} aria-hidden="true" />
              {locating ? "Mencari…" : "Lokasi saya"}
            </button>
          </div>

          <div className="relative h-[380px] overflow-hidden lg:h-auto lg:min-h-[440px] lg:flex-1">
            <AirMap
              className="absolute inset-0"
              points={air.points}
              reports={reports}
              layer={layer}
              selected={place ? { lat: place.lat, lng: place.lng, pointId: place.pointId } : null}
              onPickPoint={(p) => setPicked(fromPoint(p))}
              onPickCoords={pickCoords}
            />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
            <p className="t-body min-w-0 flex-1">
              {layer === "udara"
                ? `${air.points.length} titik pantau${air.updatedAt ? ` • diperbarui ${clock(air.updatedAt)}` : ""}`
                : `${reports.length} laporan • 72 jam terakhir`}
            </p>
            {layer === "gejala" && (
              <button
                type="button"
                onClick={cycle}
                aria-label={`Filter penyakit: ${FILTERS.find((f) => f.id === filter)?.label}. Ketuk untuk ganti.`}
                className="t-chip shrink-0 rounded-full bg-mint px-3 py-1.5 text-brand-deep"
              >
                {FILTERS.find((f) => f.id === filter)?.label}
              </button>
            )}
          </div>
          <p className="t-label border-t border-line bg-surface px-4 py-2 text-ink-soft">
            {layer === "udara"
              ? "Ketuk penanda atau titik mana pun di peta untuk melihat kondisi udara dan prakiraannya."
              : "Lokasi laporan disamarkan 100 sampai 200 meter demi privasi warga."}
            {geoError && <span role="alert" className="mt-1 block text-danger">{geoError}</span>}
            {layer === "gejala" && rep.error && <span role="alert" className="mt-1 block text-danger">{rep.error}</span>}
          </p>
        </section>

        <div className="lg:col-span-2">
          <AirForecastPanel
            title={place ? `${place.label} • ${place.sub}` : "Pilih lokasi di peta"}
            forecast={fc.forecast}
            loading={fc.loading}
            error={fc.error}
            updatedAt={fc.updatedAt}
            onReload={fc.reload}
          />
        </div>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Pilih wilayah">
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="t-tile flex w-full items-center gap-3 rounded-2xl border border-brand bg-mint px-4 py-3.5 text-left text-brand-deep disabled:opacity-60"
        >
          <LocateFixed size={20} aria-hidden="true" />
          {locating ? "Mencari lokasi…" : "Gunakan lokasi saya"}
        </button>
        {geoError && (
          <p role="alert" className="t-label text-danger">
            {geoError}
          </p>
        )}
        <ul className="flex flex-col gap-2">
          {air.points.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setPicked(fromPoint(p));
                  setSheet(false);
                }}
                aria-current={place?.pointId === p.id}
                className={`t-tile flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left ${
                  place?.pointId === p.id ? "border-brand bg-mint" : "border-line bg-white"
                }`}
              >
                <span>
                  {p.name}
                  <span className="t-label block text-ink-soft">{p.kecamatan ?? "Titik pemantauan"}</span>
                </span>
                <span className="t-chip rounded-full px-3 py-1 text-white" style={{ background: aqiColor(p.aqi) }}>
                  AQI {p.aqi}
                </span>
              </button>
            </li>
          ))}
          {air.points.length === 0 && !air.error && <li className="t-body text-ink-soft">Memuat daftar wilayah…</li>}
          {air.error && <li className="t-body text-danger">{air.error}</li>}
        </ul>
      </Sheet>
    </Screen>
  );
}

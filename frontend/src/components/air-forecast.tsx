"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getAqiInfo } from "@/lib/aqi";
import {
  aqiColor,
  clock,
  dayLabel,
  hourLabel,
  pm25VsWho,
  WHO_PM25_24H,
  type AirCurrent,
  type AirForecast,
} from "@/lib/air";

type Tab = "jam" | "hari";
type Metric = "aqi" | "pm25";

const POLLUTANTS: { key: keyof AirCurrent; label: string; unit: string }[] = [
  { key: "pm25", label: "PM2.5", unit: "µg/m³" },
  { key: "pm10", label: "PM10", unit: "µg/m³" },
  { key: "o3", label: "Ozon (O₃)", unit: "µg/m³" },
  { key: "no2", label: "NO₂", unit: "µg/m³" },
  { key: "so2", label: "SO₂", unit: "µg/m³" },
  { key: "co", label: "CO", unit: "µg/m³" },
];

function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string }[];
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full bg-mint p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`t-chip rounded-full px-3.5 py-1.5 transition-colors ${
            value === o.id ? "bg-white text-brand-deep shadow-sm" : "text-ink-soft hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function PollutantTiles({ current }: { current: AirCurrent }) {
  const ratio = pm25VsWho(current.pm25);
  return (
    <div>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {POLLUTANTS.map((p) => {
          const v = current[p.key] as number | null;
          const main = p.key === "pm25";
          return (
            <li
              key={p.key}
              className={`rounded-2xl border px-3.5 py-3 ${main ? "border-brand bg-mint" : "border-line bg-white"}`}
            >
              <p className="t-label text-ink-soft">{p.label}</p>
              <p className="t-section tabular-nums">
                {v === null ? "–" : v}
                <span className="t-label ml-1 text-ink-soft">{p.unit}</span>
              </p>
            </li>
          );
        })}
      </ul>
      {ratio !== null && (
        <p className="t-label mt-2.5 text-ink-soft">
          PM2.5 saat ini ≈ <strong className="text-ink">{ratio}×</strong> pedoman harian WHO ({WHO_PM25_24H} µg/m³).
        </p>
      )}
    </div>
  );
}

function HourlyStrip({ forecast, metric }: { forecast: AirForecast; metric: Metric }) {
  const scroller = useRef<HTMLDivElement>(null);
  const nowRef = useRef<HTMLLIElement>(null);

  // Gulirkan ke kolom "Sekarang" saat data/lokasi berganti
  useEffect(() => {
    const box = scroller.current;
    const now = nowRef.current;
    if (box && now) box.scrollLeft = Math.max(0, now.offsetLeft - 64);
  }, [forecast.location.lat, forecast.location.lng, forecast.nowTime]);

  const values = forecast.hourly.map((h) => (metric === "aqi" ? h.aqi : h.pm25));
  const max = Math.max(1, ...values.filter((v): v is number => v !== null));

  return (
    <div ref={scroller} className="-mx-1 overflow-x-auto px-1 pb-2" tabIndex={0} aria-label="Grafik per jam, geser ke samping">
      <ol className="flex min-w-max items-start gap-1">
        {forecast.hourly.map((h, i) => {
          const v = values[i];
          const isNow = h.time === forecast.nowTime;
          const past = h.time < forecast.nowTime;
          const newDay = h.time.endsWith("T00:00");
          const height = v === null ? 6 : Math.max(10, Math.round((v / max) * 96));
          return (
            <li
              key={h.time}
              ref={isNow ? nowRef : undefined}
              className={`flex w-14 flex-col items-center gap-1 ${past ? "opacity-60" : ""}`}
              aria-current={isNow ? "time" : undefined}
            >
              {/* angka tepat di atas batangnya */}
              <div className="flex h-[128px] flex-col items-center justify-end gap-1">
                <span className="t-label tabular-nums text-ink">{v === null ? "–" : v}</span>
                <div
                  className="w-7 rounded-t-lg"
                  style={{
                    height,
                    background: h.aqi === null ? "#d3e6da" : aqiColor(h.aqi),
                    outline: isNow ? "2px solid #0d2e1e" : undefined,
                    outlineOffset: 1,
                  }}
                  title={`${hourLabel(h.time)} • AQI ${h.aqi ?? "–"} • PM2.5 ${h.pm25 ?? "–"} µg/m³`}
                />
              </div>
              <span
                className={`t-label whitespace-nowrap tabular-nums ${isNow ? "font-extrabold text-brand-deep" : "text-ink-soft"}`}
              >
                {isNow ? "Sekarang" : hourLabel(h.time)}
              </span>
              <span className="t-label h-5 self-start whitespace-nowrap pl-1 text-[12px] font-bold text-brand-deep">
                {newDay ? dayLabel(h.time.slice(0, 10)) : ""}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function DailyList({ forecast }: { forecast: AirForecast }) {
  const maxPm = Math.max(1, ...forecast.daily.map((d) => d.pm25Max ?? 0));
  const today = forecast.nowTime.slice(0, 10);
  return (
    <ul className="flex flex-col gap-2">
      {forecast.daily.map((d, i) => {
        const info = getAqiInfo(d.aqiMax);
        const name = d.date === today ? "Hari ini" : i === 1 ? "Besok" : dayLabel(d.date);
        return (
          <li key={d.date} className="grid grid-cols-[104px_1fr_auto] items-center gap-3 rounded-2xl border border-line bg-white px-3.5 py-3">
            <div>
              <p className="t-tile">{name}</p>
              {(d.date === today || i === 1) && <p className="t-label text-ink-soft">{dayLabel(d.date)}</p>}
            </div>
            <div className="min-w-0">
              <div className="h-2.5 overflow-hidden rounded-full bg-mint" aria-hidden="true">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(6, ((d.pm25Avg ?? 0) / maxPm) * 100)}%`, background: info.bg }}
                />
              </div>
              <p className="t-label mt-1 text-ink-soft">
                PM2.5 rata-rata {d.pm25Avg ?? "–"} µg/m³ • puncak {d.pm25Max ?? "–"}
              </p>
            </div>
            <div className="text-right">
              <span className="t-chip inline-block rounded-full px-2.5 py-1 text-white" style={{ background: info.bg }}>
                AQI {d.aqiMax}
              </span>
              <p className="t-label mt-1 text-ink-soft">rata² {d.aqiAvg}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function AirForecastPanel({
  title,
  forecast,
  loading,
  error,
  updatedAt,
  onReload,
}: {
  title: string;
  forecast: AirForecast | null;
  loading: boolean;
  error: string | null;
  updatedAt: number | null;
  onReload: () => void;
}) {
  const [tab, setTab] = useState<Tab>("jam");
  const [metric, setMetric] = useState<Metric>("aqi");

  return (
    <section className="flex flex-col gap-5 rounded-card border border-line bg-white p-5" aria-labelledby="forecast-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="forecast-title" className="t-section">
            Udara &amp; Prakiraan
          </h2>
          <p className="t-label text-ink-soft">{title}</p>
        </div>
        <button
          type="button"
          onClick={onReload}
          aria-label="Muat ulang data udara"
          className="t-chip flex items-center gap-1.5 rounded-full bg-mint px-3 py-1.5 text-brand-deep"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} aria-hidden="true" />
          {updatedAt ? `Diperbarui ${clock(updatedAt)}` : "Memuat…"}
        </button>
      </div>

      {error && !forecast && (
        <p role="alert" className="t-body rounded-2xl bg-[#fde7e4] px-4 py-3 text-danger">
          {error}
        </p>
      )}

      {!forecast && !error && (
        <div className="flex flex-col gap-3" role="status" aria-label="Memuat data udara">
          <div className="shimmer h-24 rounded-2xl" />
          <div className="shimmer h-40 rounded-2xl" />
        </div>
      )}

      {forecast?.current && <PollutantTiles current={forecast.current} />}

      {forecast && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Rentang prakiraan"
              value={tab}
              onChange={setTab}
              options={[
                { id: "jam", label: "Per jam" },
                { id: "hari", label: "Harian" },
              ]}
            />
            {tab === "jam" && (
              <Segmented
                label="Nilai yang ditampilkan"
                value={metric}
                onChange={setMetric}
                options={[
                  { id: "aqi", label: "AQI" },
                  { id: "pm25", label: "PM2.5" },
                ]}
              />
            )}
          </div>

          {tab === "jam" ? <HourlyStrip forecast={forecast} metric={metric} /> : <DailyList forecast={forecast} />}

          <p className="t-label text-ink-soft">
            Estimasi model atmosfer (CAMS), bukan pembacaan sensor di lokasi. Jam mengikuti zona waktu lokasi.
            Data: <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline">Open-Meteo.com</a>{" "}
            (CC BY 4.0).
          </p>
        </>
      )}
    </section>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiGet } from "./api";
import { getAqiInfo } from "./aqi";
import type { ApiMapPoint } from "./live";

/* ------------------------------------------------------------------ */
/* Tipe (cocok dengan endpoint backend /aqi/points dan /aqi/forecast)   */
/* ------------------------------------------------------------------ */

export interface AirPoint {
  id: string;
  kelurahanId: string | null;
  name: string;
  kecamatan: string | null;
  lat: number;
  lng: number;
  aqi: number;
  pm25: number;
  pm10: number;
  statusLabel: string;
  recordedAt: string;
  source: string;
}

export interface AirCurrent {
  time: string;
  aqi: number;
  pm25: number | null;
  pm10: number | null;
  o3: number | null;
  no2: number | null;
  so2: number | null;
  co: number | null;
  statusLabel: string;
  colorHex: string;
}

export interface AirHour {
  /** waktu lokal titik, "YYYY-MM-DDTHH:00" */
  time: string;
  aqi: number | null;
  pm25: number | null;
  pm10: number | null;
}

export interface AirDay {
  /** "YYYY-MM-DD" */
  date: string;
  aqiMax: number;
  aqiAvg: number;
  pm25Avg: number | null;
  pm25Max: number | null;
  pm10Avg: number | null;
  hours: number;
}

export interface AirForecast {
  location: { lat: number; lng: number; timezone: string; utcOffsetSeconds: number };
  nowTime: string;
  current: AirCurrent | null;
  hourly: AirHour[];
  daily: AirDay[];
  source: string;
  generatedAt: string;
  cached?: boolean;
}

/* ------------------------------------------------------------------ */
/* Helper tampilan                                                     */
/* ------------------------------------------------------------------ */

/** Warna pekat (kontras AA dengan teks putih) untuk sebuah nilai AQI. */
export const aqiColor = (aqi: number) => getAqiInfo(aqi).bg;

/** Pedoman WHO 2021 untuk PM2.5 rata-rata 24 jam: 15 µg/m³. */
export const WHO_PM25_24H = 15;

export const pm25VsWho = (pm25: number | null) =>
  pm25 === null ? null : Math.round((pm25 / WHO_PM25_24H) * 10) / 10;

/** "2026-11-30T15:00" → "15.00" */
export const hourLabel = (time: string) => time.slice(11, 16).replace(":", ".");

/** "2026-12-01" → "Sel, 1 Des" (tanpa konversi zona waktu) */
export const dayLabel = (date: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

export const clock = (d: Date | number | string) =>
  new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false })
    .format(new Date(d))
    .replace(":", ".");

/* ------------------------------------------------------------------ */
/* Polling hook generik: refetch berkala, saat tab aktif lagi, dan manual */
/* ------------------------------------------------------------------ */

function usePolling<T>(key: string | null, load: () => Promise<T>, intervalMs: number) {
  const [state, setState] = useState<{ key: string; data: T; at: number } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  const seq = useRef(0);

  useEffect(() => {
    loadRef.current = load;
  });

  const fetchNow = useCallback((): Promise<void> => {
    if (!key) return Promise.resolve();
    const mine = ++seq.current;
    return loadRef
      .current()
      .then((data) => {
        if (mine !== seq.current) return; // jawaban usang (lokasi sudah berganti)
        setState({ key, data, at: Date.now() });
        setFailure(null);
      })
      .catch((e: unknown) => {
        if (mine !== seq.current) return;
        setFailure({ key, message: e instanceof Error ? e.message : "Gagal memuat data udara." });
      });
  }, [key]);

  useEffect(() => {
    if (!key) return;
    void fetchNow();
    const timer = setInterval(() => {
      if (!document.hidden) void fetchNow();
    }, intervalMs);
    const onVisible = () => {
      if (!document.hidden) void fetchNow();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      seq.current += 1; // batalkan hasil yang masih berjalan
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [key, fetchNow, intervalMs]);

  const reload = useCallback(() => {
    setRefreshing(true);
    void fetchNow().finally(() => setRefreshing(false));
  }, [fetchNow]);

  // Data / error milik lokasi lain tidak ditampilkan (hindari angka lokasi lama muncul di lokasi baru)
  const data = state && state.key === key ? state.data : null;
  const error = failure && failure.key === key ? failure.message : null;
  const loading = refreshing || (key !== null && !data && !error);
  return { data, updatedAt: data ? (state as { at: number }).at : null, error, loading, reload };
}

/* ------------------------------------------------------------------ */
/* Hook publik                                                         */
/* ------------------------------------------------------------------ */

const POINTS_REFRESH_MS = 5 * 60_000;
const FORECAST_REFRESH_MS = 10 * 60_000;

/** Semua titik pantau (kelurahan) untuk marker peta. Menyegarkan diri tiap 5 menit. */
export function useAirPoints() {
  const r = usePolling<{ items: AirPoint[] }>("points", () => apiGet("/aqi/points"), POINTS_REFRESH_MS);
  return { points: r.data?.items ?? [], loading: r.loading, error: r.error, updatedAt: r.updatedAt, reload: r.reload };
}

/** Kondisi sekarang + prakiraan per jam & harian untuk satu koordinat. Menyegarkan diri tiap 10 menit. */
export function useAirForecast(lat: number | null | undefined, lng: number | null | undefined) {
  // 2 desimal ≈ 1 km: cukup untuk data model, dan tidak mengirim lokasi persis pengguna ke server.
  const key = lat == null || lng == null ? null : `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const r = usePolling<AirForecast>(
    key,
    () => apiGet<AirForecast>(`/aqi/forecast?lat=${lat!.toFixed(2)}&lng=${lng!.toFixed(2)}`),
    FORECAST_REFRESH_MS,
  );
  return { forecast: r.data, loading: r.loading, error: r.error, updatedAt: r.updatedAt, reload: r.reload };
}

export interface ReportDotData {
  id: string;
  lat: number;
  lng: number;
  category: "ispa" | "diare";
}

const REPORT_WINDOW_MS = 72 * 60 * 60 * 1000;

/** Titik laporan gejala (sudah disamarkan server) 72 jam terakhir. Hanya aktif bila `enabled`. */
export function useReportDots(enabled: boolean) {
  const r = usePolling<ReportDotData[]>(
    enabled ? "reports" : null,
    async () => {
      const res = await apiGet<{ points: ApiMapPoint[] }>("/map");
      const since = Date.now() - REPORT_WINDOW_MS;
      return res.points
        .filter((p) => (p.category === "ispa" || p.category === "diare") && Date.parse(p.reportedAt) >= since)
        .map((p) => ({
          id: p.id,
          lat: p.geom.coordinates[1],
          lng: p.geom.coordinates[0],
          category: p.category as "ispa" | "diare",
        }));
    },
    60_000,
  );
  return { reports: r.data ?? [], loading: r.loading, error: r.error };
}

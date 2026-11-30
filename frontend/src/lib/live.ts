"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet } from "./api";
import type { Cluster, ClusterLevel } from "./data";
import type { AgeGroup } from "./symptoms";

export const AGE_YEARS: Record<AgeGroup, number> = {
  balita: 3,
  anak: 8,
  remaja: 15,
  dewasa: 30,
  lansia: 65,
};

export type Severity = "ringan" | "sedang" | "berat" | "kritis";

export type ApiClusterStatus = "active" | "monitoring" | "verified" | "resolved";
export const STAGE_STATUS: readonly ApiClusterStatus[] = ["active", "monitoring", "verified", "resolved"];

const LEVEL_BY_RISK: Record<string, ClusterLevel> = {
  Prioritas: "prioritas",
  Siaga: "siaga",
  Waspada: "waspada",
};

interface ApiKelurahan {
  id: string;
  code: string;
  name: string;
  kecamatan: string;
  centroid: { coordinates: [number, number] };
}

export interface ApiMapPoint {
  id: string;
  category: string;
  sickCount: number;
  geom: { coordinates: [number, number] };
  kelurahan?: { id: string } | null;
  reportedAt: string;
}

interface ApiMap {
  points: ApiMapPoint[];
}

interface ApiAqiCard {
  weatherAqi: { aqi: number };
}

interface ApiCluster {
  _id: string;
  clusterCode: string;
  category: "ispa" | "diare";
  kelurahanId?: { _id: string; name?: string } | string | null;
  center: { coordinates: [number, number] };
  reportCount: number;
  totalSickCount: number;
  averageAqi?: number;
  riskStatus: "Waspada" | "Siaga" | "Prioritas";
  status: ApiClusterStatus;
}

interface ApiReport {
  clusterId?: string;
  ageGroups?: string[];
}

export interface Kel {
  id: string;
  name: string;
  short: string;
  kecamatan: string;
  aqi: number;
  reports: number;
  lng: number;
  lat: number;
}

export interface LiveBase {
  kels: Kel[];
  points: ApiMapPoint[];
}

const WINDOW_MS = 72 * 60 * 60 * 1000;

async function fetchBase(): Promise<LiveBase> {
  const [list, map] = await Promise.all([
    apiGet<ApiKelurahan[]>("/kelurahans/public"),
    apiGet<ApiMap>("/map"),
  ]);

  const since = Date.now() - WINDOW_MS;
  const points = map.points.filter((p) => Date.parse(p.reportedAt) >= since);

  const aqis = await Promise.all(
    list.map((k) => {
      const [lng, lat] = k.centroid.coordinates;
      return apiGet<ApiAqiCard>(`/aqi?lat=${lat}&lng=${lng}`)
        .then((d) => d.weatherAqi.aqi)
        .catch(() => 0);
    }),
  );

  const kels: Kel[] = list.map((k, i) => ({
    id: k.id,
    name: `Kel. ${k.name}`,
    short: k.name,
    kecamatan: k.kecamatan,
    aqi: aqis[i],
    reports: points.filter((p) => p.kelurahan?.id === k.id).length,
    lng: k.centroid.coordinates[0],
    lat: k.centroid.coordinates[1],
  }));

  return { kels, points };
}

let cache: { at: number; data: LiveBase } | null = null;
let inflight: Promise<LiveBase> | null = null;

export function loadBase(force = false): Promise<LiveBase> {
  if (!force && cache && Date.now() - cache.at < 60_000) return Promise.resolve(cache.data);
  if (inflight) return inflight;
  inflight = fetchBase()
    .then((data) => {
      cache = { at: Date.now(), data };
      return data;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function useLiveBase() {
  const [data, setData] = useState<LiveBase | null>(cache?.data ?? null);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback((force: boolean) => {
    loadBase(force)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Gagal memuat data."));
  }, []);

  useEffect(() => {
    run(false);
  }, [run]);

  return { data, error, loading: !data && !error, reload: () => run(true) };
}

export function useKelurahan(id?: string) {
  const { data, loading, error } = useLiveBase();
  const list = data?.kels ?? [];
  const kel = list.find((k) => k.id === id) ?? list[0] ?? null;
  return { kel, list, loading, error };
}

const CELL = 0.004;
const PX_PER_DEG = 12000;

export interface Zone {
  id: string;
  x: number;
  y: number;
  r: number;
  count: number;
  disease: "ispa" | "diare";
}

function approxMeters(lng1: number, lat1: number, lng2: number, lat2: number) {
  const dx = (lng1 - lng2) * 111_320 * Math.cos((lat1 * Math.PI) / 180);
  const dy = (lat1 - lat2) * 110_540;
  return Math.hypot(dx, dy);
}

export function buildZones(points: ApiMapPoint[], kel: Kel, filter: "semua" | "ispa" | "diare") {
  const groups = new Map<string, { lng: number; lat: number; count: number; disease: "ispa" | "diare" }>();
  let total = 0;

  for (const p of points) {
    if (p.category !== "ispa" && p.category !== "diare") continue;
    if (filter !== "semua" && p.category !== filter) continue;
    const [lng, lat] = p.geom.coordinates;
    const near = p.kelurahan?.id === kel.id || approxMeters(lng, lat, kel.lng, kel.lat) <= 2000;
    if (!near) continue;

    total += 1;
    const key = `${p.category}:${Math.floor(lng / CELL)}:${Math.floor(lat / CELL)}`;
    const g = groups.get(key);
    if (g) {
      g.lng += lng;
      g.lat += lat;
      g.count += 1;
    } else {
      groups.set(key, { lng, lat, count: 1, disease: p.category });
    }
  }

  const zones: Zone[] = [];
  let i = 0;
  for (const g of groups.values()) {
    const x = 180 + (g.lng / g.count - kel.lng) * PX_PER_DEG;
    const y = 115 - (g.lat / g.count - kel.lat) * PX_PER_DEG;
    if (x < 14 || x > 346 || y < 14 || y > 216) continue;
    zones.push({ id: `z${i++}`, x, y, r: Math.min(16 + g.count * 2, 34), count: g.count, disease: g.disease });
  }
  return { zones, total };
}

export type LiveCluster = Cluster & { kelurahanId?: string; code: string };

export const EMPTY_CLUSTER: LiveCluster = {
  id: "none",
  code: "-",
  name: "Belum ada klaster",
  short: "Belum ada klaster",
  disease: "ispa",
  reports: 0,
  vulnerablePct: -1,
  level: "waspada",
  aqi: 0,
  cases7d: new Array<number>(7).fill(0),
  aqi7d: new Array<number>(7).fill(0),
  summary: "Belum ada klaster aktif dalam 72 jam terakhir.",
  stage: 0,
  x: 180,
  y: 115,
  r: 24,
};

export function adaptClusters(list: ApiCluster[]): LiveCluster[] {
  if (list.length === 0) return [];

  const lngs = list.map((c) => c.center.coordinates[0]);
  const lats = list.map((c) => c.center.coordinates[1]);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const cLng = (minLng + maxLng) / 2;
  const cLat = (minLat + maxLat) / 2;
  const scale = Math.min(280 / Math.max(maxLng - minLng, 1e-6), 150 / Math.max(maxLat - minLat, 1e-6), 40000);

  return list.map((c) => {
    const kel = typeof c.kelurahanId === "object" && c.kelurahanId ? c.kelurahanId : null;
    const [lng, lat] = c.center.coordinates;
    const aqi = Math.round(c.averageAqi ?? 50);
    return {
      id: c._id,
      code: c.clusterCode,
      kelurahanId: kel?._id,
      name: kel?.name ? `Kel. ${kel.name}` : c.clusterCode,
      short: kel?.name ?? c.clusterCode,
      disease: c.category,
      reports: c.reportCount,
      vulnerablePct: -1,
      level: LEVEL_BY_RISK[c.riskStatus] ?? "waspada",
      aqi,
      cases7d: new Array<number>(7).fill(0),
      aqi7d: new Array<number>(7).fill(aqi),
      summary: "Ringkasan AI sedang disusun…",
      stage: Math.max(0, STAGE_STATUS.indexOf(c.status)),
      x: 180 + (lng - cLng) * scale,
      y: 115 - (lat - cLat) * scale,
      r: Math.min(22 + c.reportCount * 1.2, 40),
    };
  });
}

export async function fetchClusters(): Promise<LiveCluster[]> {
  return adaptClusters(await apiGet<ApiCluster[]>("/clusters"));
}

export async function fetchCluster(id: string): Promise<LiveCluster> {
  const c = await apiGet<ApiCluster>(`/clusters/${id}`);
  return adaptClusters([c])[0];
}

export interface ClusterExtras {
  cases7d: number[];
  aqi7d: number[];
  summary: string;
  vulnerablePct: number;
}

export async function loadClusterExtras(cluster: Cluster & { kelurahanId?: string }): Promise<ClusterExtras> {
  const aqiQuery = cluster.kelurahanId ? `&kelurahanId=${cluster.kelurahanId}` : "";

  const [trend, aqiTrend, summary, reports] = await Promise.allSettled([
    apiGet<{ days: { date: string; count: number }[] }>(`/clusters/${cluster.id}/trend`, true),
    apiGet<{ items: { averageAqi: number | null }[] }>(`/aqi/trend?days=7${aqiQuery}`),
    apiGet<{ aiSummary: { executiveSummary: string; recommendedInterventions: string[] } }>(
      `/clusters/${cluster.id}/summary`,
    ),
    apiGet<ApiReport[]>("/reports", true),
  ]);

  const cases7d =
    trend.status === "fulfilled" && trend.value.days.length > 0
      ? trend.value.days.map((d) => d.count)
      : new Array<number>(7).fill(0);

  let last = cluster.aqi;
  const aqi7d =
    aqiTrend.status === "fulfilled" && aqiTrend.value.items.length > 0
      ? aqiTrend.value.items.map((i) => {
          last = i.averageAqi ?? last;
          return last;
        })
      : new Array<number>(7).fill(cluster.aqi);

  let text = "Ringkasan belum tersedia.";
  if (summary.status === "fulfilled") {
    const s = summary.value.aiSummary;
    text = s.executiveSummary;
    if (s.recommendedInterventions[0]) text += ` Tindak lanjut: ${s.recommendedInterventions[0]}`;
  }

  let vulnerablePct = -1;
  if (reports.status === "fulfilled") {
    const mine = reports.value.filter((r) => String(r.clusterId) === cluster.id);
    if (mine.length > 0) {
      const vulnerable = mine.filter((r) => r.ageGroups?.some((g) => g === "balita" || g === "lansia")).length;
      vulnerablePct = Math.round((vulnerable / mine.length) * 100);
    }
  }

  return { cases7d, aqi7d, summary: text, vulnerablePct };
}
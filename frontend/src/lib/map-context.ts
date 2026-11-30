"use client";

import { useSyncExternalStore } from "react";

export interface MapContext {
  lat: number;
  lng: number;
  label: string;
  aqi: number;
  pm25: number | null;
  pointId?: string;
  capturedAt: string;
}

const KEY = "respiracare.map-context";
const MAX_AGE_MS = 60 * 60 * 1000;

export function saveMapContext(ctx: MapContext) {
  try {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ ...ctx, lat: Number(ctx.lat.toFixed(4)), lng: Number(ctx.lng.toFixed(4)) }),
    );
  } catch {}
}

function parse(raw: string): MapContext | null {
  try {
    const c = JSON.parse(raw) as Partial<MapContext>;
    if (
      Number.isFinite(c.lat) && Number.isFinite(c.lng) && Number.isFinite(c.aqi) &&
      typeof c.label === "string" && typeof c.capturedAt === "string" &&
      Date.now() - Date.parse(c.capturedAt) <= MAX_AGE_MS
    ) {
      return c as MapContext;
    }
  } catch {}
  return null;
}

let cachedRaw: string | null | undefined;
let cached: MapContext | null = null;

function getSnapshot(): MapContext | null {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(KEY);
  } catch {}
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  cached = raw ? parse(raw) : null;
  return cached;
}

export function useMapContext(): MapContext | null {
  return useSyncExternalStore(() => () => {}, getSnapshot, () => null);
}
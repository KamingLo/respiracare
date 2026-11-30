"use client";

import dynamic from "next/dynamic";

export type { MapMarker } from "./map-canvas";

export const MapCanvas = dynamic(() => import("./map-canvas").then((module) => module.MapCanvas), {
  ssr: false,
  loading: () => (
    <div className="shimmer h-[280px] min-h-[280px] w-full rounded-[inherit]" role="status" aria-label="Memuat peta" />
  ),
});

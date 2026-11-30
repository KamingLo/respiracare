"use client";

import dynamic from "next/dynamic";

/**
 * Leaflet memakai `window`, jadi hanya dimuat di browser (ssr: false).
 * Wajib berada di Client Component (lihat docs Next.js: lazy-loading → Skipping SSR).
 */
export const AirMap = dynamic(() => import("./air-map").then((m) => m.AirMapView), {
  ssr: false,
  loading: () => (
    <div
      className="shimmer flex size-full min-h-[360px] items-center justify-center rounded-[inherit]"
      role="status"
      aria-label="Memuat peta"
    />
  ),
});

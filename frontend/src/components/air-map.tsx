"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";
import { useEffect, useMemo, useRef } from "react";
import { MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import { AQI_SEGMENTS } from "@/lib/aqi";
import { aqiColor, type AirPoint, type ReportDotData } from "@/lib/air";

export type ReportDot = ReportDotData;

export interface MapSelection {
  lat: number;
  lng: number;
  /** id titik pantau bila yang dipilih adalah marker kelurahan */
  pointId?: string;
}

export interface AirMapProps {
  points: AirPoint[];
  reports: ReportDot[];
  layer: "udara" | "gejala";
  selected: MapSelection | null;
  onPickPoint: (p: AirPoint) => void;
  onPickCoords: (lat: number, lng: number) => void;
  className?: string;
}

/** Bagian dari L.MarkerCluster yang kita pakai (tipe lengkapnya ada di @types/leaflet.markercluster). */
interface ClusterLike {
  getAllChildMarkers(): L.Marker[];
  getChildCount(): number;
}

/** Pusat awal: Banjarmasin. Dipakai sebelum titik pantau selesai dimuat. */
const DEFAULT_CENTER: [number, number] = [-3.3194, 114.5908];

const LEGEND = [
  { color: AQI_SEGMENTS[0], label: "0–50 Baik" },
  { color: AQI_SEGMENTS[1], label: "51–100 Sedang" },
  { color: AQI_SEGMENTS[2], label: "101–125 Waspada" },
  { color: AQI_SEGMENTS[3], label: "126–200 Buruk" },
  { color: AQI_SEGMENTS[4], label: "201+ Berbahaya" },
];

const REPORT_COLOR = { ispa: "#ef5b4b", diare: "#f59e3b" } as const;

/* ---------- ikon (HTML hanya berisi angka & warna, tanpa teks dari server) ---------- */

const SHADOW = "0 2px 8px rgba(13,46,30,.35)";

const aqiIconCache = new Map<string, L.DivIcon>();

function aqiIcon(aqi: number, selected: boolean) {
  const key = `${Math.round(aqi)}:${selected}`;
  const hit = aqiIconCache.get(key);
  if (hit) return hit;
  const size = selected ? 46 : 40;
  const ring = selected ? "outline:3px solid #0d2e1e;outline-offset:2px;" : "";
  const icon = L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${aqiColor(aqi)};color:#fff;font:800 14px/1 system-ui,sans-serif;border:3px solid #fff;box-shadow:${SHADOW};${ring}">${Math.round(aqi)}</div>`,
  });
  aqiIconCache.set(key, icon);
  return icon;
}

function clusterIcon(count: number, worstAqi: number) {
  const size = count < 10 ? 56 : count < 50 ? 62 : 68;
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${aqiColor(worstAqi)};color:#fff;border:4px solid rgba(255,255,255,.9);box-shadow:0 0 0 6px ${aqiColor(worstAqi)}33,${SHADOW};font-family:system-ui,sans-serif;"><span style="font-size:16px;font-weight:800;line-height:1">${count}</span><span style="font-size:10px;font-weight:700;line-height:1.2;opacity:.95">AQI ${Math.round(worstAqi)}</span></div>`,
  });
}

const makeReportIcon = (category: "ispa" | "diare") =>
  L.divIcon({
    className: "",
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:22px;height:22px;border-radius:9999px;background:${REPORT_COLOR[category]};border:3px solid #fff;box-shadow:${SHADOW}"></div>`,
  });
const REPORT_ICONS = { ispa: makeReportIcon("ispa"), diare: makeReportIcon("diare") } as const;

function reportClusterIcon(count: number) {
  const size = count < 10 ? 38 : 46;
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:#8f1b11;color:#fff;font:800 14px/1 system-ui,sans-serif;border:3px solid #fff;box-shadow:${SHADOW}">${count}</div>`,
  });
}

const pinIcon = L.divIcon({
  className: "",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0d2e1e;border:4px solid #fff;box-shadow:0 0 0 6px rgba(13,46,30,.25),${SHADOW}"></div>`,
});

/* ---------- perilaku peta ---------- */

/** Zoom otomatis ke semua titik pantau satu kali setelah data pertama masuk. */
function FitOnce({ points }: { points: AirPoint[] }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || points.length === 0) return;
    done.current = true;
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
  }, [points, map]);
  return null;
}

/** Geser peta ke lokasi terpilih (mis. saat memilih wilayah dari daftar atau "Lokasi saya"). */
function FlyToSelection({ selected }: { selected: MapSelection | null }) {
  const map = useMap();
  const lat = selected?.lat;
  const lng = selected?.lng;
  useEffect(() => {
    if (lat == null || lng == null) return;
    const target = L.latLng(lat, lng);
    if (map.getBounds().pad(-0.2).contains(target)) return; // sudah terlihat, jangan mengganggu pengguna
    map.flyTo(target, Math.max(map.getZoom(), 13), { duration: 0.6 });
  }, [lat, lng, map]);
  return null;
}

function ClickToCheck({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

/* ---------- komponen utama ---------- */

export function AirMapView({ points, reports, layer, selected, onPickPoint, onPickCoords, className = "relative size-full" }: AirMapProps) {
  // Pin "titik pilihan sendiri" hanya muncul bila yang dipilih BUKAN marker kelurahan.
  const customPin = selected && !selected.pointId ? selected : null;

  const aqiCluster = useMemo(
    () => (cluster: ClusterLike) => {
      const markers = cluster.getAllChildMarkers();
      const worst = Math.max(...markers.map((m) => (m.options as L.MarkerOptions & { aqi?: number }).aqi ?? 0));
      return clusterIcon(markers.length, worst);
    },
    [],
  );

  return (
    <div className={`isolate ${className}`}>
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={12}
        minZoom={5}
        scrollWheelZoom
        className="size-full min-h-[360px] rounded-[inherit]"
        aria-label="Peta kualitas udara"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <FitOnce points={points} />
        <FlyToSelection selected={selected} />
        <ClickToCheck onPick={onPickCoords} />

        {layer === "udara" && (
          <MarkerClusterGroup
            key="udara"
            chunkedLoading
            maxClusterRadius={56}
            showCoverageOnHover={false}
            spiderfyOnMaxZoom
            iconCreateFunction={aqiCluster}
          >
            {points.map((p) => (
              <Marker
                key={p.id}
                position={[p.lat, p.lng]}
                icon={aqiIcon(p.aqi, selected?.pointId === p.id)}
                title={`${p.name}, AQI ${p.aqi}`}
                alt={`${p.name}, AQI ${p.aqi}`}
                eventHandlers={{ click: () => onPickPoint(p) }}
                {...{ aqi: p.aqi }}
              >
                <Tooltip direction="top" offset={[0, -18]}>
                  <strong>{p.name}</strong>
                  <br />
                  AQI {p.aqi} • PM2.5 {p.pm25} µg/m³
                </Tooltip>
              </Marker>
            ))}
          </MarkerClusterGroup>
        )}

        {layer === "gejala" && (
          <MarkerClusterGroup
            key="gejala"
            chunkedLoading
            maxClusterRadius={48}
            showCoverageOnHover={false}
            iconCreateFunction={(c: ClusterLike) => reportClusterIcon(c.getChildCount())}
          >
            {reports.map((r) => (
              <Marker
                key={r.id}
                position={[r.lat, r.lng]}
                icon={REPORT_ICONS[r.category]}
                title={`Laporan ${r.category === "ispa" ? "ISPA" : "diare"}`}
                keyboard={false}
              />
            ))}
          </MarkerClusterGroup>
        )}

        {customPin && <Marker position={[customPin.lat, customPin.lng]} icon={pinIcon} interactive={false} keyboard={false} />}
      </MapContainer>

      {/* legenda: z-index di atas pane Leaflet, tapi tetap di dalam stacking context ini (isolate) */}
      <div className="pointer-events-none absolute bottom-6 left-3 z-[1000] max-w-[calc(100%-1.5rem)] rounded-2xl bg-white/95 px-3 py-2 shadow-md ring-1 ring-line">
        {layer === "udara" ? (
          <ul className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Legenda AQI">
            {LEGEND.map((l) => (
              <li key={l.label} className="t-label flex items-center gap-1.5 text-ink">
                <span className="size-3 rounded-full" style={{ background: l.color }} aria-hidden="true" />
                {l.label}
              </li>
            ))}
          </ul>
        ) : (
          <ul className="flex gap-x-4" aria-label="Legenda laporan">
            <li className="t-label flex items-center gap-1.5 text-ink">
              <span className="size-3 rounded-full" style={{ background: REPORT_COLOR.ispa }} aria-hidden="true" />
              ISPA
            </li>
            <li className="t-label flex items-center gap-1.5 text-ink">
              <span className="size-3 rounded-full" style={{ background: REPORT_COLOR.diare }} aria-hidden="true" />
              Diare
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}

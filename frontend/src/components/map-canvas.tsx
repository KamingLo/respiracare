"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from "react-leaflet";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  r: number;
  count: number;
  color: string;
  label: string;
  active?: boolean;
}

export interface MapCanvasProps {
  markers: MapMarker[];
  onSelect?: (id: string) => void;
  className?: string;
  caption?: string;
  fill?: boolean;
  center?: [number, number];
  zoom?: number;
}

const DEFAULT_CENTER: [number, number] = [-3.3194, 114.5908];

function FitMarkers({ markers, enabled }: { markers: MapMarker[]; enabled: boolean }) {
  const map = useMap();
  const fitted = useRef(false);

  useEffect(() => {
    if (!enabled || fitted.current || markers.length === 0) return;
    fitted.current = true;
    const bounds = L.latLngBounds(markers.map((marker) => [marker.lat, marker.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
  }, [enabled, map, markers]);

  return null;
}

function FocusCenter({ center, zoom }: { center?: [number, number]; zoom: number }) {
  const map = useMap();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    if (!center) return;
    const key = `${center[0]},${center[1]}`;
    if (previous.current !== null && previous.current !== key) {
      map.flyTo(center, zoom, { duration: 0.6 });
    }
    previous.current = key;
  }, [center, map, zoom]);

  return null;
}

function makeMarkerIcon(marker: MapMarker) {
  const color = /^#[\da-f]{6}$/i.test(marker.color) ? marker.color : "#ef5b4b";
  const radius = Math.max(12, Math.min(40, marker.r));
  const size = (radius + 14) * 2;
  const count = Number.isFinite(marker.count) ? Math.max(0, Math.round(marker.count)) : 0;
  const active = marker.active ? `outline:3px solid #0d2e1e;outline-offset:3px;` : "";

  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:radial-gradient(circle,${color}bf 0%,${color}60 58%,transparent 100%);"><div style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:${color};color:#fff;border:3px solid #fff;box-shadow:0 2px 8px rgba(13,46,30,.35);font:800 12px/1 system-ui,sans-serif;${active}">${count}</div></div>`,
  });
}

export function MapCanvas({
  markers,
  onSelect,
  className = "",
  caption,
  fill = false,
  center,
  zoom = 13,
}: MapCanvasProps) {
  return (
    <div
      role="group"
      aria-label={caption ?? "Peta sebaran laporan"}
      className={`relative w-full overflow-hidden ${fill ? "h-full min-h-[320px]" : "h-[280px]"} ${className}`}
    >
      <MapContainer
        center={center ?? DEFAULT_CENTER}
        zoom={zoom}
        minZoom={5}
        scrollWheelZoom
        className="size-full min-h-[280px]"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <FitMarkers markers={markers} enabled={!center} />
        <FocusCenter center={center} zoom={zoom} />
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            position={[marker.lat, marker.lng]}
            icon={makeMarkerIcon(marker)}
            title={`${marker.label}, ${marker.count} laporan`}
            alt={`${marker.label}, ${marker.count} laporan`}
            keyboard
            eventHandlers={onSelect ? { click: () => onSelect(marker.id) } : undefined}
          >
            <Tooltip direction="top" offset={[0, -20]}>
              {marker.label} • {marker.count} laporan
            </Tooltip>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

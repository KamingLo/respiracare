"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AqiHero } from "@/components/aqi-hero";
import { MapCanvas, type MapMarker } from "@/components/map-canvas-loader";
import { DetailAside, FilterBar, LEVEL_ICON, LevelBadge, MAIN_CLASS, PageHeader, StatusBadge, StatusTabs } from "@/components/petugas-ui";
import { REPORT_STATUS, useDashboard } from "@/lib/dashboard-state";
import { DISEASE_LABEL, LEVEL_STYLE } from "@/lib/data";

type MapLayer = "semua" | "laporan" | "klaster";

const REPORT_DOT_COLOR = { ispa: "#ef5b4b", diare: "#f59e3b" } as const;

export default function PetaKlaster() {
  const {
    visible,
    visibleReports,
    active,
    activeReport,
    setActiveId,
    setActiveReportId,
    statusOf,
    exportCsv,
    clusters,
  } = useDashboard();
  const [layer, setLayer] = useState<MapLayer>("semua");
  const top = clusters[0] ?? active;

  const markers: MapMarker[] = useMemo(() => {
    const clusterMarkers: MapMarker[] =
      layer === "laporan"
        ? []
        : visible.map((c) => ({
            id: `cluster:${c.id}`,
            lat: c.lat,
            lng: c.lng,
            r: c.r,
            count: c.reports,
            color: LEVEL_STYLE[c.level].dot,
            label: c.name,
            subtitle: `${c.reports} laporan ${DISEASE_LABEL[c.disease]} (${LEVEL_STYLE[c.level].label})`,
            kind: "cluster",
            active: !activeReport && c.id === active.id,
          }));

    const reportMarkers: MapMarker[] =
      layer === "klaster"
        ? []
        : visibleReports.map((r) => {
            const area = r.kelurahan?.name
              ? `Kel. ${r.kelurahan.name}`
              : r.locationSuggestion?.name
                ? `${r.locationSuggestion.name} (Belum terpetakan)`
                : "Belum terpetakan";
            const statusLabel = REPORT_STATUS.find((s) => s.id === r.status)?.label ?? r.status;
            return {
              id: `report:${r.id}`,
              lat: r.lat,
              lng: r.lng,
              r: 12,
              count: r.sickCount,
              color: REPORT_DOT_COLOR[r.category],
              label: `${DISEASE_LABEL[r.category]} • ${area}`,
              subtitle: `${r.sickCount} sakit • ${statusLabel}`,
              kind: "report",
              active: activeReport?.id === r.id,
            };
          });

    return [...clusterMarkers, ...reportMarkers];
  }, [layer, visible, visibleReports, active.id, activeReport]);

  function handleSelectMarker(markerId: string) {
    if (markerId.startsWith("report:")) {
      setActiveReportId(markerId.slice("report:".length));
      return;
    }
    if (markerId.startsWith("cluster:")) {
      setActiveId(markerId.slice("cluster:".length));
      return;
    }
    setActiveId(markerId);
  }

  return (
    <>
      <main className={MAIN_CLASS}>
        <PageHeader title="Dasbor Klaster & Laporan" srOnlyOnDesktop />
        <FilterBar />

        {visible.includes(top) && top.id !== "none" && (
          <Link href={`/petugas/klaster/${top.id}`} className="block rounded-[28px] lg:hidden" aria-label={`Buka detail ${top.name}`}>
            <AqiHero
              title={`Klaster Baru: ${top.short}`}
              subtitle={`${top.reports} laporan ${DISEASE_LABEL[top.disease]}`}
              aqi={top.aqi}
              badge={{ label: LEVEL_STYLE[top.level].label, icon: "octagon" }}
            />
          </Link>
        )}

        <section className="flex flex-col overflow-hidden rounded-card border border-line bg-white lg:min-h-[360px] lg:flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5">
            <div role="group" aria-label="Lapisan peta petugas" className="flex rounded-full bg-mint p-1">
              {(
                [
                  ["semua", `Semua (${visible.length + visibleReports.length})`],
                  ["laporan", `Laporan (${visibleReports.length})`],
                  ["klaster", `Klaster (${visible.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={layer === id}
                  onClick={() => setLayer(id)}
                  className={`t-chip rounded-full px-3 py-1.5 transition-colors ${
                    layer === id ? "bg-white text-brand-deep shadow-sm" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="t-label text-ink-soft">Koordinat presisi petugas</p>
          </div>
          <div className="relative flex-1 min-h-[320px]">
            <MapCanvas
              markers={markers}
              onSelect={handleSelectMarker}
              fill
              showLegend
              className="lg:h-full"
              caption="Peta klaster dan laporan warga presisi"
            />
          </div>
        </section>

        {active.id !== "none" && (
          <section aria-label="Status klaster terpilih" className="flex flex-col gap-3 rounded-card border border-line bg-white p-4 lg:hidden">
            <div className="flex items-center justify-between gap-3">
              <p className="t-tile truncate">{active.short}</p>
              <LevelBadge level={active.level} />
            </div>
            <StatusTabs clusterId={active.id} />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={exportCsv} className="t-chip h-11 rounded-2xl border-2 border-line bg-white">
                Ekspor CSV
              </button>
              <Link href={`/petugas/klaster/${active.id}`} className="t-chip flex h-11 items-center justify-center rounded-2xl bg-brand text-white">
                Detail &amp; PDF
              </Link>
            </div>
          </section>
        )}

        {visibleReports.length > 0 && (
          <section aria-label="Laporan masuk terbaru" className="flex flex-col gap-2.5 lg:hidden">
            <div className="flex items-center justify-between">
              <h2 className="t-chip text-ink-soft">Laporan Masuk ({visibleReports.length})</h2>
              <Link href="/petugas/laporan" className="t-chip text-brand">
                Lihat semua
              </Link>
            </div>
            {visibleReports.slice(0, 5).map((r) => {
              const statusMeta = REPORT_STATUS.find((s) => s.id === r.status) ?? REPORT_STATUS[0];
              const area = r.kelurahan?.name
                ? `Kel. ${r.kelurahan.name}`
                : r.locationSuggestion?.name ?? "Belum terpetakan";
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveReportId(r.id)}
                  className={`flex items-center justify-between gap-3 rounded-[20px] border bg-white p-3.5 text-left ${
                    activeReport?.id === r.id ? "border-brand bg-mint" : "border-line"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="t-tile block truncate">
                      {DISEASE_LABEL[r.category]} • {area}
                    </span>
                    <span className="t-label block truncate text-ink-soft">
                      {r.reporterName} • {r.sickCount} sakit
                    </span>
                  </span>
                  <span className={`t-chip shrink-0 rounded-full px-3 py-1 ${statusMeta.cls}`}>
                    {statusMeta.label}
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {visible.filter((c) => c.id !== top.id).length > 0 && (
          <section aria-label="Klaster lain" className="flex flex-col gap-2.5 lg:hidden">
            {visible
              .filter((c) => c.id !== top.id)
              .map((c) => {
                const Icon = LEVEL_ICON[c.level];
                const s = LEVEL_STYLE[c.level];
                return (
                  <div key={c.id} className="flex items-center justify-between gap-3 rounded-[20px] border border-line bg-white p-3.5">
                    <button type="button" onClick={() => setActiveId(c.id)} className="flex min-w-0 items-center gap-3 text-left">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: s.bg, color: s.fg }}>
                        <Icon size={20} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="t-tile block truncate">{c.short}</span>
                        <span className="t-label block text-ink-soft">
                          {c.reports} laporan {DISEASE_LABEL[c.disease]}
                        </span>
                      </span>
                    </button>
                    <StatusBadge status={statusOf(c.id)} />
                  </div>
                );
              })}
          </section>
        )}
      </main>

      <DetailAside />
    </>
  );
}

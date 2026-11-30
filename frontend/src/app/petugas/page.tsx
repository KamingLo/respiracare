"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AqiHero } from "@/components/aqi-hero";
import { MapCanvas, type MapMarker } from "@/components/map-canvas-loader";
import { DetailAside, FilterBar, LEVEL_ICON, LevelBadge, MAIN_CLASS, PageHeader, StatusBadge, StatusTabs } from "@/components/petugas-ui";
import { useDashboard } from "@/lib/dashboard-state";
import { DISEASE_LABEL, LEVEL_STYLE } from "@/lib/data";

export default function PetaKlaster() {
  const { visible, active, setActiveId, statusOf, exportCsv, clusters } = useDashboard();
  const top = clusters[0] ?? active;

  const markers: MapMarker[] = useMemo(
    () =>
      visible.map((c) => ({
        id: c.id,
        lat: c.lat,
        lng: c.lng,
        r: c.r,
        count: c.reports,
        color: LEVEL_STYLE[c.level].dot,
        label: c.name,
        active: c.id === active.id,
      })),
    [visible, active.id],
  );

  return (
    <>
      <main className={MAIN_CLASS}>
        <PageHeader title="Dasbor Klaster" srOnlyOnDesktop />
        <FilterBar />

        {visible.includes(top) && (
          <Link href={`/petugas/klaster/${top.id}`} className="block rounded-[28px] lg:hidden" aria-label={`Buka detail ${top.name}`}>
            <AqiHero
              title={`Klaster Baru: ${top.short}`}
              subtitle={`${top.reports} laporan ${DISEASE_LABEL[top.disease]}`}
              aqi={top.aqi}
              badge={{ label: "Prioritas", icon: "octagon" }}
            />
          </Link>
        )}

        <section className="overflow-hidden rounded-card border border-line bg-white lg:min-h-[320px] lg:flex-1">
          <MapCanvas markers={markers} onSelect={setActiveId} fill className="lg:h-full" caption="Peta klaster aktif" />
        </section>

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
      </main>

      <DetailAside />
    </>
  );
}
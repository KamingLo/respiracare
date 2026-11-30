"use client";

import { Check, Download, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { AqiHero } from "./aqi-hero";
import { PrimaryButton } from "./screen";
import { TrendChart } from "./trend-chart";
import { apiDownload } from "@/lib/api";
import { useClusterStage } from "@/lib/cluster-stage";
import { CLUSTER_STAGES, DISEASE_LABEL, LEVEL_STYLE, type Cluster } from "@/lib/data";
import { loadClusterExtras, type ClusterExtras } from "@/lib/live";
import type { StatusIcon } from "@/lib/aqi";

const LEVEL_ICON: Record<Cluster["level"], StatusIcon> = {
  prioritas: "octagon",
  siaga: "triangle",
  waspada: "triangle",
};

function exportCsv(c: Cluster) {
  const date = new Date().toISOString().slice(0, 10);
  apiDownload(`/export/${c.id}`, `respirawatch-${c.id}-${date}.csv`).catch(() => {
    window.alert("Gagal mengunduh CSV. Coba lagi.");
  });
}

export function StageStepper({ clusterId, fallback = 0 }: { clusterId: string; fallback?: number }) {
  const [stage, setStage] = useClusterStage(clusterId, fallback);
  return (
    <div role="radiogroup" aria-label="Tahap penanganan" className="grid grid-cols-4 gap-2 rounded-[20px] bg-mint p-1.5">
      {CLUSTER_STAGES.map((label, i) => {
        const on = i === stage;
        const done = i < stage;
        return (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setStage(i)}
            className={`t-chip flex h-11 items-center justify-center gap-1 rounded-2xl transition-colors ${
              on ? "bg-brand text-white" : done ? "bg-mint-strong text-brand-deep" : "text-ink-soft hover:bg-white/70"
            }`}
          >
            {done && <Check size={14} aria-hidden="true" />}
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function ClusterDetailBody({
  cluster,
  className = "",
  wide = false,
}: {
  cluster: Cluster & { kelurahanId?: string };
  className?: string;
  wide?: boolean;
}) {
  const [extras, setExtras] = useState<ClusterExtras | null>(null);

  useEffect(() => {
    if (cluster.id === "none") return;
    let alive = true;
    loadClusterExtras(cluster)
      .then((e) => {
        if (alive) setExtras(e);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [cluster.id]);

  const c: Cluster = extras ? { ...cluster, ...extras } : cluster;
  const level = LEVEL_STYLE[c.level];
  const rentan = c.vulnerablePct >= 0 ? ` • ${c.vulnerablePct}% Rentan` : "";

  return (
    <div
      className={`stagger-in flex flex-col gap-5 ${
        wide ? "lg:grid lg:grid-cols-2 lg:items-start lg:gap-6" : ""
      } ${className}`}
    >
      <AqiHero
        title={c.name}
        subtitle={`${c.reports} Laporan ${DISEASE_LABEL[c.disease]}${rentan}`}
        aqi={c.aqi}
        badge={{ label: level.label, icon: LEVEL_ICON[c.level] }}
      />

      <StageStepper clusterId={c.id} fallback={c.stage} />

      <section className={`rounded-card border border-line bg-white p-5 ${wide ? "lg:col-start-2 lg:row-span-2 lg:row-start-1" : ""}`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="t-section">Tren 7 Hari &amp; Ringkasan</h2>
          <span className="t-chip flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-brand-deep">
            <Sparkles size={14} aria-hidden="true" />
            Dibuat AI
          </span>
        </div>
        <TrendChart cases={c.cases7d} aqi={c.aqi7d} className="mt-4" />
        <p className="t-body mt-3 text-ink-soft">{c.summary}</p>
      </section>

      <div className={`grid grid-cols-2 gap-3 print:hidden ${wide ? "lg:col-span-2" : ""}`}>
        <PrimaryButton variant="outline" disabled={c.id === "none"} onClick={() => exportCsv(c)}>
          Ekspor CSV
        </PrimaryButton>
        <PrimaryButton onClick={() => window.print()}>
          <Download size={20} aria-hidden="true" />
          Ekspor PDF
        </PrimaryButton>
      </div>
    </div>
  );
}
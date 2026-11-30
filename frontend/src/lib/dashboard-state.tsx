"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { getStage, setClusterStage, useStageVersion } from "@/lib/cluster-stage";
import { DISEASE_LABEL, LEVEL_STYLE, type Cluster } from "@/lib/data";
import { EMPTY_CLUSTER, fetchClusters } from "@/lib/live";
import { signOutOfficer, type Officer } from "@/lib/officer-session";
import { useClusterSocket } from "@/lib/cluster-socket";

export type Status = "baru" | "dipantau" | "verifikasi" | "selesai";

export const STATUS: { id: Status; label: string; cls: string }[] = [
  { id: "baru", label: "Baru", cls: "bg-[#fde7e4] text-[#8f1b11]" },
  { id: "dipantau", label: "Dipantau", cls: "bg-[#fff1d6] text-[#7a4a00]" },
  { id: "verifikasi", label: "Verifikasi", cls: "bg-mint-strong text-brand-deep" },
  { id: "selesai", label: "Selesai", cls: "bg-surface text-ink-soft" },
];

const STAGE_IDS: Status[] = ["baru", "dipantau", "verifikasi", "selesai"];

export type DiseaseFilter = "semua" | Cluster["disease"];

interface DashboardValue {
  officer: Officer;
  clusters: Cluster[];
  filter: DiseaseFilter;
  setFilter: (f: DiseaseFilter) => void;
  diseases: Cluster["disease"][];
  visible: Cluster[];
  active: Cluster;
  setActiveId: (id: string) => void;
  statusOf: (id: string) => Status;
  setStatus: (id: string, s: Status) => void;
  newCount: number;
  exportCsv: () => void;
}

const Ctx = createContext<DashboardValue | null>(null);

export function useDashboard(): DashboardValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDashboard harus dipakai di dalam DashboardProvider");
  return v;
}

export function DashboardProvider({ officer, children }: { officer: Officer; children: ReactNode }) {
  useStageVersion();

  const [clusters, setClusters] = useState<Cluster[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<DiseaseFilter>("semua");
  const [activeId, setActiveId] = useState("");

  const load = useCallback(() => {
    fetchClusters()
      .then((list) => {
        setClusters(list);
        setError(null);
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 401) {
          signOutOfficer();
          return;
        }
        setError(e instanceof Error ? e.message : "Gagal memuat klaster.");
      });
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);
  useClusterSocket(load, signOutOfficer);

  const all = useMemo(() => clusters ?? [], [clusters]);
  const diseases = useMemo(() => Array.from(new Set(all.map((c) => c.disease))), [all]);
  const visible = useMemo(() => (filter === "semua" ? all : all.filter((c) => c.disease === filter)), [all, filter]);
  const active = visible.find((c) => c.id === activeId) ?? visible[0] ?? all[0] ?? EMPTY_CLUSTER;

  if (!clusters) {
    if (error) {
      return (
        <div className="grid min-h-dvh place-items-center p-8 text-center">
          <div>
            <p className="t-section">Gagal memuat klaster</p>
            <p className="t-body mt-1 text-ink-soft">{error}</p>
            <button type="button" onClick={load} className="t-chip mt-4 h-11 rounded-2xl bg-brand px-5 text-white">
              Coba lagi
            </button>
          </div>
        </div>
      );
    }
    return <div className="grid min-h-dvh place-items-center" aria-busy="true" />;
  }

  const stageOf = (id: string) => getStage(id, all.find((c) => c.id === id)?.stage ?? 0);
  const statusOf = (id: string): Status => STAGE_IDS[stageOf(id)] ?? "baru";
  const setStatus = (id: string, s: Status) => {
    void setClusterStage(id, STAGE_IDS.indexOf(s), stageOf(id));
  };

  const newCount = all.filter((c) => statusOf(c.id) === "baru").length;

  const exportCsv = () => {
    const header = ["ID", "Klaster", "Penyakit", "Jumlah Laporan", "Level", "AQI", "Status"];
    const rows = all.map((c) => [
      c.id,
      c.name,
      DISEASE_LABEL[c.disease],
      c.reports,
      LEVEL_STYLE[c.level].label,
      c.aqi,
      STATUS.find((s) => s.id === statusOf(c.id))?.label ?? "",
    ]);
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `klaster-respiracare-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const value: DashboardValue = {
    officer,
    clusters: all,
    filter,
    setFilter,
    diseases,
    visible,
    active,
    setActiveId,
    statusOf,
    setStatus,
    newCount,
    exportCsv,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
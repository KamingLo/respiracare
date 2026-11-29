"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { CLUSTERS, DISEASE_LABEL, LEVEL_STYLE, type Cluster } from "@/lib/data";
import type { Officer } from "@/lib/officer-session";

export type Status = "baru" | "dipantau" | "verifikasi" | "selesai";

export const STATUS: { id: Status; label: string; cls: string }[] = [
  { id: "baru", label: "Baru", cls: "bg-[#fde7e4] text-[#8f1b11]" },
  { id: "dipantau", label: "Dipantau", cls: "bg-[#fff1d6] text-[#7a4a00]" },
  { id: "verifikasi", label: "Verifikasi", cls: "bg-mint-strong text-brand-deep" },
  { id: "selesai", label: "Selesai", cls: "bg-surface text-ink-soft" },
];

export type DiseaseFilter = "semua" | Cluster["disease"];

const STATUS_KEY = "respiracare:cluster-status";

function loadStatuses(): Record<string, Status> {
  try {
    const raw = localStorage.getItem(STATUS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

interface DashboardValue {
  officer: Officer;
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
  const [statuses, setStatuses] = useState<Record<string, Status>>(loadStatuses);
  const [filter, setFilter] = useState<DiseaseFilter>("semua");
  const [activeId, setActiveId] = useState(CLUSTERS[0].id);

  const diseases = useMemo(() => Array.from(new Set(CLUSTERS.map((c) => c.disease))), []);
  const visible = useMemo(() => (filter === "semua" ? CLUSTERS : CLUSTERS.filter((c) => c.disease === filter)), [filter]);
  const active = visible.find((c) => c.id === activeId) ?? visible[0] ?? CLUSTERS[0];

  const statusOf = useCallback((id: string): Status => statuses[id] ?? "baru", [statuses]);

  const setStatus = useCallback(
    (id: string, s: Status) => {
      const next = { ...statuses, [id]: s };
      setStatuses(next);
      try {
        localStorage.setItem(STATUS_KEY, JSON.stringify(next));
      } catch {}
    },
    [statuses],
  );

  const newCount = CLUSTERS.filter((c) => statusOf(c.id) === "baru").length;

  const exportCsv = useCallback(() => {
    const header = ["ID", "Klaster", "Penyakit", "Jumlah Laporan", "Level", "AQI", "Status"];
    const rows = CLUSTERS.map((c) => [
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
  }, [statusOf]);

  const value: DashboardValue = {
    officer,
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
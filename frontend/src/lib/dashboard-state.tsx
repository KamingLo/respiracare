"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { getStage, setClusterStage, useStageVersion } from "@/lib/cluster-stage";
import { DISEASE_LABEL, LEVEL_STYLE, type Cluster } from "@/lib/data";
import {
  EMPTY_CLUSTER,
  fetchClusters,
  fetchOfficerMap,
  patchOfficerReportStatus,
  type OfficerReport,
  type OfficerReportStatus,
} from "@/lib/live";
import { signOutOfficer, type Officer } from "@/lib/officer-session";
import { useClusterSocket } from "@/lib/cluster-socket";

export type Status = "baru" | "dipantau" | "verifikasi" | "selesai";

export const STATUS: { id: Status; label: string; cls: string }[] = [
  { id: "baru", label: "Baru", cls: "bg-[#fde7e4] text-[#8f1b11]" },
  { id: "dipantau", label: "Dipantau", cls: "bg-[#fff1d6] text-[#7a4a00]" },
  { id: "verifikasi", label: "Verifikasi", cls: "bg-mint-strong text-brand-deep" },
  { id: "selesai", label: "Selesai", cls: "bg-surface text-ink-soft" },
];

export const REPORT_STATUS: { id: OfficerReportStatus; label: string; cls: string }[] = [
  { id: "pending", label: "Menunggu", cls: "bg-[#fde7e4] text-[#8f1b11]" },
  { id: "verified", label: "Terverifikasi", cls: "bg-mint-strong text-brand-deep" },
  { id: "in_progress", label: "Ditangani", cls: "bg-[#fff1d6] text-[#7a4a00]" },
  { id: "resolved", label: "Selesai", cls: "bg-surface text-ink-soft" },
  { id: "rejected", label: "Ditolak", cls: "bg-[#f3e8e8] text-[#7a2e2e]" },
];

const STAGE_IDS: Status[] = ["baru", "dipantau", "verifikasi", "selesai"];

export type DiseaseFilter = "semua" | Cluster["disease"];

interface DashboardValue {
  officer: Officer;
  clusters: Cluster[];
  reports: OfficerReport[];
  visibleReports: OfficerReport[];
  unmappedCount: number;
  filter: DiseaseFilter;
  setFilter: (f: DiseaseFilter) => void;
  diseases: Cluster["disease"][];
  visible: Cluster[];
  active: Cluster;
  setActiveId: (id: string) => void;
  activeReport: OfficerReport | null;
  setActiveReportId: (id: string | null) => void;
  statusOf: (id: string) => Status;
  setStatus: (id: string, s: Status) => void;
  updateReportStatus: (id: string, status: OfficerReportStatus) => Promise<void>;
  newCount: number;
  exportCsv: () => void;
  exportReportsCsv: () => void;
  refresh: () => void;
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
  const [reports, setReports] = useState<OfficerReport[] | null>(null);
  const [unmappedCount, setUnmappedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<DiseaseFilter>("semua");
  const [activeId, setActiveIdRaw] = useState("");
  const [activeReportId, setActiveReportId] = useState<string | null>(null);

  const setActiveId = useCallback((id: string) => {
    setActiveReportId(null);
    setActiveIdRaw(id);
  }, []);

  const load = useCallback(() => {
    Promise.allSettled([fetchClusters(), fetchOfficerMap()]).then(([clusterRes, reportRes]) => {
      const clusterAuthFail =
        clusterRes.status === "rejected" &&
        clusterRes.reason instanceof ApiError &&
        clusterRes.reason.status === 401;
      const reportAuthFail =
        reportRes.status === "rejected" &&
        reportRes.reason instanceof ApiError &&
        reportRes.reason.status === 401;

      if (clusterAuthFail || reportAuthFail) {
        signOutOfficer();
        return;
      }

      if (clusterRes.status === "fulfilled") {
        setClusters(clusterRes.value);
      } else {
        setClusters((prev) => prev ?? []);
      }

      if (reportRes.status === "fulfilled") {
        setReports(reportRes.value.reports);
        setUnmappedCount(reportRes.value.unmappedCount);
      } else {
        setReports((prev) => prev ?? []);
      }

      if (clusterRes.status === "rejected" && reportRes.status === "rejected") {
        const reason = reportRes.reason ?? clusterRes.reason;
        setError(reason instanceof Error ? reason.message : "Gagal memuat data dasbor.");
      } else {
        setError(null);
      }
    });
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);
  useClusterSocket(load, signOutOfficer);

  const all = useMemo(() => clusters ?? [], [clusters]);
  const allReports = useMemo(() => reports ?? [], [reports]);

  const diseases = useMemo(
    () =>
      Array.from(
        new Set<Cluster["disease"]>([
          ...all.map((c) => c.disease),
          ...allReports.map((r) => r.category),
        ]),
      ),
    [all, allReports],
  );

  const visible = useMemo(
    () => (filter === "semua" ? all : all.filter((c) => c.disease === filter)),
    [all, filter],
  );

  const visibleReports = useMemo(
    () => (filter === "semua" ? allReports : allReports.filter((r) => r.category === filter)),
    [allReports, filter],
  );

  const active = visible.find((c) => c.id === activeId) ?? visible[0] ?? all[0] ?? EMPTY_CLUSTER;
  const activeReport = useMemo(
    () => (activeReportId ? allReports.find((r) => r.id === activeReportId) ?? null : null),
    [activeReportId, allReports],
  );

  const updateReportStatus = useCallback(
    async (id: string, nextStatus: OfficerReportStatus) => {
      const prevReports = allReports;
      setReports((current) =>
        (current ?? []).map((item) => (item.id === id ? { ...item, status: nextStatus } : item)),
      );
      try {
        await patchOfficerReportStatus(id, nextStatus);
        load();
      } catch {
        setReports(prevReports);
      }
    },
    [allReports, load],
  );

  if (clusters === null && reports === null) {
    if (error) {
      return (
        <div className="grid min-h-dvh place-items-center p-8 text-center">
          <div>
            <p className="t-section">Gagal memuat data dasbor</p>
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

  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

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
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `klaster-respiracare-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportReportsCsv = () => {
    const header = [
      "ID",
      "Waktu Lapor",
      "Pelapor",
      "Kelurahan",
      "Saran Wilayah",
      "Penyakit",
      "Gejala",
      "Jumlah Sakit",
      "Keparahan",
      "Status",
      "Latitude",
      "Longitude",
    ];
    const rows = visibleReports.map((r) => [
      r.id,
      r.reportedAt,
      r.reporterName,
      r.kelurahan?.name ?? "Belum Terpetakan",
      r.locationSuggestion?.name ?? "",
      DISEASE_LABEL[r.category],
      r.symptoms.join("; "),
      r.sickCount,
      r.severity,
      REPORT_STATUS.find((s) => s.id === r.status)?.label ?? r.status,
      r.lat,
      r.lng,
    ]);
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-warga-respiracare-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const value: DashboardValue = {
    officer,
    clusters: all,
    reports: allReports,
    visibleReports,
    unmappedCount,
    filter,
    setFilter,
    diseases,
    visible,
    active,
    setActiveId,
    activeReport,
    setActiveReportId,
    statusOf,
    setStatus,
    updateReportStatus,
    newCount,
    exportCsv,
    exportReportsCsv,
    refresh: load,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

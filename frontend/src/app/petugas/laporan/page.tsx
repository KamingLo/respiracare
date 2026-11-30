"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  DetailAside,
  FilterBar,
  formatReportTime,
  LevelBadge,
  MAIN_CLASS,
  PageHeader,
  ReportDetailBody,
  ReportStatusBadge,
  SeverityBadge,
  StatusBadge,
} from "@/components/petugas-ui";
import { REPORT_STATUS, useDashboard } from "@/lib/dashboard-state";
import { DISEASE_LABEL } from "@/lib/data";
import type { OfficerReportStatus } from "@/lib/live";

type ViewTab = "laporan" | "klaster";

export default function DaftarLaporan() {
  const router = useRouter();
  const {
    officer,
    visible,
    visibleReports,
    unmappedCount,
    active,
    activeReport,
    setActiveId,
    setActiveReportId,
    statusOf,
    exportCsv,
    exportReportsCsv,
  } = useDashboard();

  const [tab, setTab] = useState<ViewTab>("laporan");
  const [statusFilter, setStatusFilter] = useState<"semua" | OfficerReportStatus>("semua");
  const [onlyUnmapped, setOnlyUnmapped] = useState(false);

  const filteredReports = useMemo(
    () =>
      visibleReports.filter((r) => {
        if (onlyUnmapped && r.kelurahan !== null) return false;
        if (statusFilter !== "semua" && r.status !== statusFilter) return false;
        return true;
      }),
    [visibleReports, onlyUnmapped, statusFilter],
  );

  const selectedMobileReport = activeReport ?? filteredReports[0] ?? null;

  function openCluster(id: string) {
    setActiveId(id);
    if (!window.matchMedia("(min-width: 1024px)").matches) router.push(`/petugas/klaster/${id}`);
  }

  return (
    <>
      <main className={MAIN_CLASS}>
        <PageHeader title="Daftar Laporan" />
        <FilterBar />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Jenis daftar" className="flex rounded-2xl bg-white p-1 ring-1 ring-line">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "laporan"}
              onClick={() => setTab("laporan")}
              className={`t-chip rounded-xl px-4 py-2 transition-colors ${
                tab === "laporan" ? "bg-brand text-white" : "text-ink-soft hover:text-ink"
              }`}
            >
              Laporan Warga ({visibleReports.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "klaster"}
              onClick={() => setTab("klaster")}
              className={`t-chip rounded-xl px-4 py-2 transition-colors ${
                tab === "klaster" ? "bg-brand text-white" : "text-ink-soft hover:text-ink"
              }`}
            >
              Klaster Aktif ({visible.length})
            </button>
          </div>

          <button
            type="button"
            onClick={tab === "laporan" ? exportReportsCsv : exportCsv}
            className="t-chip h-11 rounded-2xl border-2 border-line bg-white px-5 hover:border-brand"
          >
            Ekspor CSV
          </button>
        </div>

        {tab === "laporan" ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={statusFilter === "semua"}
                onClick={() => setStatusFilter("semua")}
                className={`t-chip h-9 rounded-full border px-3.5 transition-colors ${
                  statusFilter === "semua"
                    ? "border-brand bg-mint text-brand-deep"
                    : "border-line bg-white text-ink-soft hover:border-brand"
                }`}
              >
                Semua status
              </button>
              {REPORT_STATUS.filter((s) => s.id !== "rejected").map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={statusFilter === s.id}
                  onClick={() => setStatusFilter(s.id)}
                  className={`t-chip h-9 rounded-full border px-3.5 transition-colors ${
                    statusFilter === s.id
                      ? "border-brand bg-mint text-brand-deep"
                      : "border-line bg-white text-ink-soft hover:border-brand"
                  }`}
                >
                  {s.label}
                </button>
              ))}
              {officer.role === "admin" && (
                <button
                  type="button"
                  aria-pressed={onlyUnmapped}
                  onClick={() => setOnlyUnmapped((prev) => !prev)}
                  className={`t-chip h-9 rounded-full border px-3.5 transition-colors ${
                    onlyUnmapped
                      ? "border-[#9a4306] bg-[#fff1d6] text-[#7a4a00]"
                      : "border-line bg-white text-ink-soft hover:border-brand"
                  }`}
                >
                  Belum Terpetakan ({unmappedCount})
                </button>
              )}
            </div>

            <section className="overflow-x-auto rounded-card border border-line bg-white">
              <table className="w-full min-w-[580px] text-left">
                <caption className="sr-only">Daftar laporan warga masuk</caption>
                <thead>
                  <tr className="t-chip border-b border-line text-ink-soft">
                    <th scope="col" className="px-4 py-3">Lokasi &amp; Pelapor</th>
                    <th scope="col" className="px-4 py-3">Kategori &amp; Gejala</th>
                    <th scope="col" className="px-4 py-3">Keparahan</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReports.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="t-body px-4 py-8 text-center text-ink-soft">
                        Belum ada laporan warga yang cocok dengan filter ini.
                      </td>
                    </tr>
                  ) : (
                    filteredReports.map((r) => {
                      const area = r.kelurahan?.name
                        ? `Kel. ${r.kelurahan.name}`
                        : r.locationSuggestion?.name ?? "Belum Terpetakan";
                      const isSelected = activeReport?.id === r.id;
                      return (
                        <tr
                          key={r.id}
                          className={`border-b border-line last:border-0 ${isSelected ? "bg-mint" : "hover:bg-surface"}`}
                        >
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setActiveReportId(r.id)}
                              className="text-left"
                            >
                              <span className="t-tile flex items-center gap-2">
                                <span>{area}</span>
                                {!r.kelurahan && (
                                  <span className="t-label rounded-full bg-[#fff1d6] px-2 py-0.5 text-xs text-[#7a4a00]">
                                    Unmapped
                                  </span>
                                )}
                              </span>
                              <span className="t-label block text-ink-soft">
                                {r.reporterName} • {formatReportTime(r.reportedAt)}
                              </span>
                            </button>
                          </td>
                          <td className="px-4 py-3">
                            <span className="t-chip block">
                              {DISEASE_LABEL[r.category]} • {r.sickCount} sakit
                            </span>
                            <span className="t-label block max-w-[220px] truncate text-ink-soft">
                              {r.symptoms.join(", ") || "-"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <SeverityBadge severity={r.severity} />
                          </td>
                          <td className="px-4 py-3">
                            <ReportStatusBadge status={r.status} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </section>

            {selectedMobileReport && (
              <section className="rounded-card border border-line bg-white p-4 lg:hidden">
                <ReportDetailBody report={selectedMobileReport} key={selectedMobileReport.id} />
              </section>
            )}
          </>
        ) : (
          <section className="overflow-x-auto rounded-card border border-line bg-white">
            <table className="w-full min-w-[520px] text-left">
              <caption className="sr-only">Daftar klaster aktif 72 jam terakhir</caption>
              <thead>
                <tr className="t-chip border-b border-line text-ink-soft">
                  <th scope="col" className="px-4 py-3">Klaster</th>
                  <th scope="col" className="px-4 py-3">Laporan</th>
                  <th scope="col" className="px-4 py-3">Level</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="t-body px-4 py-8 text-center text-ink-soft">
                      Belum ada klaster aktif dalam 72 jam terakhir (klaster terbentuk mulai 5 laporan berdekatan dalam radius 500 m).
                    </td>
                  </tr>
                ) : (
                  visible.map((c) => (
                    <tr key={c.id} className={`border-b border-line last:border-0 ${!activeReport && c.id === active.id ? "bg-mint" : ""}`}>
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => openCluster(c.id)} className="text-left">
                          <span className="t-tile block">{c.short}</span>
                          <span className="t-label block text-ink-soft">AQI {c.aqi}</span>
                        </button>
                      </td>
                      <td className="t-label px-4 py-3">
                        {c.reports} {DISEASE_LABEL[c.disease]}
                      </td>
                      <td className="px-4 py-3">
                        <LevelBadge level={c.level} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={statusOf(c.id)} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        )}
      </main>

      <DetailAside />
    </>
  );
}

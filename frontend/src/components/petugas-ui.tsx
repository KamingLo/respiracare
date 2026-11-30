"use client";

import { AlertCircle, AlertOctagon, AlertTriangle, Bell, FileText, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { ClusterDetailBody } from "@/components/cluster-detail";
import { DISEASE_LABEL, LEVEL_STYLE, type Cluster } from "@/lib/data";
import {
  REPORT_STATUS,
  STATUS,
  useDashboard,
  type DiseaseFilter,
  type Status,
} from "@/lib/dashboard-state";
import type { OfficerReport, OfficerReportStatus } from "@/lib/live";
import { signOutOfficer } from "@/lib/officer-session";

export const LEVEL_ICON = { prioritas: AlertOctagon, siaga: AlertCircle, waspada: AlertTriangle } as const;

/** Kelas untuk <main> di setiap halaman petugas. */
export const MAIN_CLASS =
  "stagger-in flex min-w-0 flex-1 flex-col gap-5 px-5 pt-4 pb-6 lg:gap-4 lg:overflow-y-auto lg:p-5 print:hidden";

const SEVERITY_STYLE: Record<string, { label: string; cls: string }> = {
  ringan: { label: "Ringan", cls: "bg-mint text-brand-deep" },
  mild: { label: "Ringan", cls: "bg-mint text-brand-deep" },
  sedang: { label: "Sedang", cls: "bg-[#fff5c9] text-[#6b5600]" },
  moderate: { label: "Sedang", cls: "bg-[#fff5c9] text-[#6b5600]" },
  berat: { label: "Berat", cls: "bg-[#ffeedb] text-[#9a4306]" },
  severe: { label: "Berat", cls: "bg-[#ffeedb] text-[#9a4306]" },
  kritis: { label: "Kritis", cls: "bg-[#fde7e4] text-[#8f1b11]" },
  critical: { label: "Kritis", cls: "bg-[#fde7e4] text-[#8f1b11]" },
};

export function formatReportTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(":", ".");
}

export function useLogout() {
  const router = useRouter();
  return () => {
    signOutOfficer();
    router.replace("/petugas/login");
  };
}

export function PageHeader({ title, srOnlyOnDesktop = false }: { title: string; srOnlyOnDesktop?: boolean }) {
  const { officer } = useDashboard();
  return (
    <header className={srOnlyOnDesktop ? "lg:sr-only" : ""}>
      <p className="t-label text-ink-soft">
        {officer.puskesmas} • {officer.roleLabel}
      </p>
      <h1 className="t-screen">{title}</h1>
    </header>
  );
}

export function LevelBadge({ level }: { level: Cluster["level"] }) {
  const s = LEVEL_STYLE[level];
  return (
    <span className="t-chip shrink-0 rounded-full px-3 py-1" style={{ background: s.bg, color: s.fg }}>
      {s.label}
    </span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  const s = STATUS.find((x) => x.id === status)!;
  return <span className={`t-chip shrink-0 rounded-full px-3 py-1 ${s.cls}`}>{s.label}</span>;
}

export function ReportStatusBadge({ status }: { status: OfficerReportStatus }) {
  const s = REPORT_STATUS.find((x) => x.id === status) ?? REPORT_STATUS[0];
  return <span className={`t-chip shrink-0 rounded-full px-3 py-1 ${s.cls}`}>{s.label}</span>;
}

export function SeverityBadge({ severity }: { severity: string }) {
  const s = SEVERITY_STYLE[severity.toLowerCase()] ?? { label: severity, cls: "bg-surface text-ink-soft" };
  return <span className={`t-chip shrink-0 rounded-full px-3 py-1 ${s.cls}`}>{s.label}</span>;
}

export function StatusTabs({ clusterId }: { clusterId: string }) {
  const { officer, statusOf, setStatus } = useDashboard();
  const value = statusOf(clusterId);
  const canEdit = officer.canUpdateStatus;
  return (
    <div>
      <div role="group" aria-label="Status penanganan klaster" className="grid grid-cols-4 gap-2">
        {STATUS.map((s) => {
          const on = s.id === value;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              disabled={!canEdit}
              onClick={() => setStatus(clusterId, s.id)}
              className={`t-chip h-11 rounded-2xl border-2 px-1 transition-colors disabled:cursor-not-allowed ${
                on ? "border-brand bg-mint text-brand-deep" : "border-line bg-white text-ink enabled:hover:border-brand"
              } ${!canEdit && !on ? "opacity-60" : ""}`}
            >
              {s.label}
            </button>
          );
        })}
      </div>
      {!canEdit && <p className="t-label mt-2 text-ink-soft">Peran Anda hanya dapat melihat status penanganan.</p>}
    </div>
  );
}

export function ReportDetailBody({
  report,
  onBackToCluster,
}: {
  report: OfficerReport;
  onBackToCluster?: () => void;
}) {
  const { officer, updateReportStatus } = useDashboard();
  const canEdit = officer.canUpdateStatus;
  const locationLabel = report.kelurahan?.name
    ? `Kel. ${report.kelurahan.name}${report.kelurahan.kecamatan ? `, Kec. ${report.kelurahan.kecamatan}` : ""}`
    : report.locationSuggestion?.name
      ? `${report.locationSuggestion.name}${report.locationSuggestion.kota ? `, ${report.locationSuggestion.kota}` : ""}`
      : "Belum terpetakan ke kelurahan";

  return (
    <div className="stagger-in flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="t-label text-ink-soft">Laporan Warga • {formatReportTime(report.reportedAt)}</p>
          <h2 className="t-screen mt-0.5 truncate">
            {DISEASE_LABEL[report.category]} — {report.reporterName}
          </h2>
        </div>
        <ReportStatusBadge status={report.status} />
      </div>

      {onBackToCluster && (
        <button
          type="button"
          onClick={onBackToCluster}
          className="t-chip self-start text-brand hover:underline"
        >
          ← Kembali ke detail klaster
        </button>
      )}

      <section className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={report.severity} />
          <span className="t-chip rounded-full bg-white px-3 py-1 text-ink ring-1 ring-line">
            {report.sickCount} orang sakit
          </span>
          {report.age > 0 && (
            <span className="t-chip rounded-full bg-white px-3 py-1 text-ink ring-1 ring-line">
              Usia {report.age} thn
            </span>
          )}
          {!report.kelurahan && (
            <span className="t-chip rounded-full bg-[#fff1d6] px-3 py-1 text-[#7a4a00]">
              Belum Terpetakan
            </span>
          )}
        </div>

        <div className="flex items-start gap-2 text-ink">
          <MapPin size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
          <div className="min-w-0">
            <p className="t-tile">{locationLabel}</p>
            {report.address && <p className="t-label text-ink-soft">{report.address}</p>}
            <p className="t-label text-ink-soft">
              Koordinat presisi: {report.lat.toFixed(5)}, {report.lng.toFixed(5)}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-card border border-line bg-white p-4">
        <h3 className="t-section">Gejala &amp; Keterangan</h3>
        {report.symptoms.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {report.symptoms.map((sym) => (
              <li key={sym} className="t-chip rounded-full bg-mint px-3 py-1 text-brand-deep">
                {sym}
              </li>
            ))}
          </ul>
        )}
        {report.description && <p className="t-body mt-3 text-ink-soft">{report.description}</p>}
      </section>

      <section className="rounded-card border border-line bg-white p-4">
        <h3 className="t-section">Status Verifikasi Laporan</h3>
        <div role="group" aria-label="Status verifikasi laporan" className="mt-3 grid grid-cols-2 gap-2">
          {REPORT_STATUS.map((s) => {
            const on = s.id === report.status;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                disabled={!canEdit}
                onClick={() => void updateReportStatus(report.id, s.id)}
                className={`t-chip h-11 rounded-2xl border-2 px-2 transition-colors disabled:cursor-not-allowed ${
                  on
                    ? "border-brand bg-mint text-brand-deep"
                    : "border-line bg-white text-ink enabled:hover:border-brand"
                } ${!canEdit && !on ? "opacity-60" : ""}`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
        {!canEdit && (
          <p className="t-label mt-2 text-ink-soft">Peran Anda hanya dapat melihat status laporan.</p>
        )}
      </section>
    </div>
  );
}

export function FilterBar() {
  const { officer, filter, setFilter, diseases, newCount, visibleReports } = useDashboard();
  const items: { id: DiseaseFilter; label: string }[] = [
    { id: "semua", label: "Semua penyakit" },
    ...diseases.map((d) => ({ id: d as DiseaseFilter, label: DISEASE_LABEL[d] })),
  ];
  const scopeLabel = officer.role === "admin" ? "Semua Wilayah" : officer.puskesmas;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-2">
        <span className="t-chip flex h-11 items-center rounded-2xl border border-line bg-white px-4">
          {scopeLabel}
        </span>
        <div role="group" aria-label="Filter penyakit" className="flex flex-wrap gap-2">
          {items.map((i) => (
            <button
              key={i.id}
              type="button"
              aria-pressed={filter === i.id}
              onClick={() => setFilter(i.id)}
              className={`t-chip h-11 rounded-2xl border-2 px-4 transition-colors ${
                filter === i.id ? "border-brand bg-mint text-brand-deep" : "border-line bg-white hover:border-brand"
              }`}
            >
              {i.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="t-chip flex h-11 items-center gap-2 rounded-2xl bg-mint px-4 text-brand-deep">
          <FileText size={16} aria-hidden="true" />
          {visibleReports.length} Laporan
        </span>
        {newCount > 0 && (
          <span className="t-chip flex h-11 items-center gap-2 rounded-2xl bg-[#fde7e4] px-4 text-[#8f1b11]">
            <Bell size={18} aria-hidden="true" />
            {newCount} Klaster Baru
          </span>
        )}
      </div>
    </div>
  );
}

export function DetailAside() {
  const { active, activeReport, setActiveReportId, visibleReports } = useDashboard();
  const fallbackReport = active.id === "none" ? visibleReports[0] ?? null : null;
  const shownReport = activeReport ?? fallbackReport;

  return (
    <aside
      aria-label={shownReport ? "Detail laporan warga" : "Detail klaster"}
      className="fade-in hidden w-[432px] shrink-0 flex-col overflow-y-auto border-l border-line bg-white lg:flex print:flex print:w-full print:overflow-visible print:border-0"
    >
      <div className="flex flex-1 flex-col gap-5 p-5">
        {shownReport ? (
          <ReportDetailBody
            report={shownReport}
            key={shownReport.id}
            onBackToCluster={active.id !== "none" ? () => setActiveReportId(null) : undefined}
          />
        ) : (
          <ClusterDetailBody cluster={active} key={active.id} />
        )}
      </div>
    </aside>
  );
}

export function BarList({ title, items, unit }: { title: string; items: { id: string; label: string; value: number; color: string }[]; unit: string }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <section className="rounded-card border border-line bg-white p-5">
      <h2 className="t-section">{title}</h2>
      <ul className="mt-4 flex flex-col gap-4">
        {items.map((i) => (
          <li key={i.id}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="t-chip truncate">{i.label}</span>
              <span className="t-tile shrink-0">
                {i.value} <span className="t-label text-ink-soft">{unit}</span>
              </span>
            </div>
            <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-surface">
              <div className="h-full rounded-full" style={{ width: `${(i.value / max) * 100}%`, background: i.color }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

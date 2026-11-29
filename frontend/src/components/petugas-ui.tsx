"use client";

import { AlertCircle, AlertOctagon, AlertTriangle, Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { ClusterDetailBody } from "@/components/cluster-detail";
import { DISEASE_LABEL, LEVEL_STYLE, type Cluster } from "@/lib/data";
import { STATUS, useDashboard, type DiseaseFilter, type Status } from "@/lib/dashboard-state";
import { signOutOfficer } from "@/lib/officer-session";

export const LEVEL_ICON = { prioritas: AlertOctagon, siaga: AlertCircle, waspada: AlertTriangle } as const;

/** Kelas untuk <main> di setiap halaman petugas. */
export const MAIN_CLASS =
  "stagger-in flex flex-1 flex-col gap-5 px-5 pt-4 pb-6 lg:min-w-0 lg:gap-4 lg:overflow-y-auto lg:p-5 print:hidden";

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

export function FilterBar() {
  const { filter, setFilter, diseases, newCount } = useDashboard();
  const items: { id: DiseaseFilter; label: string }[] = [
    { id: "semua", label: "Semua penyakit" },
    ...diseases.map((d) => ({ id: d as DiseaseFilter, label: DISEASE_LABEL[d] })),
  ];
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-2">
        <span className="t-chip flex h-11 items-center rounded-2xl border border-line bg-white px-4">Kec. Banjarmasin Selatan</span>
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
        <span className="t-chip flex h-11 items-center rounded-2xl border border-line bg-white px-4">72 Jam Terakhir</span>
      </div>
      {newCount > 0 && (
        <span className="t-chip flex h-11 items-center gap-2 rounded-2xl bg-[#fde7e4] px-4 text-[#8f1b11]">
          <Bell size={18} aria-hidden="true" />
          {newCount} Klaster Baru
        </span>
      )}
    </div>
  );
}

export function DetailAside() {
  const { active } = useDashboard();
  return (
    <aside
      aria-label="Detail klaster"
      className="fade-in hidden w-[432px] shrink-0 flex-col overflow-y-auto border-l border-line bg-white lg:flex print:flex print:w-full print:overflow-visible print:border-0"
    >
      <div className="flex flex-1 flex-col gap-5 p-5">
        <ClusterDetailBody cluster={active} key={active.id} />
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
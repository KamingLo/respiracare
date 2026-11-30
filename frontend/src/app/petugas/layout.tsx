"use client";

import { FileText, LogOut, MapPin, User, Wind } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { LEVEL_ICON, useLogout } from "@/components/petugas-ui";
import { BottomTabs } from "@/components/screen";
import { DashboardProvider, useDashboard } from "@/lib/dashboard-state";
import { DISEASE_LABEL, LEVEL_STYLE } from "@/lib/data";
import { useOfficer } from "@/lib/officer-session";

const NAV = [
  { href: "/petugas", label: "Peta Klaster", Icon: MapPin },
  { href: "/petugas/laporan", label: "Daftar Laporan", Icon: FileText },
  { href: "/petugas/tren", label: "Tren Kualitas Udara", Icon: Wind },
  { href: "/petugas/akun", label: "Akun Petugas", Icon: User },
] as const;

function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const logout = useLogout();
  const { officer, active, activeReport, setActiveId, setFilter, clusters, reports, unmappedCount } = useDashboard();

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden print:h-auto print:overflow-visible">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-surface sm:border-x sm:border-line lg:h-full lg:max-w-none lg:flex-row lg:border-0">
        <aside className="fade-in hidden w-[288px] shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-white p-5 lg:flex print:hidden">
          <div className="flex items-center gap-3">
            <Logo variant="mark" className="w-11" />
            <div className="min-w-0">
              <p className="t-section">RespiraCare</p>
              <p className="t-label truncate text-ink-soft">{officer.puskesmas}</p>
            </div>
          </div>

          <nav aria-label="Menu surveilans">
            <ul className="flex flex-col gap-1">
              {NAV.map(({ href, label, Icon }) => {
                const on = pathname === href;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={on ? "page" : undefined}
                      className={`t-tile flex h-12 w-full items-center gap-3 rounded-2xl px-4 ${on ? "bg-brand text-white" : "text-ink hover:bg-mint"}`}
                    >
                      <Icon size={20} aria-hidden="true" />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <section aria-labelledby="ringkasan-laporan" className="flex flex-col gap-2">
            <h2 id="ringkasan-laporan" className="t-chip text-ink-soft">
              Ringkasan Laporan Masuk
            </h2>
            <Link
              href="/petugas/laporan"
              className="flex items-center justify-between gap-3 rounded-2xl border-2 border-line bg-surface p-3 transition-colors hover:border-brand"
            >
              <span className="min-w-0">
                <span className="t-tile block">{reports.length} Laporan Warga</span>
                <span className="t-label block text-ink-soft">
                  {officer.role === "admin" && unmappedCount > 0
                    ? `${unmappedCount} belum terpetakan`
                    : "Tampil di peta & daftar"}
                </span>
              </span>
              <FileText size={18} className="shrink-0 text-brand" aria-hidden="true" />
            </Link>
          </section>

          <section aria-labelledby="klaster-aktif" className="flex flex-col gap-2">
            <h2 id="klaster-aktif" className="t-chip text-ink-soft">
              {clusters.length} Klaster Aktif (72 Jam)
            </h2>
            {clusters.map((c) => {
              const Icon = LEVEL_ICON[c.level];
              const s = LEVEL_STYLE[c.level];
              const on = !activeReport && c.id === active.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setFilter("semua");
                    setActiveId(c.id);
                    if (pathname !== "/petugas" && pathname !== "/petugas/laporan") router.push("/petugas");
                  }}
                  className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-[background-color,border-color] duration-200 ${on ? "border-brand bg-mint" : "border-line bg-white hover:border-brand"}`}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: s.bg, color: s.fg }}>
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="t-tile block truncate">{c.short}</span>
                    <span className="t-label block text-ink-soft">
                      {c.reports} {DISEASE_LABEL[c.disease]} • {s.label}
                    </span>
                  </span>
                </button>
              );
            })}
          </section>

          <div className="mt-auto flex flex-col gap-1">
            <div className="rounded-2xl bg-mint px-4 py-3">
              <p className="t-chip truncate">{officer.name}</p>
              <p className="t-label text-ink-soft">{officer.roleLabel}</p>
            </div>
            <button type="button" onClick={logout} className="t-tile flex h-12 items-center gap-3 rounded-2xl px-4 text-ink-soft hover:bg-mint">
              <LogOut size={20} aria-hidden="true" />
              Keluar
            </button>
          </div>
        </aside>

        <nav aria-label="Menu surveilans" className="flex gap-2 overflow-x-auto px-5 pt-[max(20px,env(safe-area-inset-top))] lg:hidden print:hidden">
          {NAV.map(({ href, label }) => {
            const on = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={on ? "page" : undefined}
                className={`t-chip flex h-11 shrink-0 items-center rounded-2xl border-2 px-4 ${on ? "border-brand bg-brand text-white" : "border-line bg-white"}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {children}

        <div className="lg:hidden print:hidden">
          <BottomTabs active="petugas" />
        </div>
      </div>
    </div>
  );
}

function DasborGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const officer = useOfficer();

  useEffect(() => {
    if (officer === null) router.replace("/petugas/login");
  }, [officer, router]);

  if (!officer) return <div className="grid min-h-dvh place-items-center" aria-busy="true" />;

  return (
    <DashboardProvider officer={officer}>
      <Shell>{children}</Shell>
    </DashboardProvider>
  );
}

const DASBOR_PATHS = ["/petugas", "/petugas/laporan", "/petugas/tren", "/petugas/akun"];

export default function PetugasLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname().replace(/\/$/, "") || "/";
  if (!DASBOR_PATHS.includes(pathname)) return <>{children}</>;
  return <DasborGuard>{children}</DasborGuard>;
}
// src/app/petugas/akun/page.tsx
"use client";

import { LogOut } from "lucide-react";
import { MAIN_CLASS, PageHeader, useLogout } from "@/components/petugas-ui";
import { useDashboard } from "@/lib/dashboard-state";
import AccountManager from "@/components/akun-petugas";

export default function AkunPetugas() {
  const { officer } = useDashboard();
  const logout = useLogout();

  return (
    <main className={MAIN_CLASS}>
      <PageHeader title="Akun Petugas" />

      <section className="rounded-card border border-line bg-white p-5">
        <h2 className="t-section">{officer.name}</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="t-label text-ink-soft">Email</dt>
            <dd className="t-tile break-all">{officer.email}</dd>
          </div>
          <div>
            <dt className="t-label text-ink-soft">Peran</dt>
            <dd className="t-tile">{officer.roleLabel}</dd>
          </div>
          <div>
            {/* lama: <dt className="t-label text-ink-soft">Unit kerja</dt> */}
            {/* ===== MULAI PENAMBAHAN: backend tidak punya "unit kerja"; yang ada wilayah tugas ===== */}
            <dt className="t-label text-ink-soft">Wilayah tugas</dt>
            {/* ===== SELESAI PENAMBAHAN ===== */}
            <dd className="t-tile">{officer.puskesmas}</dd>
          </div>
        </dl>
        <p className="t-label mt-4 text-ink-soft">
          {officer.canUpdateStatus
            ? "Anda dapat mengubah status penanganan klaster dan mengekspor laporan."
            : "Anda dapat melihat data klaster dan mengekspor laporan."}
        </p>
      </section>

      {officer.canSeeAllAccounts && <AccountManager officer={officer} />}

      <button type="button" onClick={logout} className="t-chip flex h-12 items-center justify-center gap-2 self-start rounded-2xl border-2 border-line bg-white px-5 hover:border-brand">
        <LogOut size={18} aria-hidden="true" />
        Keluar dari akun
      </button>
    </main>
  );
}
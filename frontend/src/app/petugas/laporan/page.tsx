"use client";

import { useRouter } from "next/navigation";
import { DetailAside, FilterBar, LevelBadge, MAIN_CLASS, PageHeader, StatusBadge } from "@/components/petugas-ui";
import { useDashboard } from "@/lib/dashboard-state";
import { DISEASE_LABEL } from "@/lib/data";

export default function DaftarLaporan() {
  const router = useRouter();
  const { visible, active, setActiveId, statusOf, exportCsv } = useDashboard();

  function open(id: string) {
    setActiveId(id);
    if (!window.matchMedia("(min-width: 1024px)").matches) router.push(`/petugas/klaster/${id}`);
  }

  return (
    <>
      <main className={MAIN_CLASS}>
        <PageHeader title="Daftar Laporan" />
        <FilterBar />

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
              {visible.map((c) => (
                <tr key={c.id} className={`border-b border-line last:border-0 ${c.id === active.id ? "bg-mint" : ""}`}>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => open(c.id)} className="text-left">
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
              ))}
            </tbody>
          </table>
        </section>

        <button type="button" onClick={exportCsv} className="t-chip h-11 self-start rounded-2xl border-2 border-line bg-white px-5 hover:border-brand lg:hidden">
          Ekspor CSV
        </button>
      </main>

      <DetailAside />
    </>
  );
}
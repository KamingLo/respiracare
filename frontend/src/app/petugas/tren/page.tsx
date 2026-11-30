"use client";

import { BarList, MAIN_CLASS, PageHeader } from "@/components/petugas-ui";
import { LEVEL_STYLE } from "@/lib/data";
import { useDashboard } from "@/lib/dashboard-state";

export default function TrenKualitasUdara() {
  const { clusters } = useDashboard();
  const byAqi = [...clusters].sort((a, b) => b.aqi - a.aqi);
  const byReports = [...clusters].sort((a, b) => b.reports - a.reports);

  return (
    <main className={MAIN_CLASS}>
      <PageHeader title="Tren Kualitas Udara" />
      <div className="grid gap-4 xl:grid-cols-2">
        <BarList
          title="Indeks kualitas udara (AQI)"
          unit="AQI"
          items={byAqi.map((c) => ({ id: c.id, label: c.short, value: c.aqi, color: LEVEL_STYLE[c.level].dot }))}
        />
        <BarList
          title="Jumlah laporan warga"
          unit="laporan"
          items={byReports.map((c) => ({ id: c.id, label: c.short, value: c.reports, color: LEVEL_STYLE[c.level].dot }))}
        />
      </div>
      <p className="t-label text-ink-soft">Data klaster aktif dalam 72 jam terakhir.</p>
    </main>
  );
}
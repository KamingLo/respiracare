"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { IconButton, Screen, ScreenHeader } from "@/components/screen";
import { ApiError, apiPost } from "@/lib/api";
import { AGE_YEARS, type Severity } from "@/lib/live";
import { useReportFlow } from "@/lib/report-flow";
import { classifyStory, type SymptomId } from "@/lib/symptoms";

interface ClassifyResult {
  symptoms: string[];
  severity: Severity;
}

function getPosition(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => reject(new Error("gps")),
      { timeout: 5000 },
    );
  });
}

export default function Memproses() {
  const router = useRouter();
  const { draft, update } = useReportFlow();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!navigator.onLine) throw new Error("offline");
        const coords = draft.locationMode === "gps" ? await getPosition() : null;

        let ai: SymptomId[] = classifyStory(draft.story);
        let severity: Severity = "sedang";

        if (draft.story.trim().length >= 5) {
          try {
            const r = await apiPost<ClassifyResult>("/ai/classify", {
              text: draft.story.trim(),
              usia: AGE_YEARS[draft.ageGroup],
              jumlah_sakit: draft.count,
            });
            ai = Array.from(new Set([...classifyStory(r.symptoms.join(" ")), ...ai]));
            severity = r.severity;
          } catch (e) {
            if (e instanceof ApiError && e.status === 0) throw e;
          }
        }

        if (cancelled) return;
        const confirmed = Array.from(new Set([...ai, ...draft.manual]));
        update({ ai, confirmed, severity, coords });
        router.replace("/lapor/konfirmasi");
      } catch {
        if (!cancelled) router.replace("/lapor/kendala");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Screen tab="lapor" size="narrow">
      <ScreenHeader
        title="Memproses Data"
        backHref="/lapor"
        right={
          <IconButton label="Muat ulang" onClick={() => router.refresh()}>
            <RefreshCw size={20} aria-hidden="true" />
          </IconButton>
        }
      />
      <section className="rounded-card border border-line bg-white p-5" role="status" aria-busy="true">
        <h2 className="t-section">Memetakan cerita gejala...</h2>
        <p className="t-body text-ink-soft">Mohon tunggu sebentar</p>
        <div className="mt-4 flex flex-col gap-3" aria-hidden="true">
          <div className="shimmer h-4 w-full rounded-full" />
          <div className="shimmer h-4 w-4/5 rounded-full" />
          <div className="shimmer h-4 w-3/5 rounded-full" />
        </div>
      </section>
      <section className="rounded-card border border-line bg-white p-5">
        <h2 className="t-section">Memuat peta &amp; kualitas udara...</h2>
        <div className="shimmer mt-4 h-44 rounded-[20px]" aria-hidden="true" />
      </section>
    </Screen>
  );
}
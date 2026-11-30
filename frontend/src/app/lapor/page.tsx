"use client";

import { ArrowRight, MapPin, Mic, MicOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { SymptomIcon } from "@/components/symptom-icon";
import { PrimaryButton, Screen, ScreenHeader } from "@/components/screen";
import { DISEASE_LABEL, type Disease } from "@/lib/data";
import { useLiveBase } from "@/lib/live";
import { useReportFlow } from "@/lib/report-flow";
import { AGE_GROUPS, SYMPTOMS, type SymptomId } from "@/lib/symptoms";

interface RecognitionResult {
  isFinal: boolean;
  [index: number]: { transcript: string };
}

interface RecognitionEvent {
  results: ArrayLike<RecognitionResult>;
}

interface RecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const DISEASES: { id: Disease; label: string }[] = [
  { id: "ispa", label: "ISPA" },
  { id: "diare", label: "Diare" },
];

const joinText = (...parts: string[]) => parts.map((part) => part.trim()).filter(Boolean).join(" ").slice(0, 2000);

function speechErrorMessage(code: string) {
  if (code === "not-allowed" || code === "service-not-allowed") {
    return "Izin mikrofon ditolak. Izinkan mikrofon di pengaturan browser lalu coba lagi.";
  }
  if (code === "no-speech") return "Suara belum terdengar. Coba bicara lebih dekat ke mikrofon.";
  if (code === "audio-capture") return "Mikrofon tidak ditemukan atau sedang digunakan aplikasi lain.";
  if (code === "network") return "Pengenalan suara membutuhkan koneksi internet. Periksa jaringan lalu coba lagi.";
  return "Pengenalan suara terhenti. Silakan coba lagi atau ketik deskripsi.";
}

export default function LaporGejala() {
  const router = useRouter();
  const { draft, update } = useReportFlow();
  const { data, error, loading, reload } = useLiveBase();
  const [recording, setRecording] = useState(false);
  const [speechError, setSpeechError] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseStoryRef = useRef("");
  const finalTranscriptRef = useRef("");

  const kels = useMemo(() => data?.kels ?? [], [data]);
  const kel = kels.find((item) => item.id === draft.kelurahanId) ?? kels[0] ?? null;
  const hasComplaint = draft.story.trim().length > 0 || draft.manual.length > 0;

  useEffect(() => {
    if (!draft.kelurahanId && kels[0]) update({ kelurahanId: kels[0].id });
  }, [draft.kelurahanId, kels, update]);

  useEffect(
    () => () => {
      const recognition = recognitionRef.current;
      if (recognition) {
        recognition.onend = null;
        recognition.onerror = null;
        recognition.onresult = null;
        recognition.stop();
      }
    },
    [],
  );

  function toggleSymptom(id: SymptomId) {
    update({
      manual: draft.manual.includes(id) ? draft.manual.filter((item) => item !== id) : [...draft.manual, id],
    });
  }

  function toggleRecording() {
    if (recording) {
      recognitionRef.current?.stop();
      return;
    }

    const speechWindow = window as SpeechRecognitionWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setSpeechError("Browser ini belum mendukung input suara. Coba Chrome atau Edge, atau ketik deskripsi.");
      return;
    }

    setSpeechError("");
    setInterimTranscript("");
    baseStoryRef.current = draft.story.trim();
    finalTranscriptRef.current = "";

    const recognition = new Recognition();
    recognition.lang = "id-ID";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      const finalParts: string[] = [];
      const interimParts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result) continue;
        const transcript = result[0]?.transcript.trim();
        if (!transcript) continue;
        (result.isFinal ? finalParts : interimParts).push(transcript);
      }
      finalTranscriptRef.current = finalParts.join(" ");
      const interim = interimParts.join(" ");
      setInterimTranscript(interim);
      update({ story: joinText(baseStoryRef.current, finalTranscriptRef.current, interim) });
    };
    recognition.onerror = (event) => {
      setSpeechError(speechErrorMessage(event.error));
      setRecording(false);
    };
    recognition.onend = () => {
      update({ story: joinText(baseStoryRef.current, finalTranscriptRef.current) });
      setInterimTranscript("");
      setRecording(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setRecording(true);
    } catch {
      recognitionRef.current = null;
      setSpeechError("Mikrofon belum siap. Periksa izin mikrofon browser lalu coba lagi.");
    }
  }

  function continueReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!kel || !hasComplaint) return;
    if (recording) recognitionRef.current?.stop();
    router.push("/lapor/memproses");
  }

  return (
    <Screen
      tab="lapor"
      size="wide"
      cta={
        <PrimaryButton
          type="submit"
          form="report-form"
          disabled={!hasComplaint || loading || !kel}
        >
          <ArrowRight size={20} aria-hidden="true" />
          Kirim Laporan
        </PrimaryButton>
      }
    >
      <ScreenHeader title="Lapor Gejala" backHref="/peta" />

      <p className="t-body text-ink-soft lg:max-w-3xl">
        Ceritakan gejala yang dialami. Pilih gejala atau isi deskripsi untuk melanjutkan laporan.
      </p>

      {error && !data && (
        <section className="rounded-card border border-line bg-white p-5 lg:max-w-3xl">
          <p role="alert" className="t-body text-danger">{error}</p>
          <button type="button" onClick={reload} className="t-chip mt-3 h-11 rounded-2xl bg-brand px-5 text-white">
            Coba muat ulang
          </button>
        </section>
      )}

      <form
        id="report-form"
        onSubmit={continueReport}
        className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-stretch lg:gap-5"
      >
        <div className="flex min-w-0 flex-col gap-3">
          <section className="flex min-w-0 flex-col gap-2 rounded-card border border-line bg-white p-4 lg:p-5">
            <h2 className="t-section">Jenis gejala</h2>
            <div className="grid grid-cols-2 gap-3">
              {DISEASES.map((disease) => (
                <button
                  key={disease.id}
                  type="button"
                  aria-pressed={draft.disease === disease.id}
                  onClick={() => update({ disease: disease.id })}
                  className={`t-tile h-11 rounded-full border-2 transition-colors ${
                    draft.disease === disease.id ? "border-brand bg-mint text-brand-deep" : "border-line bg-white"
                  }`}
                >
                  {disease.label}
                </button>
              ))}
            </div>
            <p className="sr-only">Kategori terpilih: {DISEASE_LABEL[draft.disease]}</p>
          </section>

          <section className="grid min-w-0 gap-2 rounded-card border border-line bg-white p-4 sm:grid-cols-2 lg:p-4">
            <label className="flex min-w-0 flex-col gap-2">
              <span className="t-chip">Usia yang mengalami</span>
              <select
                value={draft.ageGroup}
                onChange={(event) => {
                  const ageGroup = AGE_GROUPS.find((item) => item.id === event.target.value);
                  if (ageGroup) update({ ageGroup: ageGroup.id });
                }}
                className="t-body h-10 w-full min-w-0 rounded-2xl border border-line bg-surface px-3 text-ink"
              >
                {AGE_GROUPS.map((group) => <option key={group.id} value={group.id}>{group.label}</option>)}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-2">
              <span className="t-chip">Jumlah orang sakit</span>
              <input
                type="number"
                min={1}
                step={1}
                value={draft.count}
                onChange={(event) => update({ count: Math.max(1, Number.parseInt(event.target.value, 10) || 1) })}
                className="t-body h-10 w-full min-w-0 rounded-2xl border border-line bg-surface px-3 text-ink"
              />
            </label>
          </section>

          <section className="flex min-w-0 flex-col gap-1.5 rounded-card border border-line bg-white p-4 lg:p-4">
            <h2 className="t-section">Lokasi kejadian</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex min-w-0 items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-1.5">
                <input
                  type="radio"
                  name="locationMode"
                  checked={draft.locationMode === "gps"}
                  onChange={() => update({ locationMode: "gps" })}
                  className="accent-brand"
                />
                <MapPin size={18} className="shrink-0 text-brand" aria-hidden="true" />
                <span className="t-label">Lokasi perangkat</span>
              </label>
              <label className="flex min-w-0 items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-1.5">
                <input
                  type="radio"
                  name="locationMode"
                  checked={draft.locationMode === "manual"}
                  onChange={() => update({ locationMode: "manual" })}
                  className="accent-brand"
                />
                <span className="t-label">Pilih kelurahan</span>
              </label>
            </div>
            <select
              aria-label="Kelurahan lokasi kejadian"
              value={kel?.id ?? ""}
              disabled={loading || kels.length === 0}
              onChange={(event) => update({ kelurahanId: event.target.value })}
              className="t-body h-10 w-full min-w-0 truncate rounded-2xl border border-line bg-white px-3 text-ink disabled:opacity-60"
            >
              {kels.length === 0 && <option value="">{loading ? "Memuat kelurahan…" : "Kelurahan belum tersedia"}</option>}
              {kels.map((item) => <option key={item.id} value={item.id}>{item.name} • Kec. {item.kecamatan}</option>)}
            </select>
            <p className="t-label text-ink-soft">
              {draft.locationMode === "gps"
                ? "Browser akan meminta izin lokasi saat laporan diproses."
                : "Lokasi laporan menggunakan titik tengah kelurahan."}
            </p>
          </section>

          <section className="flex min-w-0 flex-col gap-2 rounded-card border border-line bg-white p-4 lg:p-4">
            <h2 className="t-section">Pilih gejala yang dialami</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SYMPTOMS.map((symptom) => {
                const selected = draft.manual.includes(symptom.id);
                return (
                  <button
                    key={symptom.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleSymptom(symptom.id)}
                    className={`flex min-h-[76px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-1.5 text-center transition-colors lg:min-h-[80px] ${
                      selected ? "border-brand bg-mint text-brand-deep" : "border-line bg-white text-ink-soft hover:bg-surface"
                    }`}
                  >
                    <span className={`flex size-10 items-center justify-center rounded-2xl ${selected ? "bg-brand text-white" : "bg-surface text-brand-deep"}`}>
                      <SymptomIcon id={symptom.id} size={22} />
                    </span>
                    <span className="t-chip">{symptom.longLabel}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <section className="flex min-w-0 flex-col gap-3 rounded-card border border-line bg-white p-4 lg:p-5">
          <div>
            <h2 className="t-section">Deskripsi gejala</h2>
            <p className="t-body mt-1 text-ink-soft">
              Tuliskan atau ceritakan gejala. Tekan mikrofon untuk mulai, lalu tekan lagi untuk berhenti.
            </p>
          </div>
          <div className="relative flex-1">
            <textarea
              value={draft.story}
              onChange={(event) => update({ story: event.target.value })}
              rows={6}
              maxLength={2000}
              placeholder="Contoh: Anak saya batuk sejak tiga hari lalu, napasnya agak bunyi dan badannya hangat sejak kemarin sore…"
              aria-label="Deskripsi gejala"
              className="t-body h-full min-h-[220px] w-full resize-y rounded-2xl border border-line bg-surface p-4 pb-16 text-ink placeholder:text-ink-soft/70 lg:min-h-[320px] lg:p-5 lg:pb-20"
            />
            <button
              type="button"
              aria-label={recording ? "Berhenti input suara" : "Mulai input suara"}
              aria-pressed={recording}
              onClick={toggleRecording}
              title={recording ? "Berhenti input suara" : "Mulai input suara"}
              className={`absolute bottom-4 right-4 flex min-h-11 items-center gap-2 rounded-full px-4 shadow-sm transition-colors ${
                recording ? "bg-danger text-white" : "bg-brand text-white hover:bg-brand-deep"
              }`}
            >
              {recording ? <MicOff size={19} aria-hidden="true" /> : <Mic size={19} aria-hidden="true" />}
              <span className="t-chip">{recording ? "Berhenti" : "Bicara"}</span>
            </button>
          </div>
          <div className="flex items-start justify-between gap-3">
            <p className="t-label min-h-5 text-ink-soft" aria-live="polite">
              {recording ? "Mendengarkan… bicara dengan jelas dalam Bahasa Indonesia." : ""}
              {interimTranscript ? ` ${interimTranscript}` : ""}
            </p>
            <span className="t-label shrink-0 text-ink-soft">{draft.story.length}/2000</span>
          </div>
          {speechError && <p role="alert" className="t-label text-danger">{speechError}</p>}
          <PrimaryButton
            type="submit"
            disabled={!hasComplaint || loading || !kel}
            className="mx-auto hidden w-full max-w-[380px] lg:flex"
          >
            <ArrowRight size={20} aria-hidden="true" />
            Kirim Laporan
          </PrimaryButton>
        </section>
      </form>
    </Screen>
  );
}

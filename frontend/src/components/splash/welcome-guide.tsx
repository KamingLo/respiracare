"use client";

import { useEffect, useRef } from "react";
import { FileText, Home, MapPin, ShieldCheck, X } from "lucide-react";

export type GuideState = "closed" | "open" | "closing";

type WelcomeGuideProps = {
  state: GuideState;
  onClose: (forever: boolean) => void;
};

const ITEMS = [
  {
    icon: MapPin,
    title: "Peta & Kualitas Udara",
    desc: "Pantau kualitas udara (AQI) dan sebaran laporan ISPA atau diare di sekitar wilayahmu.",
  },
  {
    icon: FileText,
    title: "Lapor Gejala",
    desc: "Laporkan gejala ISPA atau diare yang kamu alami agar petugas Puskesmas bertindak lebih cepat.",
  },
  {
    icon: Home,
    title: "Klinik Terdekat",
    desc: "Temukan informasi lokasi dan jam operasional Puskesmas terdekat di wilayahmu.",
  },
  {
    icon: ShieldCheck,
    title: "Portal Petugas",
    desc: "Khusus petugas kesehatan untuk memantau klaster laporan dan menindaklanjuti wilayah prioritas.",
  },
];

export default function WelcomeGuide({ state, onClose }: WelcomeGuideProps) {
  const primaryRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (state !== "open") return;

    const focusTimer = window.setTimeout(
      () => primaryRef.current?.focus({ preventScroll: true }),
      500
    );
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [state, onClose]);

  if (state === "closed") return null;

  return (
    <div
      className="rwg-backdrop"
      data-state={state}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose(false);
      }}
    >
      <div
        className="rwg-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rwg-title"
        aria-describedby="rwg-sub"
      >
        <button
          type="button"
          className="rwg-close"
          aria-label="Tutup panduan"
          onClick={() => onClose(false)}
        >
          <X size={20} />
        </button>

        <span className="rwg-badge">Panduan singkat</span>
        <h2
          id="rwg-title"
          className="rwg-title"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            whiteSpace: "nowrap",
            fontSize: "clamp(1.1rem, 4vw, 1.35rem)",
          }}
        >
          <span>Selamat datang di RespiraCare</span>
          <span
            aria-hidden="true"
            style={{
              WebkitTextFillColor: "initial",
              color: "initial",
              flexShrink: 0,
            }}
          >
            👋
          </span>
        </h2>
        <p id="rwg-sub" className="rwg-sub">
          Pantau kualitas udara dan kesehatan lingkunganmu.
        </p>

        <ul className="rwg-list">
          {ITEMS.map(({ icon: Icon, title, desc }) => (
            <li key={title} className="rwg-item">
              <span className="rwg-icon" aria-hidden="true">
                <Icon size={20} />
              </span>
              <div>
                <strong className="rwg-item-title">{title}</strong>
                <p className="rwg-item-desc">{desc}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="rwg-actions">
          <button
            ref={primaryRef}
            type="button"
            className="rwg-primary"
            onClick={() => onClose(false)}
          >
            Mengerti, mulai jelajahi!
          </button>
          <button
            type="button"
            className="rwg-secondary"
            onClick={() => onClose(true)}
          >
            Jangan tampilkan lagi
          </button>
        </div>
      </div>
    </div>
  );
}
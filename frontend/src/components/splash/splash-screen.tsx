"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import WelcomeGuide from "./welcome-guide";
import type { GuideState } from "./welcome-guide";
import { SPLASH_CSS } from "./splash-styles";
import { GUIDE_CSS } from "./guide-styles";

const SHOW_MS = 4500;
const REDUCED_SHOW_MS = 1500;
const EXIT_MS = 800;
const GUIDE_EXIT_MS = 250;
const GUIDE_HIDDEN_KEY = "respiracare:guide-hidden";

type Phase = "show" | "exit" | "gone";

function shouldShowIntro(): boolean {
  try {
    if (window.location.pathname !== "/") return false;
    const nav = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    return !nav || nav.type === "navigate";
  } catch {
    return true;
  }
}

function isGuideHidden(): boolean {
  try {
    return localStorage.getItem(GUIDE_HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

const DOTS = [
  { left: "5%", size: 6, delay: -1.0, dur: 7.5, dx: 24 },
  { left: "12%", size: 10, delay: -4.0, dur: 9, dx: -18 },
  { left: "20%", size: 5, delay: -2.5, dur: 6.5, dx: 30 },
  { left: "29%", size: 8, delay: -5.5, dur: 8.5, dx: -26 },
  { left: "37%", size: 6, delay: -0.5, dur: 7, dx: 18 },
  { left: "45%", size: 12, delay: -3.2, dur: 10, dx: -22 },
  { left: "53%", size: 5, delay: -6.0, dur: 6.8, dx: 28 },
  { left: "61%", size: 9, delay: -1.8, dur: 8, dx: -30 },
  { left: "69%", size: 6, delay: -4.6, dur: 7.2, dx: 20 },
  { left: "77%", size: 11, delay: -2.2, dur: 9.5, dx: -16 },
  { left: "85%", size: 5, delay: -5.0, dur: 6.6, dx: 26 },
  { left: "92%", size: 8, delay: -0.8, dur: 8.2, dx: -24 },
  { left: "16%", size: 7, delay: -7.0, dur: 9.2, dx: 14 },
  { left: "74%", size: 7, delay: -6.4, dur: 7.8, dx: -12 },
];

const RING_DELAYS = [1.2, 1.6, 2.0];

export default function SplashScreen() {
  const [phase, setPhase] = useState<Phase>("show");
  const [guide, setGuide] = useState<GuideState>("closed");
  const timerRef = useRef<number | null>(null);

  const finish = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPhase((current) => (current === "show" ? "exit" : current));

    if (isGuideHidden()) {
      document.body.style.overflow = "";
    } else {
      setGuide((current) => (current === "closed" ? "open" : current));
    }
  }, []);

  const closeGuide = useCallback((forever: boolean) => {
    if (forever) {
      try {
        localStorage.setItem(GUIDE_HIDDEN_KEY, "1");
      } catch {
      }
    }
    document.body.style.overflow = "";
    setGuide((current) => (current === "open" ? "closing" : current));
  }, []);

  useEffect(() => {
    if (!shouldShowIntro()) {
      const skip = window.setTimeout(() => setPhase("gone"), 0);
      return () => window.clearTimeout(skip);
    }

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    document.body.style.overflow = "hidden";
    timerRef.current = window.setTimeout(
      finish,
      reduced ? REDUCED_SHOW_MS : SHOW_MS
    );

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      document.body.style.overflow = "";
    };
  }, [finish]);

  useEffect(() => {
    if (phase !== "exit") return;
    const timer = window.setTimeout(() => setPhase("gone"), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (guide !== "closing") return;
    const timer = window.setTimeout(() => setGuide("closed"), GUIDE_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [guide]);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `${SPLASH_CSS}\n${GUIDE_CSS}` }} />

      {phase !== "gone" && (
        <div
          className="rwi-splash"
          data-phase={phase}
          role="status"
          aria-live="polite"
          aria-label="Memuat RespiraCare"
        >
          <div
            aria-hidden="true"
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            {DOTS.map((dot, index) => (
              <span
                key={index}
                className="rwi-dot"
                style={
                  {
                    left: dot.left,
                    width: dot.size,
                    height: dot.size,
                    animationDelay: `${dot.delay}s`,
                    animationDuration: `${dot.dur}s`,
                    "--dx": `${dot.dx}px`,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          <div className="rwi-content">
            <div className="rwi-stage">
              <span aria-hidden="true" className="rwi-glow" />
              {RING_DELAYS.map((delay) => (
                <span
                  key={delay}
                  aria-hidden="true"
                  className="rwi-ring"
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
              <img
                src="/logo.png"
                alt="RespiraCare"
                draggable={false}
                className="rwi-logo"
              />
            </div>

            <div className="rwi-foot">
              <div className="rwi-cues">
                <span className="rwi-cue-in">Memantau udara di wilayahmu…</span>
                <span className="rwi-cue-out">Menjaga kesehatan lingkunganmu…</span>
              </div>
              <div className="rwi-track">
                <div className="rwi-bar" />
              </div>
            </div>
          </div>

          <button type="button" onClick={finish} className="rwi-skip">
            Lewati
          </button>
        </div>
      )}

      <WelcomeGuide state={guide} onClose={closeGuide} />
    </>
  );
}
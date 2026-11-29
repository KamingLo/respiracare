export const SPLASH_CSS = `
html[data-splash-seen="1"] .rwi-splash { display: none !important; }

.rwi-splash {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  isolation: isolate;
  background: radial-gradient(circle at 50% 50%, #ffffff 0%, #f4f8f5 45%, #edf2ee 100%), #edf2ee;
  transition: opacity 0.5s ease 0.3s;
}
.rwi-splash[data-phase="exit"] { opacity: 0; pointer-events: none; }

.rwi-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  transition: opacity 0.3s ease, transform 0.3s ease;
}
.rwi-splash[data-phase="exit"] .rwi-content { opacity: 0; transform: scale(1.04); }

.rwi-stage {
  /* Posisi pusat paru-paru di dalam gambar logo (persen dari lebar/tinggi logo) */
  --lung-x: 91%;
  --lung-y: 50%;
  position: relative;
  width: min(80vw, 480px);
}

.rwi-logo {
  position: relative;
  display: block;
  width: 100%;
  height: auto;
  user-select: none;
  mix-blend-mode: multiply;
  animation:
    rwi-logo-in 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both,
    rwi-breathe 2.4s ease-in-out 0.9s infinite;
}
@keyframes rwi-logo-in {
  from { opacity: 0; transform: scale(0.86); filter: blur(14px); }
  to   { opacity: 1; transform: scale(1);    filter: blur(0); }
}
@keyframes rwi-breathe {
  0%, 100% { transform: scale(1); }
  50%      { transform: scale(1.045); }
}

.rwi-glow {
  position: absolute;
  left: var(--lung-x);
  top: var(--lung-y);
  width: 28%;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 9999px;
  background: radial-gradient(circle, rgba(46, 170, 100, 0.4) 0%, rgba(46, 170, 100, 0) 70%);
  animation:
    rwi-glow-in 0.9s ease-out both,
    rwi-glow 2.4s ease-in-out 0.9s infinite;
}
@keyframes rwi-glow-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes rwi-glow {
  0%, 100% { scale: 0.8;  opacity: 0.7; }
  50%      { scale: 1.25; opacity: 1; }
}

.rwi-ring {
  position: absolute;
  left: var(--lung-x);
  top: var(--lung-y);
  width: 12%;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 9999px;
  border: 2px solid rgba(23, 107, 69, 0.45);
  opacity: 0;
  animation: rwi-ring 2.4s ease-out infinite;
}
@keyframes rwi-ring {
  0%   { scale: 0.4; opacity: 0; }
  15%  { opacity: 0.55; }
  100% { scale: 6;   opacity: 0; }
}

.rwi-dot {
  position: absolute;
  bottom: -12px;
  border-radius: 9999px;
  background: rgba(46, 170, 100, 0.35);
  opacity: 0;
  animation: rwi-rise linear infinite;
}
@keyframes rwi-rise {
  0%   { transform: translate3d(0, 0, 0); opacity: 0; }
  15%  { opacity: 0.8; }
  85%  { opacity: 0.6; }
  100% { transform: translate3d(var(--dx, 20px), -105vh, 0); opacity: 0; }
}

.rwi-foot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  margin-top: 28px;
}

.rwi-cues {
  position: relative;
  width: 256px;
  height: 24px;
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.025em;
  color: #176b45;
}
.rwi-cue-in,
.rwi-cue-out {
  position: absolute;
  left: 0;
  right: 0;
  text-align: center;
  opacity: 0;
}
.rwi-cue-in  { animation: rwi-cue-a 3.6s ease-in-out 0.9s infinite; }
.rwi-cue-out { animation: rwi-cue-b 3.6s ease-in-out 0.9s infinite; }
@keyframes rwi-cue-a {
  0%        { opacity: 0; }
  10%, 40%  { opacity: 1; }
  50%, 100% { opacity: 0; }
}
@keyframes rwi-cue-b {
  0%, 50%   { opacity: 0; }
  60%, 90%  { opacity: 1; }
  100%      { opacity: 0; }
}

.rwi-track {
  width: 192px;
  height: 4px;
  overflow: hidden;
  border-radius: 9999px;
  background: rgba(23, 107, 69, 0.15);
}
.rwi-bar {
  width: 100%;
  height: 100%;
  border-radius: 9999px;
  background: linear-gradient(to right, #34a869, #006b3c);
  transform-origin: left;
  animation: rwi-bar 4.5s cubic-bezier(0.4, 0, 0.2, 1) both;
}
@keyframes rwi-bar {
  from { transform: scaleX(0); }
  to   { transform: scaleX(1); }
}

.rwi-skip {
  position: absolute;
  right: 24px;
  bottom: 24px;
  z-index: 2;
  min-height: 44px;
  padding: 8px 16px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: rgba(23, 107, 69, 0.8);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  opacity: 0;
  animation: rwi-fade 0.5s ease 0.8s both;
}
.rwi-skip:hover { background: rgba(23, 107, 69, 0.1); }
.rwi-skip:focus-visible { outline: 2px solid #176b45; }
@keyframes rwi-fade { from { opacity: 0; } to { opacity: 1; } }

@media (prefers-reduced-motion: reduce) {
  .rwi-ring, .rwi-dot, .rwi-glow { display: none; }
  .rwi-logo { animation: rwi-fade 0.4s ease both; }
  .rwi-cue-in, .rwi-cue-out { animation: none; opacity: 0; }
  .rwi-bar { animation-duration: 1.5s; }
}
`;
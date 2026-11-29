export const GUIDE_CSS = `
.rwg-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9990; /* di bawah intro (9999) agar muncul tepat saat intro memudar */
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(18, 61, 43, 0.35);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  animation: rwg-fade-in 0.4s ease both;
}
.rwg-backdrop[data-state="closing"] { animation: rwg-fade-out 0.25s ease both; }

.rwg-card {
  position: relative;
  width: 100%;
  max-width: 520px; /* diperlebar dari 460px agar judul + emoji muat lega */
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  overflow-x: hidden;
  padding: 20px 24px;
  border-radius: 24px;
  background: #ffffff;
  color: #1f2937;
  box-shadow: 0 24px 60px rgba(18, 61, 43, 0.25);
  animation: rwg-card-in 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) 0.45s both;
}
.rwg-backdrop[data-state="closing"] .rwg-card { animation: rwg-card-out 0.25s ease both; }

@keyframes rwg-fade-in  { from { opacity: 0; } to { opacity: 1; } }
@keyframes rwg-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes rwg-card-in {
  from { opacity: 0; transform: translateY(16px) scale(0.96); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes rwg-card-out {
  from { opacity: 1; transform: scale(1); }
  to   { opacity: 0; transform: scale(0.97); }
}

.rwg-close {
  position: absolute;
  top: 14px;
  right: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: #176b45;
  cursor: pointer;
}
.rwg-close:hover { background: #eaf5ee; }

.rwg-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 9999px;
  background: #eaf5ee;
  color: #176b45;
  font-size: 12px;
  font-weight: 600;
}
.rwg-title {
  margin: 12px 40px 4px 0;
  font-size: 22px;
  line-height: 1.25;
  font-weight: 700;
  color: #123d2b;
}
.rwg-sub {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: #4b5563;
}

.rwg-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 20px 0 0;
  padding: 0;
  list-style: none;
}
.rwg-item { display: flex; gap: 12px; align-items: flex-start; }
.rwg-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: #eaf5ee;
  color: #176b45;
}
.rwg-item-title { display: block; font-size: 14px; font-weight: 700; color: #123d2b; }
.rwg-item-desc { margin: 2px 0 0; font-size: 13px; line-height: 1.45; color: #4b5563; }

.rwg-actions { display: flex; flex-direction: column; gap: 6px; margin-top: 22px; }
.rwg-primary {
  min-height: 46px;
  width: 100%;
  border: 0;
  border-radius: 9999px;
  background: #006b3c;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
}
.rwg-primary:hover { background: #005631; }
.rwg-secondary {
  min-height: 40px;
  border: 0;
  background: transparent;
  color: rgba(23, 107, 69, 0.85);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}
.rwg-secondary:hover { text-decoration: underline; }

.rwg-close:focus-visible,
.rwg-primary:focus-visible,
.rwg-secondary:focus-visible { outline: 2px solid #176b45; outline-offset: 2px; }

@media (prefers-reduced-motion: reduce) {
  .rwg-backdrop, .rwg-card,
  .rwg-backdrop[data-state="closing"],
  .rwg-backdrop[data-state="closing"] .rwg-card { animation-duration: 0.01s; animation-delay: 0s; }
}
`;
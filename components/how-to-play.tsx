"use client";

import { useEffect, useRef } from "react";

type HowToPlayProps = { open: boolean; onClose: () => void };

export function HowToPlay({ open, onClose }: HowToPlayProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab" && dialog.current) {
        const focusable = [...dialog.current.querySelectorAll<HTMLElement>(
          'button, summary, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        )].filter((element) => !element.hasAttribute("disabled"));
        const first = focusable[0];
        const last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.currentTarget === event.target) onClose();
    }}>
      <section ref={dialog} className="modal-card" role="dialog" aria-modal="true" aria-labelledby="how-title">
        <button ref={closeButton} className="modal-close" type="button" onClick={onClose} aria-label="Close">×</button>
        <p className="eyebrow">The rules</p>
        <h2 id="how-title">How to play Areale</h2>
        <ol className="rules-list">
          <li>Pick a different country whose <strong>land area</strong> is closest to the target.</li>
          <li>The target cannot be selected, and areas stay hidden until you submit.</li>
          <li>Land area excludes inland water. There is no timer.</li>
          <li>The closest possible country always earns 1,000 points.</li>
          <li>Daily is the same five rounds for everyone, with one ranked attempt per browser.</li>
        </ol>
        <details className="scoring-details">
          <summary>How scoring works</summary>
          <p>Percentage error: <code>p = |guess − target| ÷ target × 100</code></p>
          <p>Ordinary score: <code>round(1000 × e<sup>−0.02p</sup>)</code>, from 0 to 1,000.</p>
        </details>
        <button className="button button-primary button-wide" type="button" onClick={onClose}>Got it</button>
      </section>
    </div>
  );
}

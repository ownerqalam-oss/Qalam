"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { COMPETITION, isWinnerPopupActive } from "../../lib/competition";
import { serif } from "./fonts";

/**
 * A small card, bottom of the screen, pointing visitors to the Change Within
 * winner's poem. It is not a blocking modal: it waits until the book intro has
 * finished, can be closed, and stays closed once dismissed on this device.
 */

const DISMISS_KEY = "qalam:winner-popup-dismissed";

export default function WinnerPopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isWinnerPopupActive()) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {}

    const html = document.documentElement;
    let timer: number | undefined;
    let observer: MutationObserver | undefined;

    const show = () => {
      timer = window.setTimeout(() => setOpen(true), 1400);
    };

    // Wait for the intro (data-intro="on") to finish before appearing.
    if (html.dataset.intro === "on") {
      observer = new MutationObserver(() => {
        if (html.dataset.intro !== "on") {
          observer?.disconnect();
          show();
        }
      });
      observer.observe(html, { attributes: true, attributeFilter: ["data-intro"] });
    } else {
      show();
    }

    return () => {
      observer?.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, []);

  function dismiss() {
    setOpen(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  }

  if (!open) return null;

  return (
    <aside
      aria-label="Competition winner"
      className={`${serif.variable} fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md overflow-hidden rounded-2xl border border-gold-600/60 bg-[#00142A] text-[#FBF6EC] shadow-[0_18px_50px_rgba(0,20,42,0.45)] md:inset-x-auto md:bottom-6 md:right-6 md:mx-0`}
      style={{ animation: "winner-pop .5s cubic-bezier(.2,.8,.2,1) both" }}
    >
      <style>{`@keyframes winner-pop{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){aside[aria-label="Competition winner"]{animation:none!important}}`}</style>
      <div className="pointer-events-none absolute inset-1.5 rounded-xl border border-[#E8C878]/30" />
      <button
        type="button"
        onClick={dismiss}
        aria-label="Close"
        className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full text-[#E8C878] transition-colors hover:bg-white/10"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      <div className="px-6 py-5 pr-12 text-center md:text-left">
        <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#E8C878]">
          {COMPETITION.title} · The winner
        </p>
        <p className="mt-2 text-[26px] font-semibold leading-tight text-[#F4C84A]" style={{ fontFamily: "var(--font-serif)", fontStyle: "italic" }}>
          A Week For Change, A Lifetime to Act
        </p>
        <p className="mt-1 text-sm text-[#FBF6EC]/80">
          The Grand Dinner is over. Read the poem that won.
        </p>
        <Link
          href={COMPETITION.winnerPath}
          onClick={dismiss}
          className="mt-4 inline-flex items-center rounded-full bg-maroon-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-maroon-800"
        >
          Read the winning poem &rarr;
        </Link>
      </div>
    </aside>
  );
}

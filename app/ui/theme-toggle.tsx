"use client";

import { useRef, useSyncExternalStore } from "react";

type Mode = "light" | "dark";

// The mode lives on <html data-mode>, set before paint by layout.tsx.
// This button reads it and flips it, and remembers the choice.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
  return () => observer.disconnect();
}
const read = (): Mode => (document.documentElement.dataset.mode === "dark" ? "dark" : "light");

const SWAP_MS = 150; // --text-swap-dur

export default function ThemeToggle() {
  const mode = useSyncExternalStore(subscribe, read, () => "light" as Mode);
  const next: Mode = mode === "dark" ? "light" : "dark";
  const label = useRef<HTMLSpanElement>(null);

  function apply() {
    document.documentElement.dataset.mode = next;
    try {
      localStorage.setItem("mode", next);
    } catch {}
  }

  function flip() {
    const el = label.current;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!el || still) return apply();

    // "Text states swap" from transitions.dev: the old label leaves upward through a blur...
    el.classList.add("is-exit");
    setTimeout(() => {
      // ...then waits below, hidden, while the page cross-fades to the other mode...
      el.classList.remove("is-exit");
      el.classList.add("is-enter-start");
      if (document.startViewTransition) document.startViewTransition(apply);
      else apply();
      // ...and rises back in with the new label.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          void el.offsetWidth;
          el.classList.remove("is-enter-start");
        }),
      );
    }, SWAP_MS);
  }

  return (
    <button type="button" onClick={flip} className="btn btn--quiet btn--sm">
      <span ref={label} className="t-text-swap">
        {next === "dark" ? "Dark mode" : "Light mode"}
      </span>
    </button>
  );
}

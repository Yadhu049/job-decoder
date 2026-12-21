"use client";

import { useEffect, useRef } from "react";

// "Thinking states" from transitions.dev: the line shimmers while it holds, and when
// `text` changes the old line leaves upward through a blur while the new one rises in.
// The lines are managed directly in the DOM (as in the recipe), so React only owns the box.
// `longest` sits invisibly underneath to hold the box's size steady during a swap.
export default function ThinkingLine({ text, longest }: { text: string; longest: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const live = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const make = (t: string) => {
      const span = document.createElement("span");
      span.className = "t-think-text";
      span.textContent = t;
      span.setAttribute("data-text", t);
      return span;
    };

    // First line: just show it
    if (!live.current) {
      live.current = el.appendChild(make(text));
      return;
    }
    if (live.current.textContent === text) return;

    const css = getComputedStyle(document.documentElement);
    const ms = (name: string, fallback: number) => {
      const v = parseFloat(css.getPropertyValue(name));
      return Number.isFinite(v) ? v : fallback;
    };
    const swap = ms("--think-swap", 150);
    const gap = ms("--think-gap", 50);

    const leaving = live.current;
    leaving.classList.add("is-exit");
    const next = make(text);
    next.classList.add("is-enter-start");
    live.current = el.appendChild(next);

    const release = setTimeout(() => {
      void next.offsetWidth; // flush the starting position
      next.classList.remove("is-enter-start");
    }, gap);
    const cleanup = setTimeout(() => leaving.remove(), swap + gap);
    return () => {
      clearTimeout(release);
      clearTimeout(cleanup);
      next.classList.remove("is-enter-start");
      leaving.remove();
    };
  }, [text]);

  return (
    <span ref={box} className="t-think">
      <span className="t-think-sizer" aria-hidden>
        {longest}
      </span>
    </span>
  );
}

"use client";

import { useEffect, useSyncExternalStore } from "react";

// Three-way theme switch: light, dark, or follow the device (system).
// The choice lives on <html data-pref> and in localStorage ("mode"); what is
// showing lives on <html data-mode="dark">. layout.tsx sets both before paint.

type Pref = "light" | "dark" | "system";

const darkQuery = () => matchMedia("(prefers-color-scheme: dark)");

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-pref"] });
  return () => observer.disconnect();
}
const read = (): Pref => {
  const p = document.documentElement.dataset.pref;
  return p === "dark" || p === "system" ? p : "light";
};

// Show the right colours for a choice ("system" asks the device)
function show(pref: Pref) {
  const root = document.documentElement;
  root.dataset.pref = pref;
  const dark = pref === "dark" || (pref === "system" && darkQuery().matches);
  if (dark) root.dataset.mode = "dark";
  else delete root.dataset.mode;
}

function choose(pref: Pref) {
  try {
    localStorage.setItem("mode", pref);
  } catch {}
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // One soft cross-fade of the whole page (styles in transitions.css), unless motion is reduced
  if (!still && document.startViewTransition) document.startViewTransition(() => show(pref));
  else show(pref);
}

// Icons: drawn in one 1.5 stroke, 16px, in the colour of their button
const Sun = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
    <circle cx="8" cy="8" r="3" />
    <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.06 1.06M11.54 11.54l1.06 1.06M3.4 12.6l1.06-1.06M11.54 4.46l1.06-1.06" />
  </svg>
);
const Moon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden>
    <path d="M13.5 9.8A5.75 5.75 0 0 1 6.2 2.5a5.75 5.75 0 1 0 7.3 7.3Z" />
  </svg>
);
const Monitor = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="1.75" y="2.5" width="12.5" height="8.5" rx="1.5" />
    <path d="M5.5 14h5M8 11v3" />
  </svg>
);

const OPTIONS: { value: Pref; label: string; Icon: () => React.ReactElement }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

export default function ThemeToggle() {
  const pref = useSyncExternalStore(subscribe, read, () => "light" as Pref);

  // While "system" is chosen, follow the device if its setting changes
  useEffect(() => {
    if (pref !== "system") return;
    const q = darkQuery();
    const follow = () => show("system");
    q.addEventListener("change", follow);
    return () => q.removeEventListener("change", follow);
  }, [pref]);

  return (
    <div role="group" aria-label="Colour theme" className="theme-switch">
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={pref === value}
          aria-label={`${label} theme`}
          title={label}
          onClick={() => choose(value)}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}

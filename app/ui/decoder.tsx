"use client";

import { useEffect, useRef, useState } from "react";
import { EXAMPLE, HINT, MAX_CHARS, errorText, loadingText, precheck } from "./copy";
import Result, { type Success } from "./result";

type State =
  | { kind: "idle" }
  | { kind: "loading"; startedAt: number }
  | { kind: "done"; result: Success }
  | { kind: "error"; code: string };

export default function Decoder() {
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [seconds, setSeconds] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const resultTitle = useRef<HTMLDivElement>(null);

  const loading = state.kind === "loading";
  const tooLong = text.length > MAX_CHARS;

  // Tick the waiting time so the loading message can change
  useEffect(() => {
    if (state.kind !== "loading") return;
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - state.startedAt) / 1000)), 500);
    return () => clearInterval(timer);
  }, [state]);

  // Move focus to the result title so keyboard and screen-reader users land on it
  useEffect(() => {
    if (state.kind === "done") resultTitle.current?.querySelector<HTMLElement>("#result-title")?.focus();
  }, [state]);

  async function decode(posting: string) {
    const problem = precheck(posting);
    if (problem) {
      setState({ kind: "error", code: problem });
      return;
    }
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    setSeconds(0);
    setState({ kind: "loading", startedAt: Date.now() });

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: posting }),
        signal: ac.signal,
      });
      const body = await res.json();
      if (body.ok) setState({ kind: "done", result: body as Success });
      else setState({ kind: "error", code: body.code ?? "ai_error" });
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // cancelled on purpose
      setState({ kind: "error", code: navigator.onLine ? "ai_error" : "offline" });
    } finally {
      if (controller.current === ac) controller.current = null;
    }
  }

  function cancel() {
    controller.current?.abort();
    setState({ kind: "idle" });
  }

  function tryExample() {
    setText(EXAMPLE);
    decode(EXAMPLE);
  }

  return (
    // Phones/tablets: one column. Laptops (lg): posting on the left, result on the right.
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          decode(text);
        }}
        className="rise rounded-2xl border border-line bg-card p-5 sm:p-6 lg:sticky lg:top-6"
        style={{ animationDelay: "80ms" }}
      >
        <label htmlFor="posting" className="block font-display text-lg font-semibold">
          Job posting
        </label>
        <p id="posting-hint" className="mt-1 text-sm text-muted">
          {HINT}
        </p>
        <textarea
          id="posting"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-describedby="posting-hint posting-count"
          placeholder={"e.g. \"We're hiring a Junior Developer to join our team in Pune...\""}
          rows={9}
          disabled={loading}
          className="mt-4 block w-full resize-y rounded-xl lg:min-h-[22rem] border border-line bg-paper/70 px-4 py-3 leading-relaxed text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-60"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p id="posting-count" className={`font-label text-xs ${tooLong ? "font-semibold text-accent" : "text-muted"}`}>
            {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={tryExample}
              disabled={loading}
              className="rounded-full border border-line px-4 py-2 text-sm transition hover:border-ink disabled:opacity-50"
            >
              Try an example
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink shadow-sm transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
            >
              Decode
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-8">
        {/* Laptop-only placeholder so the right side isn't empty before the first decode */}
        {state.kind === "idle" && (
          <div className="hidden min-h-[24rem] place-items-center rounded-2xl border border-dashed border-line p-8 text-center text-muted lg:grid">
            <p>Your decoded posting will appear here.</p>
          </div>
        )}

        {/* Status area: announced to screen readers */}
        <div aria-live="polite">
          {state.kind === "loading" && (
            <div className="rise flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-5 py-4">
              <p className="flex items-center gap-3">
                <span className="flex gap-1" aria-hidden>
                  <span className="dot size-1.5 rounded-full bg-accent" />
                  <span className="dot size-1.5 rounded-full bg-accent [animation-delay:150ms]" />
                  <span className="dot size-1.5 rounded-full bg-accent [animation-delay:300ms]" />
                </span>
                {loadingText(seconds)}
              </p>
              <button type="button" onClick={cancel} className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink">
                Cancel
              </button>
            </div>
          )}

          {state.kind === "error" && (
            <div role="alert" className="rise flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/40 bg-card px-5 py-4">
              <p>{errorText(state.code)}</p>
              {!["empty", "too_short", "too_long", "url_only", "not_a_job"].includes(state.code) && (
                <button type="button" onClick={() => decode(text)} className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink">
                  Try again
                </button>
              )}
            </div>
          )}
        </div>

        {state.kind === "done" && (
          <div ref={resultTitle}>
            <Result result={state.result} />
          </div>
        )}
      </div>
    </div>
  );
}

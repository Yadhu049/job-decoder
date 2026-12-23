"use client";

import { useEffect, useRef, useState } from "react";
import { EXAMPLE, HINT, LABEL, MAX_CHARS, errorText, loadingText, precheck } from "./copy";
import Result, { Ghost, type Success } from "./result";
import ThinkingLine from "./thinking-line";

// Problems with what was pasted (no "Try again": the fix is in the box)
const INPUT_PROBLEMS = ["empty", "too_short", "too_long", "url_only", "not_a_job", "hidden_instructions"];
// Daily limits: trying again today won't help, so no "Try again" link
const NO_RETRY = ["visitor_daily", "app_daily"];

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
  // The shake runs on a wrapper: React rewrites the textarea's own classes when the error shows
  const shaker = useRef<HTMLDivElement>(null);

  const loading = state.kind === "loading";
  const tooLong = text.length > MAX_CHARS;
  const inputProblem = state.kind === "error" && INPUT_PROBLEMS.includes(state.code);
  // The faint preview sheet: before a decode, and while the problem is with what was pasted
  const preview = state.kind === "idle" || inputProblem;
  // The count only matters near the limit
  const showCount = text.length > MAX_CHARS * 0.8;
  // The right-hand sheet shows once there is something to show (never for an input problem alone)
  const showRight = (state.kind !== "idle" && !inputProblem) || text.trim().length > 0;

  // "Error state shake" from transitions.dev: replay the shake from a clean start
  function shake() {
    const el = shaker.current;
    if (!el) return;
    el.classList.remove("is-shaking");
    void el.offsetWidth;
    el.classList.add("is-shaking");
    setTimeout(() => el.classList.remove("is-shaking"), 300);
  }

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
      shake();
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
      else {
        setState({ kind: "error", code: body.code ?? "ai_error" });
        if (INPUT_PROBLEMS.includes(body.code)) shake();
      }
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
    <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-0">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          decode(text);
        }}
        className="lg:sticky lg:top-6 lg:pr-12"
      >
        {/* Instruction set large, the detail people miss set quiet under it (texts reveal from transitions.dev) */}
        <label htmlFor="posting" className="t-stagger-line block text-2xl leading-tight font-medium tracking-[-0.02em]">
          {LABEL}
        </label>
        <p id="posting-hint" className="t-stagger-line t-stagger-line--2 mt-2 max-w-[44ch] text-muted">
          {HINT}
        </p>
        {/* The composer: one paper surface with the writing area and a toolbar
            (after the code windows and composers in the Resend and Vercel systems, in Coral's paper) */}
        <div ref={shaker} className="t-input mt-5">
          <div className={`composer ${inputProblem ? "is-error" : ""}`}>
            <textarea
              id="posting"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                // Typing is fixing the problem, so stop pointing at it
                if (inputProblem) setState({ kind: "idle" });
              }}
              onKeyDown={(e) => {
                // Cmd/Ctrl + Enter decodes (a shortcut for keyboard users, not shown on screen)
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              aria-describedby={["posting-hint", inputProblem && "posting-error", showCount && "posting-count"].filter(Boolean).join(" ")}
              aria-invalid={inputProblem || undefined}
              placeholder="e.g. “We’re hiring a Junior Developer to join our team in Pune…”"
              rows={9}
              disabled={loading}
              className="composer-field block disabled:opacity-60 lg:min-h-[20rem]"
            />
            <div className="composer-bar">
              <button type="button" onClick={tryExample} disabled={loading} className="textlink text-sm whitespace-nowrap">
                Try an example
              </button>
              {showCount && (
                <p id="posting-count" className={`font-outlier text-xs tabular-nums ${tooLong ? "font-semibold text-accent-2" : "text-muted"}`}>
                  {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
                </p>
              )}
              <button type="submit" disabled={loading} className="btn btn--primary ml-auto">
                Decode
              </button>
            </div>
          </div>
        </div>
        {/* A problem with the pasted text is said right under the box it is about */}
        {state.kind === "error" && inputProblem && (
          <p id="posting-error" role="alert" className="t-error-msg mt-3 text-sm text-accent-2">
            {errorText(state.code)}
          </p>
        )}
      </form>

      {showRight && (
      // Before the first decode the preview sheet is laptop-only, as before
      <div className={`stock p-6 sm:p-8 ${preview ? "hidden lg:block" : ""}`}>
        {/* Before the first decode (laptops): a faint preview of what the result looks like.
            While decoding (all screens): the same preview, shimmering. */}
        {preview && <Ghost />}

        {/* Status area: announced to screen readers */}
        {/* Only takes space when a message shows, so the result lines up with the posting box */}
        <div aria-live="polite" className={state.kind === "loading" ? "mb-4" : ""}>
          {state.kind === "loading" && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <ThinkingLine text={loadingText(seconds)} longest="Sorry, the AI is busy! Still trying…" />
              </div>
              <button type="button" onClick={cancel} className="textlink text-sm">
                Cancel
              </button>
            </div>
          )}

          {state.kind === "error" && !inputProblem && (
            <div role="alert" className="t-error-msg flex flex-wrap items-center justify-between gap-3 border-l-2 border-accent-2 py-1 pl-4">
              <p>{errorText(state.code)}</p>
              {!NO_RETRY.includes(state.code) && (
                <button type="button" onClick={() => decode(text)} className="textlink text-sm">
                  Try again
                </button>
              )}
            </div>
          )}
        </div>

        {state.kind === "loading" && <Ghost loading />}

        {state.kind === "done" && (
          <div ref={resultTitle} className="t-reveal">
            <Result result={state.result} />
          </div>
        )}
      </div>
      )}
    </div>
  );
}

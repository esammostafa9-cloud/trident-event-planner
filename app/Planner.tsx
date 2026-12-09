"use client";

import { useEffect, useRef, useState } from "react";
import type { CheckResult } from "@/lib/checks";
import type { Agent, FinalIssue, Plan, PlanEvent, PlanInput, Steps } from "@/lib/schema";
import { Results } from "./Results";
import { AGENTS } from "@/lib/agents/meta";
import { ThreadRow, type RowKind } from "./Thread";

export type Done = {
  mode: "ai" | "demo";
  input: PlanInput;
  steps: Steps;
  plan: Plan;
  checks: CheckResult[];
  issues: FinalIssue[];
  rounds: number;
};

type FeedItem = {
  id: number;
  agent: Agent;
  kind: RowKind;
  text: string;
  tag?: string;
  at: number;
};

const PRESETS = ["College fest", "Workshop", "Birthday party", "Wedding reception", "Team offsite"];
const CURRENCIES = ["MYR", "USD", "INR", "SGD", "EUR", "GBP"];

const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

type Form = { eventType: string; date: string; budget: string; currency: string; guests: string; startTime: string; durationHours: string; location: string; notes: string };
const EXAMPLES: { label: string; days: number; form: Omit<Form, "date"> }[] = [
  { label: "College fest · 300 guests · MYR 5,000", days: 60, form: { eventType: "College fest", budget: "5000", currency: "MYR", guests: "300", startTime: "10:00", durationHours: "8", location: "University main hall, Kuala Lumpur", notes: "Outdoor food stalls, band performances" } },
  { label: "Birthday · 20 guests · MYR 800 · in 10 days", days: 10, form: { eventType: "Birthday party", budget: "800", currency: "MYR", guests: "20", startTime: "18:00", durationHours: "4", location: "Home garden", notes: "Turning 30, some vegetarian friends" } },
  { label: "Impossible: wedding · 200 guests · MYR 500", days: 20, form: { eventType: "Wedding reception", budget: "500", currency: "MYR", guests: "200", startTime: "11:00", durationHours: "5", location: "", notes: "" } },
];
const EMPTY: Form = { eventType: "", date: "", budget: "", currency: "MYR", guests: "", startTime: "10:00", durationHours: "4", location: "", notes: "" };

function describe(e: PlanEvent): Omit<FeedItem, "id" | "at"> | null {
  const p = e.payload as Record<string, unknown> & { text?: string };
  switch (e.type) {
    case "thinking":
      return { agent: e.agent, kind: "thinking", text: `${p.text}…` };
    case "message":
      return { agent: e.agent, kind: p.sentBack ? "handoff" : p.verdict === "approve" ? "approved" : p.verdict === "flagged" ? "flagged" : "message", text: String(p.text) };
    case "result": {
      const d = p.data as Record<string, unknown[]>;
      if (p.kind === "steps") return null;
      const count = p.kind === "schedule" ? `${d.items.length} slots` : p.kind === "budget" ? `${d.lines.length} lines` : `${d.items.length} tasks`;
      return { agent: e.agent, kind: "message", text: `Delivered the ${p.kind} (${count})` };
    }
    case "issue":
      return { agent: e.agent, kind: p.severity === "high" ? "high" : p.severity === "medium" ? "medium" : "low", text: String(p.problem), tag: p.source === "code" ? "Code check" : "AI review" };
    case "fix":
      return { agent: e.agent, kind: "fix", text: String(p.change) };
    default:
      return null;
  }
}

export default function Planner() {
  const [form, setForm] = useState<Form>(EMPTY);
  const [running, setRunning] = useState(false);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [status, setStatus] = useState<Partial<Record<Agent, string>>>({});
  const [active, setActive] = useState<Agent | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const [returned, setReturned] = useState(0);
  const feedRef = useRef<HTMLOListElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const startRef = useRef(0);

  useEffect(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [feed.length]);
  useEffect(() => {
    if (done) resultsRef.current?.focus();
  }, [done]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function apply(e: PlanEvent) {
    const p = e.payload as Record<string, unknown>;
    if (e.type === "error") return setError(String(p.message));
    if (e.type === "done") {
      setActive(null);
      setStatus((s) => ({ ...s, mastermind: "Done", workhorse: "Done", devil: "Signed off" }));
      return setDone(p as unknown as Done);
    }
    if (e.agent === "system") {
      if (p.reset) {
        setFeed([]);
        setReturned(0);
      }
      return setNotice(String(p.text));
    }
    if (e.type === "thinking") {
      setActive(e.agent);
      setStatus((s) => ({ ...s, [e.agent]: String(p.text) }));
    }
    if (p.sentBack) setReturned((n) => n + 1);
    const item = describe(e);
    if (item) setFeed((f) => [...f, { ...item, id: f.length, at: Date.now() - startRef.current }]);
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setRunning(true);
    startRef.current = Date.now();
    setFeed([]);
    setStatus({});
    setNotice("");
    setError("");
    setDone(null);
    setReturned(0);
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, budget: Number(form.budget), guests: Number(form.guests), durationHours: Number(form.durationHours) }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `Request failed (${res.status})`);
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      let ended = false;
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        buf += value;
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const l of lines) {
          if (!l.trim()) continue;
          const e = JSON.parse(l) as PlanEvent;
          if (e.type === "done" || e.type === "error") ended = true;
          apply(e);
        }
      }
      if (!ended) throw new Error("The connection dropped before the plan was finished. Please try again.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setRunning(false);
      setActive(null);
    }
  }

  const started = running || feed.length > 0;

  return (
    <div className="space-y-10">
      <form onSubmit={submit} className="no-print rounded-3xl border border-line bg-panel p-5 sm:p-8" aria-labelledby="form-title">
        <h3 id="form-title" className="font-display text-xl font-bold">Your event</h3>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Fill in an example">
          <span className="text-sm text-muted">Try an example:</span>
          {EXAMPLES.map((x) => (
            <button key={x.label} type="button" onClick={() => setForm({ ...x.form, date: inDays(x.days) })} className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-accent hover:text-text">
              {x.label}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="eventType" className="label">Event type</label>
            <input id="eventType" name="eventType" required minLength={2} maxLength={60} value={form.eventType} onChange={set("eventType")} placeholder="e.g. College fest, workshop, birthday party" className="field" />
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button key={p} type="button" aria-pressed={form.eventType === p} onClick={() => setForm((f) => ({ ...f, eventType: p }))} className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:text-text aria-pressed:border-accent aria-pressed:text-accent-text">
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="date" className="label">Date</label>
            <input id="date" name="date" type="date" required value={form.date} onChange={set("date")} className="field" />
          </div>
          <div>
            <label htmlFor="guests" className="label">Number of guests</label>
            <input id="guests" name="guests" type="number" inputMode="numeric" required min={1} max={5000} value={form.guests} onChange={set("guests")} placeholder="e.g. 120" className="field" />
          </div>
          <div>
            <label htmlFor="budget" className="label">Total budget</label>
            <div className="flex gap-2">
              <label htmlFor="currency" className="sr-only">Currency</label>
              <select id="currency" name="currency" value={form.currency} onChange={set("currency")} className="field w-24 shrink-0">
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
              <input id="budget" name="budget" type="number" inputMode="decimal" required min={1} max={10000000} value={form.budget} onChange={set("budget")} placeholder="e.g. 5000" className="field min-w-0" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="startTime" className="label">Starts at</label>
              <input id="startTime" name="startTime" type="time" required value={form.startTime} onChange={set("startTime")} className="field" />
            </div>
            <div>
              <label htmlFor="durationHours" className="label">Hours</label>
              <input id="durationHours" name="durationHours" type="number" required min={1} max={16} step={0.5} value={form.durationHours} onChange={set("durationHours")} className="field" />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="location" className="label">Location <span className="text-muted">(optional)</span></label>
            <input id="location" name="location" maxLength={80} value={form.location} onChange={set("location")} placeholder="e.g. Community hall, Penang" className="field" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="notes" className="label">Anything the agents should know <span className="text-muted">(optional)</span></label>
            <textarea id="notes" name="notes" maxLength={400} rows={2} value={form.notes} onChange={set("notes")} placeholder="e.g. outdoor, mostly vegetarian guests, needs a projector" className="field" />
          </div>
        </div>

        {error && !running && (
          <p role="alert" className="mt-4 rounded-xl border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>
        )}

        <button type="submit" disabled={running} className="mt-6 w-full rounded-full bg-accent px-6 py-3 font-semibold text-white shadow-[0_0_40px_-8px_var(--accent)] transition-colors hover:bg-accent-strong disabled:cursor-wait disabled:opacity-70 sm:w-auto">
          {running ? "The agents are working…" : "Plan my event"}
        </button>
      </form>

      {started && (
        <section aria-labelledby="war-room" className="no-print">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="war-room" className="font-display text-2xl font-bold">War room</h2>
            {notice && <p className="rounded-full border border-warn/40 px-3 py-1 text-xs text-warn">{notice}</p>}
          </div>

          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {(Object.keys(AGENTS) as (keyof typeof AGENTS)[]).map((k) => (
              <li key={k} className={`rounded-2xl border bg-panel p-4 transition-colors ${active === k ? "border-accent shadow-[0_0_30px_-10px_var(--accent)]" : "border-line"}`}>
                <div className="flex items-center gap-3">
                  <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${AGENTS[k].tone} ${active === k ? "pulse" : ""}`}>{AGENTS[k].mark}</span>
                  <div className="min-w-0">
                    <p className="font-semibold">{AGENTS[k].name}</p>
                    <p className="truncate text-xs text-muted">{done || active === k ? status[k] ?? "Waiting" : status[k] ? "Standing by" : "Waiting"}</p>
                  </div>
                </div>
                {k === "workhorse" && returned > 0 && (
                  <p key={returned} className="rise mt-3 inline-block rounded-full border border-bad/40 bg-bad/10 px-2 py-0.5 text-xs text-bad">
                    ↩ Work sent back by the Devil
                  </p>
                )}
              </li>
            ))}
          </ul>

          <ol ref={feedRef} aria-live="polite" aria-relevant="additions" aria-busy={running} className="mt-4 max-h-[30rem] overflow-y-auto rounded-2xl border border-line bg-panel px-3 py-1 sm:px-4">
            {feed.map((f) => (
              <ThreadRow key={f.id} k={f.agent as keyof typeof AGENTS} kind={f.kind} time={clock(f.at)} tag={f.tag}>
                {f.text}
              </ThreadRow>
            ))}
            {running && (
              <li className="flex items-center gap-3 py-2 text-xs text-muted">
                <span aria-hidden className="pulse grid size-6 place-items-center rounded-full border border-dashed border-line">·</span>
                Streaming live…
              </li>
            )}
          </ol>
        </section>
      )}

      {done && (
        <div ref={resultsRef} tabIndex={-1} className="outline-none">
          <Results done={done} />
        </div>
      )}
    </div>
  );
}

// Time since the run started, as m:ss.
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

"use client";

import { useState } from "react";
import { money } from "@/lib/checks";
import { makePdf, type PdfLine } from "@/lib/pdf";
import type { Done } from "./Planner";

const WHEN_LABEL = { weeks_before: "Weeks before", week_before: "The week before", day_before: "The day before", on_the_day: "On the day" } as const;
const WHEN_ORDER = Object.keys(WHEN_LABEL) as (keyof typeof WHEN_LABEL)[];

// Violet shades for the donut, from the accent tokens; the buffer uses the "ok" token.
const shade = (i: number, n: number) => `color-mix(in oklch, var(--accent-text) ${Math.round(100 - (i / Math.max(n - 1, 1)) * 85)}%, var(--accent-strong))`;

function donutFor(amounts: number[], scale: number) {
  const ends = amounts.map((_, i) => (amounts.slice(0, i + 1).reduce((a, b) => a + b, 0) / scale) * 100);
  const stops = amounts.map((_, i) => `${shade(i, amounts.length)} ${i ? ends[i - 1] : 0}% ${ends[i]}%`);
  return `conic-gradient(${[...stops, `var(--ok) ${ends.at(-1) ?? 0}% 100%`].join(", ")})`;
}

export function toMarkdown({ input, plan, checks, issues, mode }: Done) {
  const cur = input.currency;
  const total = plan.budget.lines.reduce((s, l) => s + l.amount, 0);
  const md = [
    `# ${input.eventType} plan`,
    `${input.date} · ${input.guests} guests · budget ${money(input.budget, cur)}${input.location ? ` · ${input.location}` : ""}`,
    `Made by Trident (${mode === "ai" ? "AI agents" : "demo mode"}). ${checks.filter((c) => c.ok).length}/${checks.length} code checks passed.`,
    "",
    "## Schedule",
    ...plan.schedule.items.map((i) => `- **${i.start}–${i.end}** ${i.title} (${i.owner})${i.note ? `: ${i.note}` : ""}`),
    "",
    "## Budget",
    "| Category | Amount | Share |",
    "|---|---:|---:|",
    ...plan.budget.lines.map((l) => `| ${l.category} | ${money(l.amount, cur)} | ${Math.round((l.amount / input.budget) * 100)}% |`),
    `| Buffer (unallocated) | ${money(Math.max(input.budget - total, 0), cur)} | ${Math.round((Math.max(input.budget - total, 0) / input.budget) * 100)}% |`,
    "",
    "## Checklist",
    ...WHEN_ORDER.flatMap((w) => {
      const items = plan.checklist.items.filter((i) => i.when === w);
      return items.length ? [`### ${WHEN_LABEL[w]}`, ...items.map((i) => `- [ ] ${i.task} (${i.owner})`), ""] : [];
    }),
    "## What the Devil caught",
    ...issues.map((i) => `- [${i.status === "fixed" ? "fixed" : "open"}] (${i.severity}) ${i.problem}${i.change ? ` → ${i.change}` : ""}`),
  ];
  return md.join("\n");
}

const VIOLET: [number, number, number] = [0.36, 0.13, 0.71];
const GREY: [number, number, number] = [0.42, 0.42, 0.46];

// The same content as the Markdown export, laid out for a downloadable PDF.
export function planPdf({ input, plan, checks, issues, mode }: Done) {
  const cur = input.currency;
  const total = plan.budget.lines.reduce((s, l) => s + l.amount, 0);
  const buffer = Math.max(input.budget - total, 0);
  const pct = (n: number) => `${Math.round((n / input.budget) * 100)}%`;
  const h = (text: string): PdfLine => ({ text, size: 14, bold: true, color: VIOLET, gap: 14 });
  const open = issues.filter((i) => i.status === "open").length;
  const lines: PdfLine[] = [
    { text: `${input.eventType} plan`, size: 22, bold: true },
    { text: `${input.date} · ${input.startTime}, ${input.durationHours} h · ${input.guests} guests · budget ${money(input.budget, cur)}${input.location ? ` · ${input.location}` : ""}`, color: GREY, gap: 2 },
    { text: `Made by Trident (${mode === "ai" ? "AI agents" : "demo mode"}). ${checks.filter((c) => c.ok).length}/${checks.length} code checks passed${open ? `, ${open} item(s) left for you to decide` : ""}.`, color: GREY },
    h("Schedule"),
    ...plan.schedule.items.flatMap((i): PdfLine[] => [
      { text: `${i.start}–${i.end}   ${i.title}`, bold: true, gap: 4 },
      { text: `${i.owner}${i.note ? ` · ${i.note}` : ""}`, color: GREY, indent: 65 },
    ]),
    h("Budget split"),
    ...plan.budget.lines.flatMap((l): PdfLine[] => [
      { text: `${l.category}: ${money(l.amount, cur)} (${pct(l.amount)})`, bold: true, gap: 4 },
      ...(l.note ? [{ text: l.note, color: GREY, indent: 12 }] : []),
    ]),
    { text: `Buffer (unallocated): ${money(buffer, cur)} (${pct(buffer)})`, bold: true, gap: 4, color: [0.02, 0.5, 0.35] },
    h("Checklist"),
    ...WHEN_ORDER.flatMap((w) => {
      const items = plan.checklist.items.filter((i) => i.when === w);
      return items.length ? [{ text: WHEN_LABEL[w], bold: true, gap: 6 }, ...items.map((i): PdfLine => ({ text: `[  ]  ${i.task} (${i.owner})`, indent: 12 }))] : [];
    }),
    h("What the Devil caught"),
    ...(issues.length ? [] : [{ text: "Nothing to send back: the plan passed review first time." }]),
    ...issues.flatMap((i): PdfLine[] => [
      { text: `${i.status === "fixed" ? "Fixed" : "Open"} · ${i.severity} risk · ${i.target}`, bold: true, gap: 6, color: i.status === "fixed" ? [0.02, 0.5, 0.35] : [0.7, 0.4, 0] },
      { text: `Problem: ${i.problem}`, indent: 12 },
      ...(i.change && i.status === "fixed" ? [{ text: `Fix: ${i.change}`, indent: 12 }] : []),
    ]),
  ];
  return makePdf(lines, `${input.eventType} plan`);
}

export function Results({ done }: { done: Done }) {
  const { input, plan, checks, issues, mode, steps } = done;
  const cur = input.currency;
  const total = plan.budget.lines.reduce((s, l) => s + l.amount, 0);
  const buffer = Math.max(input.budget - total, 0);
  const passed = checks.filter((c) => c.ok).length;
  const fixed = issues.filter((i) => i.status === "fixed").length;
  const open = issues.filter((i) => i.status === "open");
  const allPass = passed === checks.length;
  const clean = allPass && open.length === 0;
  const verdict = [`${passed}/${checks.length} code checks passed`, fixed ? `${fixed} issue${fixed === 1 ? "" : "s"} fixed` : "", open.length ? `${open.length} left for you to decide` : ""].filter(Boolean).join(" · ");
  const ordered = [...issues].sort((a, b) => (a.status === b.status ? 0 : a.status === "open" ? -1 : 1));
  const SEV = { high: "border-bad/40 bg-bad/10 text-bad", medium: "border-warn/40 bg-warn/10 text-warn", low: "border-line bg-panel-strong text-muted" } as const;
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const [copied, setCopied] = useState("");

  const donut = donutFor(plan.budget.lines.map((l) => l.amount), Math.max(total, input.budget));

  function downloadPdf() {
    try {
      const url = URL.createObjectURL(new Blob([planPdf(done)], { type: "application/pdf" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: `${input.eventType.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-plan.pdf` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setCopied("PDF downloaded");
    } catch {
      setCopied("Could not create the PDF. Use Print instead.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(toMarkdown(done));
      setCopied("Copied as Markdown");
    } catch {
      setCopied("Copy failed: your browser blocked the clipboard");
    }
  }

  return (
    <section aria-labelledby="plan-title" className="space-y-6">
      <div className="rounded-3xl border border-line bg-panel p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${clean ? "border-ok/40 bg-ok/10 text-ok" : "border-warn/40 bg-warn/10 text-warn"}`}>
              <span aria-hidden>{clean ? "✓" : "!"}</span>
              {clean ? "Checked and ready" : allPass ? "Checked, with open risks" : "Checked, with warnings"}: {verdict}
            </p>
            <h2 id="plan-title" className="mt-3 font-display text-2xl font-bold [overflow-wrap:anywhere] sm:text-3xl">Your {input.eventType.toLowerCase()} plan</h2>
            <p className="mt-1 text-sm text-muted">
              {input.date} · {input.guests} guests · {money(input.budget, cur)}{input.location && ` · ${input.location}`} · {mode === "ai" ? "planned by AI agents" : "demo mode"}
            </p>
            <p className="mt-3 max-w-2xl text-sm text-muted">{steps.summary}</p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="rounded-full border border-line px-4 py-2 text-sm hover:border-accent">Copy as Markdown</button>
            <button type="button" onClick={() => window.print()} className="rounded-full border border-line px-4 py-2 text-sm hover:border-accent">Print</button>
            <button type="button" onClick={downloadPdf} className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-strong">Download PDF</button>
          </div>
        </div>
        <p role="status" className={`mt-2 text-xs ${/failed|Could not/.test(copied) ? "text-warn" : "text-ok"}`}>{copied}</p>

        <ul className="mt-4 grid gap-1.5 text-sm sm:grid-cols-2">
          {checks.map((c) => (
            <li key={c.id} className="flex gap-2">
              <span aria-hidden className={c.ok ? "text-ok" : "text-warn"}>{c.ok ? "✓" : "!"}</span>
              <span className="min-w-0">
                <span className="sr-only">{c.ok ? "Passed: " : "Warning: "}</span>
                {c.label} <span className="text-muted">({c.detail})</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-3xl border border-line bg-panel p-5 sm:p-8">
        <h3 className="font-display text-xl font-bold">What the Devil caught</h3>
        {issues.length === 0 ? (
          <p className="mt-2 text-sm text-muted">The Devil tried to break this plan and found nothing to send back.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {ordered.map((i) => (
              <li key={i.id} className={`rounded-2xl border p-4 ${i.status === "open" ? "border-warn/30" : "border-line"}`}>
                <p className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`rounded-full border px-2 py-px font-semibold ${SEV[i.severity]}`}>{i.severity[0].toUpperCase() + i.severity.slice(1)} risk</span>
                  <span className="text-muted">Round {i.round} · {i.source === "code" ? "code check" : "AI review"} · {i.target}</span>
                  <span className={`ml-auto font-semibold ${i.status === "fixed" ? "text-ok" : "text-warn"}`}>{i.status === "fixed" ? "✓ Fixed" : "Open: your call"}</span>
                </p>
                <p className="mt-2 text-sm [overflow-wrap:anywhere]"><span className="text-muted">{i.status === "fixed" ? "Before: " : "Problem: "}</span>{i.problem}</p>
                {i.change && i.status === "fixed" && <p className="mt-1 text-sm [overflow-wrap:anywhere]"><span className="text-muted">Fix: </span>{i.change}</p>}
                {i.after && <p className="mt-1 text-sm text-ok [overflow-wrap:anywhere]"><span className="text-muted">After: </span>{i.after}</p>}
                {i.status === "open" && i.id.endsWith("per_guest") && <p className="mt-1 text-sm text-warn">Only you can fix this one: raise the budget or invite fewer guests.</p>}
              </li>
            ))}
          </ul>
        )}
        {open.length > 0 && <p className="mt-3 text-xs text-muted">{open.length === 1 ? "One item needs" : `${open.length} items need`} your decision: either only you can change it (budget, guest count) or the agents ran out of revision rounds.</p>}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-line bg-panel p-5 sm:p-8">
          <h3 className="font-display text-xl font-bold">Schedule</h3>
          <ol className="mt-4">
            {plan.schedule.items.map((i, k) => {
              const off = i.start < input.startTime && k === 0;
              return (
                <li key={k} className="grid grid-cols-[5.5rem_1fr] gap-x-4 border-t border-line py-2.5 first:border-t-0 first:pt-0">
                  <p className="pt-0.5 text-xs font-semibold tabular-nums text-accent-text">
                    {i.start}
                    <span className="block font-normal text-muted">to {i.end}</span>
                  </p>
                  <div className="min-w-0">
                    <p className="font-medium [overflow-wrap:anywhere]">
                      {i.title}
                      {off && <span className="ml-2 rounded-full border border-line px-2 py-px text-[0.68rem] font-normal text-muted">Before guests arrive</span>}
                    </p>
                    <p className="text-sm text-muted [overflow-wrap:anywhere]">{i.owner}{i.note && ` · ${i.note}`}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="rounded-3xl border border-line bg-panel p-5 sm:p-8">
          <h3 className="font-display text-xl font-bold">Budget split</h3>
          <div className="mt-4 flex flex-col items-center gap-6">
            <div role="img" aria-label={`Spend ${money(total, cur)} of ${money(input.budget, cur)}, buffer ${money(buffer, cur)}`} className="relative grid size-40 shrink-0 place-items-center rounded-full" style={{ background: donut }}>
              <div className="grid size-24 place-items-center rounded-full bg-bg text-center">
                <span className="text-xs text-muted">Buffer<br /><span className="text-sm font-semibold text-ok">{money(buffer, cur)}</span></span>
              </div>
            </div>
            <table className="w-full text-sm">
              <caption className="sr-only">Budget by category</caption>
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th scope="col" className="pb-2 font-normal">Category</th>
                  <th scope="col" className="pb-2 text-right font-normal">Amount</th>
                  <th scope="col" className="pb-2 text-right font-normal">%</th>
                </tr>
              </thead>
              <tbody>
                {plan.budget.lines.map((l, i) => (
                  <tr key={i} className="border-t border-line align-top" title={l.note}>
                    <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                      <span aria-hidden className="mr-2 inline-block size-2.5 rounded-sm" style={{ background: shade(i, plan.budget.lines.length) }} />
                      {l.category}
                      {l.note && <span className="block pl-[1.125rem] text-xs text-muted [overflow-wrap:anywhere]">{l.note}</span>}
                    </th>
                    <td className="whitespace-nowrap py-1.5 pl-3 text-right tabular-nums">{money(l.amount, cur)}</td>
                    <td className="whitespace-nowrap py-1.5 pl-3 text-right tabular-nums text-muted">{Math.round((l.amount / input.budget) * 100)}%</td>
                  </tr>
                ))}
                <tr className="border-t border-line">
                  <th scope="row" className="py-1.5 text-left font-normal text-ok"><span aria-hidden className="mr-2 inline-block size-2.5 rounded-sm bg-ok" />Buffer</th>
                  <td className="whitespace-nowrap py-1.5 pl-3 text-right tabular-nums text-ok">{money(buffer, cur)}</td>
                  <td className="whitespace-nowrap py-1.5 pl-3 text-right tabular-nums text-ok">{Math.round((buffer / input.budget) * 100)}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-line bg-panel p-5 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-xl font-bold">Checklist</h3>
          <p className="text-sm text-muted" aria-live="polite">{ticked.size} of {plan.checklist.items.length} done</p>
        </div>
        <div aria-hidden className="mt-3 h-1.5 overflow-hidden rounded-full bg-panel-strong">
          <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${(ticked.size / plan.checklist.items.length) * 100}%` }} />
        </div>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          {WHEN_ORDER.map((w) => {
            const items = plan.checklist.items.map((it, idx) => ({ ...it, idx })).filter((i) => i.when === w);
            if (!items.length) return null;
            return (
              <fieldset key={w}>
                <legend className="text-sm font-semibold text-accent-text">{WHEN_LABEL[w]}</legend>
                <ul className="mt-2 space-y-1.5">
                  {items.map((i) => (
                    <li key={i.idx}>
                      <label className="flex cursor-pointer gap-3 text-sm">
                        <input
                          type="checkbox"
                          className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
                          checked={ticked.has(i.idx)}
                          onChange={() => setTicked((s) => {
                            const n = new Set(s);
                            if (n.has(i.idx)) n.delete(i.idx);
                            else n.add(i.idx);
                            return n;
                          })}
                        />
                        <span className={`min-w-0 [overflow-wrap:anywhere] ${ticked.has(i.idx) ? "text-muted line-through" : ""}`}>
                          {i.task} <span className="text-muted">· {i.owner}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            );
          })}
        </div>
      </div>
    </section>
  );
}

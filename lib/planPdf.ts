import { money } from "./checks.ts";
import { ACCENT, CONTENT, GOOD, MUTED, PdfDoc, WARN } from "./pdf.ts";
import type { Done } from "../app/Planner.tsx";

export const WHEN_LABEL = { weeks_before: "Weeks before", week_before: "The week before", day_before: "The day before", on_the_day: "On the day" } as const;
export const WHEN_ORDER = Object.keys(WHEN_LABEL) as (keyof typeof WHEN_LABEL)[];

// The downloadable plan: cover, the three deliverables as tables and lists, then the review trail.
export function planPdf({ input, plan, checks, issues, mode, steps }: Done) {
  const cur = input.currency;
  const total = plan.budget.lines.reduce((s, l) => s + l.amount, 0);
  const buffer = Math.max(input.budget - total, 0);
  const pct = (n: number) => `${Math.round((n / input.budget) * 100)}%`;
  const passed = checks.filter((c) => c.ok).length;
  const fixed = issues.filter((i) => i.status === "fixed").length;
  const open = issues.filter((i) => i.status === "open");
  const ok = passed === checks.length && open.length === 0;
  const title = `${input.eventType} plan`;

  const doc = new PdfDoc(title);
  doc.cover(
    title,
    `${input.date} · starts ${input.startTime} · ${input.durationHours} hours · ${input.guests} guests · budget ${money(input.budget, cur)}${input.location ? ` · ${input.location}` : ""}`,
    `${ok ? "Checked and ready" : "Checked, with items for you to decide"}: ${passed} of ${checks.length} code checks passed, ${fixed} issue${fixed === 1 ? "" : "s"} fixed by the agents${open.length ? `, ${open.length} left open` : ""}.`,
    ok,
  );
  doc.paragraph(steps.summary, { color: MUTED });

  doc.heading("Schedule");
  doc.table(
    [{ width: 92 }, { width: CONTENT - 92 - 120 }, { width: 120 }],
    ["Time", "Activity", "Owner"],
    plan.schedule.items.map((i) => [{ text: `${i.start} – ${i.end}`, bold: true }, { text: i.title, bold: true, sub: i.note }, { text: i.owner, color: MUTED }]),
  );

  doc.heading("Budget split");
  doc.table(
    [{ width: CONTENT - 110 - 60 }, { width: 110, align: "right" }, { width: 60, align: "right" }],
    ["Category", `Amount (${cur})`, "Share"],
    plan.budget.lines.map((l) => [{ text: l.category, bold: true, sub: l.note }, { text: money(l.amount, cur) }, { text: pct(l.amount), color: MUTED }]),
    [
      [{ text: "Planned spend", bold: true }, { text: money(total, cur), bold: true }, { text: pct(total), bold: true }],
      [{ text: "Buffer kept back", bold: true, color: GOOD }, { text: money(buffer, cur), bold: true, color: GOOD }, { text: pct(buffer), bold: true, color: GOOD }],
    ],
  );

  doc.heading("Checklist");
  for (const w of WHEN_ORDER) {
    const items = plan.checklist.items.filter((i) => i.when === w);
    if (!items.length) continue;
    doc.subheading(WHEN_LABEL[w]);
    for (const i of items) doc.checkbox(i.task, `Owner: ${i.owner}`);
  }

  doc.heading("Code checks");
  doc.table(
    [{ width: CONTENT - 70 }, { width: 70, align: "right" }],
    ["Check", "Result"],
    checks.map((c) => [{ text: c.label, sub: c.detail }, { text: c.ok ? "Pass" : "Warning", bold: true, color: c.ok ? GOOD : WARN }]),
  );

  doc.heading("What the Devil's Advocate caught", 90);
  if (!issues.length) doc.paragraph("The reviewer tried to break this plan and found nothing to send back.", { color: MUTED });
  for (const i of [...issues].sort((a, b) => (a.status === b.status ? 0 : a.status === "open" ? -1 : 1))) {
    const tag = `${i.status === "fixed" ? "Fixed" : "Open: your call"}  ·  ${i.severity} risk  ·  ${i.target}  ·  round ${i.round}`;
    const lines: [string, string][] = [[i.status === "fixed" ? "Before" : "Problem", i.problem]];
    if (i.status === "fixed" && i.change) lines.push(["Fix", i.change]);
    if (i.status === "fixed" && i.after) lines.push(["After", i.after]);
    if (i.status === "open" && i.id.endsWith("per_guest")) lines.push(["Note", "Only you can fix this one: raise the budget or invite fewer guests."]);
    doc.card(tag, i.status === "fixed" ? GOOD : i.severity === "high" ? WARN : ACCENT, lines);
  }

  return doc.toBytes(`${title} · made by Trident (${mode === "ai" ? "three AI agents" : "demo mode"})`);
}

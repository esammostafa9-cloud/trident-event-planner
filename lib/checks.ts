// Devil's Advocate code checks: deterministic, so "checked" is provably true.
import type { Plan, PlanInput, StepId } from "./schema.ts";

export type CheckResult = {
  id: string;
  label: string;
  target: StepId;
  severity: "high" | "medium";
  ok: boolean;
  detail: string;
};

// Rough floor for a bare-bones event per guest (food + space), by currency.
const PER_GUEST_FLOOR: Record<string, number> = { MYR: 15, USD: 5, SGD: 6, EUR: 5, GBP: 4, INR: 150 };
const SETUP_BEFORE_MIN = 120; // setup may start up to 2h before the event
const PACKDOWN_AFTER_MIN = 60; // and pack-down may run 1h after

export const money = (n: number, cur: string) =>
  `${cur} ${Math.round(n).toLocaleString("en-US")}`;

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// Minutes relative to the event start; times before the start (up to 3h) are setup, later ones wrap past midnight.
export const relMin = (t: string, start: string) => ((toMin(t) - toMin(start) + 1440 + 180) % 1440) - 180;

export function daysUntil(date: string, now = new Date()) {
  return Math.round((Date.parse(date + "T00:00:00Z") - Date.parse(now.toISOString().slice(0, 10) + "T00:00:00Z")) / 864e5);
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
const NO_PREP = /break|free time|depart|buffer|rest/i;

export function runChecks(input: PlanInput, plan: Plan, now = new Date()): CheckResult[] {
  const { budget, currency, guests, startTime, durationHours } = input;
  const cur = currency;
  const total = plan.budget.lines.reduce((s, l) => s + l.amount, 0);
  const left = budget - total;

  const items = plan.schedule.items
    .map((i) => ({ ...i, s: relMin(i.start, startTime), e: relMin(i.end, startTime) }))
    .sort((a, b) => a.s - b.s);
  const badOrder = items.find((i) => i.e <= i.s);
  const clash = items.find((i, k) => k > 0 && i.s < items[k - 1].e);
  const outside = items.find((i) => i.s < -SETUP_BEFORE_MIN || i.e > durationHours * 60 + PACKDOWN_AFTER_MIN);

  const prepFor = plan.checklist.items.map((c) => norm(c.forItem)).filter(Boolean);
  const missingPrep = items
    .filter((i) => !NO_PREP.test(i.title))
    .filter((i) => !prepFor.some((p) => p === norm(i.title) || p.includes(norm(i.title)) || norm(i.title).includes(p)))
    .map((i) => i.title);

  const days = daysUntil(input.date, now);
  const earlyTasks = plan.checklist.items.filter((c) => c.when === "weeks_before").length;
  const perGuest = budget / guests;
  const floor = PER_GUEST_FLOOR[cur] ?? 5;

  return [
    {
      id: "budget_total",
      label: "Budget lines add up to no more than the budget",
      target: "budget",
      severity: "high",
      ok: total <= budget + 0.5,
      detail: `Planned spend ${money(total, cur)} of ${money(budget, cur)}`,
    },
    {
      id: "budget_buffer",
      label: "At least 5% kept back as a buffer for surprises",
      target: "budget",
      severity: "medium",
      ok: left >= budget * 0.05 - 0.5,
      detail: `Buffer ${money(Math.max(left, 0), cur)} (${Math.round((Math.max(left, 0) / budget) * 100)}%)`,
    },
    {
      id: "per_guest",
      label: "Budget per guest is realistic",
      target: "budget",
      severity: "medium",
      ok: perGuest >= floor,
      detail: `${money(perGuest, cur)} per guest (a bare-bones event needs about ${money(floor, cur)})`,
    },
    {
      id: "schedule_order",
      label: "Every schedule slot ends after it starts and none overlap",
      target: "schedule",
      severity: "high",
      ok: !badOrder && !clash,
      detail: badOrder
        ? `"${badOrder.title}" ends before it starts (${badOrder.start}–${badOrder.end})`
        : clash
          ? `"${clash.title}" starts at ${clash.start}, before the previous slot ends`
          : `${items.length} slots, no overlaps`,
    },
    {
      id: "schedule_window",
      label: "Schedule fits the event window (plus setup and pack-down)",
      target: "schedule",
      severity: "high",
      ok: !outside,
      detail: outside
        ? `"${outside.title}" (${outside.start}–${outside.end}) falls outside ${startTime} + ${durationHours}h`
        : `All slots inside ${startTime} + ${durationHours}h`,
    },
    {
      id: "prep_coverage",
      label: "Every schedule item has a prep task in the checklist",
      target: "checklist",
      severity: "medium",
      ok: missingPrep.length === 0,
      detail: missingPrep.length ? `No prep task for: ${missingPrep.join(", ")}` : "Every slot has prep",
    },
    {
      id: "checklist_timeline",
      label: "Checklist timing is possible before the event date",
      target: "checklist",
      severity: "medium",
      ok: !(days < 14 && earlyTasks > 0),
      detail:
        days < 14 && earlyTasks > 0
          ? `Only ${days} day(s) left, but ${earlyTasks} task(s) are planned "weeks before"`
          : `${days} day(s) until the event`,
    },
  ];
}

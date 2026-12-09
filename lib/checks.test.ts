// Self-check for the Devil's code checks: node --test lib/checks.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { relMin, runChecks } from "./checks.ts";

const input = { eventType: "Birthday", date: "2099-01-01", budget: 1000, currency: "MYR" as const, guests: 20, startTime: "18:00", durationHours: 4, location: "", notes: "" };
const good = {
  schedule: { changes: [], items: [
    { start: "17:00", end: "18:00", title: "Setup", owner: "A", note: "" },
    { start: "18:00", end: "20:00", title: "Dinner", owner: "A", note: "" },
    { start: "20:00", end: "22:30", title: "Party", owner: "A", note: "" },
  ] },
  budget: { changes: [], lines: [{ category: "Food", amount: 600, note: "" }, { category: "Venue", amount: 300, note: "" }] },
  checklist: { changes: [], items: ["Setup", "Dinner", "Party"].map((t) => ({ task: "Prep " + t, when: "week_before" as const, owner: "A", forItem: t })) },
};
const failed = (p: typeof good) => runChecks(input, p, new Date("2098-12-01")).filter((c) => !c.ok).map((c) => c.id);

test("a sound plan passes every check", () => assert.deepEqual(failed(good), []));
test("overspend, no buffer, overlap and missing prep are caught", () => {
  const bad = structuredClone(good);
  bad.budget.lines[0].amount = 800;
  bad.schedule.items[2].start = "19:30";
  bad.checklist.items.pop();
  assert.deepEqual(failed(bad).sort(), ["budget_buffer", "budget_total", "prep_coverage", "schedule_order"]);
});
test("times past midnight count as later, not earlier", () => assert.equal(relMin("00:30", "22:00"), 150));
test("setup before the start is negative", () => assert.equal(relMin("21:00", "22:00"), -60));

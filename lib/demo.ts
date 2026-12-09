// Demo mode: a deterministic stand-in for the AI, used when no key is set or the AI fails.
// Its first drafts contain real mistakes on purpose, so the Devil's code checks visibly catch and fix them.
import { daysUntil } from "./checks.ts";
import type { Brain } from "./pipeline.ts";
import type { Budget, Checklist, Issue, PlanInput, Schedule, Steps } from "./schema.ts";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const r5 = (n: number) => Math.round(n / 5) * 5;
const hhmm = (start: string, rel: number) => {
  const m = (((Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5)) + rel) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

function names(eventType: string) {
  const t = eventType.toLowerCase();
  if (/fest|festival|concert|carnival/.test(t)) return ["Main stage performances", "Competitions & stalls"];
  if (/workshop|seminar|class|training|bootcamp/.test(t)) return ["Hands-on session 1", "Hands-on session 2 & Q&A"];
  if (/wedding|engagement/.test(t)) return ["Ceremony", "Reception & speeches"];
  if (/birthday|party/.test(t)) return ["Games & activities", "Cake cutting & photos"];
  return ["Main programme", "Activities & networking"];
}

function schedule(input: PlanInput, fixed: boolean): Schedule {
  const D = input.durationHours * 60;
  const [main, second] = names(input.eventType);
  const at = (f: number) => r5(D * f);
  const slots: [string, number, number, string, string][] = [
    ["Setup & decoration", -60, 0, "Event lead", "Venue access confirmed the day before"],
    ["Guest arrival & registration", 0, at(0.08), "Host", `Name list for ${input.guests} guests at the door`],
    ["Welcome & opening", at(0.08), at(0.13), "MC", "Keep it under 5 minutes"],
    [main, at(0.13), at(0.45), "Programme lead", "Start on time; latecomers join quietly"],
    ["Food & refreshments", fixed ? at(0.45) : at(0.45) - 15, at(0.65), "Catering lead", "Two serving lines if over 80 guests"],
    ["Buffer time", at(0.65), at(0.7), "Event lead", "Absorbs any overrun"],
    [second, at(0.7), at(0.92), "Programme lead", ""],
    ["Closing & thank-yous", at(0.92), D, "MC", "Group photo before guests leave"],
    ["Pack-down", D, D + 40, "Clean-up crew", "Leave the venue as found"],
  ];
  return {
    items: slots.map(([title, s, e, owner, note]) => ({ title, start: hhmm(input.startTime, s), end: hhmm(input.startTime, Math.max(e, s + 5)), owner, note })),
    changes: [],
  };
}

function budget(input: PlanInput, fixed: boolean): Budget {
  const B = input.budget;
  const per = (n: number) => `${input.currency} ${Math.round(n / input.guests).toLocaleString("en-US")} per guest`;
  const w: [string, number, string][] = [
    ["Venue", 0.22, "Hall or space for the full event window"],
    ["Food & drinks", fixed ? 0.38 : 0.48, ""],
    ["Decorations", 0.08, "Reusable or DIY where possible"],
    ["Programme & entertainment", 0.12, "Performers, prizes or materials"],
    ["Supplies & printing", 0.06, "Name tags, signage, tableware"],
    ["Logistics & transport", 0.04, "Deliveries and equipment hire"],
  ];
  if (!fixed) w.push(["Photography", 0.06, "Hired photographer"]);
  return {
    lines: w.map(([category, f, note]) => ({ category, amount: Math.round(B * f), note: category === "Food & drinks" ? per(B * f) : note })),
    changes: [],
  };
}

function checklist(input: PlanInput, sch: Schedule, fixed: boolean): Checklist {
  const early = fixed && daysUntil(input.date) < 14 ? "week_before" : "weeks_before";
  const [main, second] = [sch.items[3].title, sch.items[6].title];
  const items: Checklist["items"] = [
    { task: `Book the venue for ${input.guests} guests and confirm access times`, when: early, owner: "Event lead", forItem: "Setup & decoration" },
    { task: "Send invitations and collect RSVPs with dietary needs (halal, vegetarian, allergies)", when: early, owner: "Host", forItem: "Guest arrival & registration" },
    { task: `Book catering for ${input.guests} guests plus 5% extra`, when: early, owner: "Catering lead", forItem: "Food & refreshments" },
    { task: `Confirm the line-up and materials for ${main}`, when: "week_before", owner: "Programme lead", forItem: main },
    { task: `Prepare everything needed for ${second}`, when: "week_before", owner: "Programme lead", forItem: second },
    { task: "Write the welcome script and run order for the MC", when: "week_before", owner: "MC", forItem: "Welcome & opening" },
    { task: "Buy decorations, tableware and name tags", when: "week_before", owner: "Event lead", forItem: "" },
    { task: "Reconfirm every vendor's arrival time by phone", when: "day_before", owner: "Event lead", forItem: "" },
    { task: "Test the sound system, mic and any slides", when: "day_before", owner: "Programme lead", forItem: "" },
    { task: "Set up tables, signage and decorations", when: "on_the_day", owner: "Event lead", forItem: "Setup & decoration" },
    { task: "Bring rubbish bags and assign a clean-up crew", when: "on_the_day", owner: "Clean-up crew", forItem: "Pack-down" },
  ];
  if (fixed) {
    items.push({ task: "Prepare thank-you words and any farewell gifts", when: "day_before", owner: "MC", forItem: "Closing & thank-yous" });
    items.push({ task: "Pack a first-aid kit and print an emergency contact list", when: "day_before", owner: "Event lead", forItem: "" });
  }
  return { items, changes: [] };
}

const CHANGE: Record<string, string> = {
  budget_total: "Cut Food & drinks from 48% to 38% and dropped the hired photographer, so spend is within budget",
  budget_buffer: "Kept 10% of the budget back as a buffer",
  schedule_order: "Moved Food & refreshments to start when the main programme ends",
  schedule_window: "Pulled every slot inside the event window",
  prep_coverage: "Added a prep task for Closing & thank-yous",
  checklist_timeline: "Moved early tasks to 'week before' to fit the days left",
};
const changesFor = (issues: Issue[]) =>
  issues.map((i) => CHANGE[i.id.replace(/^r\d+-/, "")] ?? (i.fix ? `Done: ${i.fix}` : "Revised"));

export const demoBrain: Brain = {
  async steps(input): Promise<Steps> {
    await wait(700);
    const perGuest = Math.round(input.budget / input.guests);
    return {
      summary: `A ${input.eventType.toLowerCase()} for ${input.guests} guests on ${input.currency} ${input.budget.toLocaleString("en-US")} (about ${input.currency} ${perGuest} per guest). Money and timing are the main constraints.`,
      steps: [
        { id: "schedule", title: "Build the event-day run-of-show", instructions: "Cover setup, arrival, the core programme, food, a buffer, closing and pack-down.", acceptance: ["No overlapping slots", "Fits the event window", "Includes a buffer"] },
        { id: "budget", title: "Split the budget by category", instructions: "Food and venue first; keep a buffer.", acceptance: ["Total spend <= budget", "At least 5% buffer"] },
        { id: "checklist", title: "Write the preparation checklist", instructions: "Every slot gets a prep task, timed to the days left.", acceptance: ["Every slot has a prep task", "Timing fits the date"] },
      ],
      assumptions: ["Single-day event", "Indoor venue unless stated", "Guests need one meal or refreshments"],
    };
  },
  async schedule(input, _step, prev, issues) {
    await wait(900);
    return { ...schedule(input, Boolean(prev)), changes: issues ? changesFor(issues) : [] };
  },
  async budget(input, _step, prev, issues) {
    await wait(800);
    return { ...budget(input, Boolean(prev)), changes: issues ? changesFor(issues) : [] };
  },
  async checklist(input, _step, sch, prev, issues) {
    await wait(900);
    return { ...checklist(input, sch, Boolean(prev)), changes: issues ? changesFor(issues) : [] };
  },
  async critique(input, _plan, _failed, round, _earlier) {
    await wait(900);
    if (round > 1) return { verdict: "approve", issues: [] };
    return {
      verdict: "revise",
      issues: [
        {
          severity: "medium",
          target: "checklist",
          problem: `Nobody owns emergencies: ${input.guests} guests and no first-aid kit or emergency contact list on the day.`,
          fix: "Add a first-aid kit and emergency contact list task, owned by the Event lead.",
        },
      ],
    };
  },
};

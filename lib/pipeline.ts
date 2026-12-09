// The Trident: Mastermind breaks the job down, Workhorse builds, Devil's Advocate checks and sends work back.
import { MASTERMIND, WORKHORSE_BUDGET, WORKHORSE_CHECKLIST, WORKHORSE_SCHEDULE, DEVIL } from "./agents/prompts.ts";
import { daysUntil, runChecks, type CheckResult } from "./checks.ts";
import { demoBrain } from "./demo.ts";
import { askJson, CHECKLIST_MODEL, hasKey, WORKER_MODEL } from "./llm.ts";
import {
  BudgetSchema, ChecklistSchema, CritiqueSchema, ScheduleSchema, StepsSchema,
  type Budget, type Checklist, type Critique, type FinalIssue, type Issue, type Plan,
  type PlanEvent, type PlanInput, type Schedule, type StepId, type Steps,
} from "./schema.ts";

type Step = Steps["steps"][number];
type Revise<T> = [prev?: T, issues?: Issue[]];

export type Brain = {
  steps(input: PlanInput): Promise<Steps>;
  schedule(input: PlanInput, step: Step, ...r: Revise<Schedule>): Promise<Schedule>;
  budget(input: PlanInput, step: Step, ...r: Revise<Budget>): Promise<Budget>;
  checklist(input: PlanInput, step: Step, schedule: Schedule, ...r: Revise<Checklist>): Promise<Checklist>;
  critique(input: PlanInput, plan: Plan, failed: CheckResult[], round: number, earlier: Issue[]): Promise<Critique>;
};

const MAX_ROUNDS = 3; // 3 checks = at most 2 revision rounds
// The serverless function stops at 120 s; past this point no new revision round starts, so a run always finishes.
const REVISION_DEADLINE_MS = 70_000;
const RESTATE: Record<string, RegExp> = {
  budget_total: /exceed|over (the )?budget|overspend/i,
  budget_buffer: /buffer|contingency/i,
  schedule_order: /overlap|clash/i,
  prep_coverage: /prep(aration)? task|no task for/i,
  checklist_timeline: /weeks[ _]before/i,
};

const event = (input: PlanInput) => ({
  ...input,
  daysUntilEvent: daysUntil(input.date),
  budgetPerGuest: Math.round(input.budget / input.guests),
});
const revision = (prev: unknown, issues?: Issue[]) =>
  prev ? { previousDraft: prev, issuesToFix: (issues ?? []).map((i) => ({ problem: i.problem, fix: i.fix })) } : {};

const aiBrain: Brain = {
  steps: (input) => askJson(MASTERMIND, { event: event(input) }, StepsSchema),
  schedule: (input, step, prev, issues) =>
    askJson(WORKHORSE_SCHEDULE, { event: event(input), assignment: step, ...revision(prev, issues) }, ScheduleSchema, WORKER_MODEL),
  // The buffer is whatever is left unallocated, so a "contingency" line would just hide it.
  budget: (input, step, prev, issues) =>
    askJson(WORKHORSE_BUDGET, { event: event(input), assignment: step, ...revision(prev, issues) }, BudgetSchema, WORKER_MODEL).then((b) => ({
      ...b,
      lines: b.lines.filter((l) => !/contingency|buffer|reserve|miscellaneous/i.test(l.category)),
    })),
  checklist: (input, step, schedule, prev, issues) =>
    askJson(
      WORKHORSE_CHECKLIST,
      { event: event(input), assignment: step, schedule: schedule.items, scheduleTitles: schedule.items.map((i) => i.title), ...revision(prev, issues) },
      ChecklistSchema,
      CHECKLIST_MODEL,
    ),
  critique: (input, plan, failed, round, earlier) =>
    askJson(
      DEVIL,
      {
        event: event(input),
        round,
        plan: { schedule: plan.schedule.items, budget: plan.budget.lines, checklist: plan.checklist.items },
        failedCodeChecks: failed.map((c) => `${c.label}: ${c.detail}`),
        issuesAlreadyRaised: earlier.filter((i) => i.source === "review").map((i) => i.problem),
      },
      CritiqueSchema,
    ),
};

type Emit = (e: PlanEvent) => void;

export async function plan(input: PlanInput, emit: Emit) {
  if (hasKey()) {
    try {
      return await run(input, emit, aiBrain, "ai");
    } catch (e) {
      if (e instanceof Error && e.message === "client disconnected") throw e;
      console.error("[plan] AI run failed, using demo mode:", e instanceof Error ? e.message : e);
      emit({
        agent: "system",
        type: "message",
        payload: {
          reset: true,
          text: "The AI service is busy or did not answer, so a built-in planner took over. You still get a checked plan.",
        },
      });
    }
  } else {
    emit({ agent: "system", type: "message", payload: { text: "Demo mode: no AI key is configured, so a built-in planner plays the three agents. The code checks are real." } });
  }
  return run(input, emit, demoBrain, "demo");
}

async function run(input: PlanInput, emit: Emit, brain: Brain, mode: "ai" | "demo") {
  const say = (agent: PlanEvent["agent"], type: PlanEvent["type"], payload: PlanEvent["payload"]) =>
    emit({ agent, type, payload });

  const started = Date.now();
  say("mastermind", "thinking", { text: "Breaking the event into steps" });
  const steps = await brain.steps(input);
  const stepOf = (id: StepId) => steps.steps.find((s) => s.id === id)!;
  say("mastermind", "result", { kind: "steps", data: steps });
  say("mastermind", "message", { text: steps.summary });
  for (const s of steps.steps) say("mastermind", "message", { text: `Assigned to Workhorse: ${s.title}`, acceptance: s.acceptance });

  say("workhorse", "thinking", { text: "Drafting the schedule and the budget split" });
  let [schedule, budget] = await Promise.all([brain.schedule(input, stepOf("schedule")), brain.budget(input, stepOf("budget"))]);
  say("workhorse", "result", { kind: "schedule", data: schedule });
  say("workhorse", "result", { kind: "budget", data: budget });
  say("workhorse", "thinking", { text: "Writing the checklist from the schedule" });
  let checklist = await brain.checklist(input, stepOf("checklist"), schedule);
  say("workhorse", "result", { kind: "checklist", data: checklist });
  say("workhorse", "message", { text: `First draft done: ${schedule.items.length} slots, ${budget.lines.length} budget lines, ${checklist.items.length} tasks.` });

  const issues: Issue[] = [];
  const fixes = new Map<string, string>();
  let rounds = 0;
  let carried: Issue[] = []; // issues whose fix call failed last round

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    rounds = round;
    const current: Plan = { schedule, budget, checklist };
    const checks = runChecks(input, current);
    const failed = checks.filter((c) => !c.ok);
    say("devil", "thinking", { text: `Round ${round}: ${checks.length} code checks, ${failed.length} failed. Now reviewing for practical risks` });
    const critique = await brain.critique(input, current, failed, round, issues).catch((): Critique => {
      say("system", "message", { text: "The AI risk review is unavailable this round (the AI service is busy). The code checks still ran." });
      return { verdict: "approve", issues: [] };
    });

    // A check still failing from an earlier round is the same issue, not a new one.
    const codeIssues = failed.map(
      (c): Issue =>
        issues.find((i) => i.source === "code" && i.id.endsWith(c.id)) ?? { id: `r${round}-${c.id}`, round, source: "code", severity: c.severity, target: c.target, problem: `${c.label}: no. ${c.detail}` },
    );
    // The model sometimes restates a failed code check; keep the code version only.
    const restates = (p: string) => failed.some((c) => RESTATE[c.id]?.test(p));
    // After round 1 the Devil verifies fixes; only a new high-severity risk is worth another loop.
    const fresh = critique.issues.filter((i) => !restates(i.problem) && (round === 1 || i.severity === "high"));
    const found = [...codeIssues, ...carried, ...fresh.map((i, k): Issue => ({ id: `r${round}-review-${k}`, round, source: "review", ...i }))];
    for (const i of found) say("devil", "issue", i);
    issues.push(...found.filter((i) => !issues.includes(i)));

    // per_guest can only be fixed by the user (more money or fewer guests), so it never blocks.
    const blocking = found.filter((i) => i.severity !== "low" && !i.id.endsWith("per_guest"));
    if (!blocking.length) {
      say("devil", "message", { text: round === 1 ? "I tried to break it and could not. Plan approved." : "Every blocking problem is fixed. Plan approved.", verdict: "approve" });
      break;
    }
    if (round === MAX_ROUNDS || Date.now() - started > REVISION_DEADLINE_MS) {
      const why = round === MAX_ROUNDS ? "Revision limit reached" : "Out of time for another revision round";
      say("devil", "message", { text: `${why}: ${blocking.length} issue(s) remain and are flagged for you below.`, verdict: "flagged" });
      break;
    }

    const targets = [...new Set(blocking.map((i) => i.target))];
    const forT = (t: StepId) => blocking.filter((i) => i.target === t);
    say("devil", "message", { text: `Sent back to Workhorse: ${blocking.length} issue(s) in the ${targets.join(", ")}.`, sentBack: true, targets });

    say("workhorse", "thinking", { text: `Fixing the ${targets.join(", ")}` });
    // If one fix call fails, keep that part's previous draft; its issues simply stay open.
    const stuck = new Set<StepId>();
    carried = [];
    const keep = <T,>(t: StepId, p: Promise<T>, prev: T) => p.catch(() => (stuck.add(t), prev));
    [schedule, budget] = await Promise.all([
      targets.includes("schedule") ? keep("schedule", brain.schedule(input, stepOf("schedule"), schedule, forT("schedule")), schedule) : schedule,
      targets.includes("budget") ? keep("budget", brain.budget(input, stepOf("budget"), budget, forT("budget")), budget) : budget,
    ]);
    // A changed schedule means the checklist must be re-synced, even with no issues of its own.
    if (targets.includes("checklist") || (targets.includes("schedule") && !stuck.has("schedule")))
      checklist = await keep("checklist", brain.checklist(input, stepOf("checklist"), schedule, checklist, forT("checklist")), checklist);

    const revised: Record<StepId, { changes: string[] }> = { schedule, budget, checklist };
    for (const t of targets) {
      if (stuck.has(t)) {
        carried.push(...forT(t).filter((i) => i.source === "review"));
        say("workhorse", "message", { text: `Could not revise the ${t} this round (the AI service is busy); the Devil will send it back again.` });
        continue;
      }
      say("workhorse", "result", { kind: t, data: revised[t] });
      forT(t).forEach((i, k) => {
        const c = revised[t].changes;
        const change = c[k] ?? (i.fix ? `Applied: ${i.fix}` : `Revised the ${t}`);
        fixes.set(i.id, change);
        say("workhorse", "fix", { issueId: i.id, change });
      });
    }
  }

  // Last safety net: a slot added in the final revision may have no prep task yet. Adding one is
  // mechanical, so code does it and says so, instead of leaving the plan one task short.
  const unprepped = runChecks(input, { schedule, budget, checklist }).find((c) => c.id === "prep_coverage" && !c.ok);
  if (unprepped) {
    const covered = (t: string) => runChecks(input, { schedule: { ...schedule, items: [schedule.items.find((i) => i.title === t)!] }, budget, checklist }).find((c) => c.id === "prep_coverage")!.ok;
    const missing = schedule.items.filter((i) => !covered(i.title));
    checklist = {
      ...checklist,
      items: [...checklist.items, ...missing.map((i) => ({ task: `Confirm who, what and when for ${i.title}`, when: "day_before" as const, owner: i.owner, forItem: i.title }))],
    };
    const open = issues.find((i) => i.id.endsWith("prep_coverage"));
    const change = `Added a prep task for: ${missing.map((i) => i.title).join(", ")}`;
    if (open) fixes.set(open.id, change);
    say("workhorse", "fix", { issueId: open?.id ?? "final-prep", change });
  }

  const finalChecks = runChecks(input, { schedule, budget, checklist });
  const final: FinalIssue[] = issues.map((i) => {
    const check = i.source === "code" ? finalChecks.find((c) => i.id.endsWith(c.id)) : undefined;
    const fixed = check ? check.ok : fixes.has(i.id);
    return { ...i, status: fixed ? "fixed" : "open", change: fixes.get(i.id), after: check?.ok ? check.detail : undefined };
  });

  say("system", "done", { mode, input, steps, plan: { schedule, budget, checklist }, checks: finalChecks, issues: final, rounds });
}

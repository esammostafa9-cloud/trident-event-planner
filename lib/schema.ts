import { z } from "zod";

export const CURRENCIES = ["MYR", "USD", "INR", "SGD", "EUR", "GBP"] as const;
export const STEP_IDS = ["schedule", "budget", "checklist"] as const;
export const WHEN = ["weeks_before", "week_before", "day_before", "on_the_day"] as const;
export type StepId = (typeof STEP_IDS)[number];

const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "use HH:MM, 24-hour");
const today = () => new Date(Date.now() - 864e5).toISOString().slice(0, 10); // 1-day grace for time zones

export const InputSchema = z.object({
  eventType: z.string().trim().min(2, "Tell us the event type").max(60),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
    .refine((d) => d >= today(), "The date is in the past"),
  budget: z.number().positive("Budget must be above 0").max(10_000_000),
  currency: z.enum(CURRENCIES),
  guests: z.number().int().min(1, "At least 1 guest").max(5000),
  startTime: Time.default("10:00"),
  durationHours: z.number().min(1).max(16).default(4),
  location: z.string().trim().max(80).default(""),
  notes: z.string().trim().max(400).default(""),
});
export type PlanInput = z.infer<typeof InputSchema>;

// Model output is trimmed, not rejected, when it is merely too long: a long sentence is not a wrong plan.
const text = (n: number) => z.string().transform((v) => v.slice(0, n));
const upTo = <T extends z.ZodType>(item: T, min: number, max: number) =>
  z.array(item).min(min).transform((a) => a.slice(0, max));

const changes = upTo(text(240), 0, 8).default([]);

export const StepsSchema = z.object({
  summary: text(500),
  steps: z
    .array(
      z.object({
        id: z.enum(STEP_IDS),
        title: text(100),
        instructions: text(700),
        acceptance: upTo(text(200), 1, 5),
      }),
    )
    .length(3)
    .refine((s) => new Set(s.map((x) => x.id)).size === 3, "one step each for schedule, budget and checklist"),
  assumptions: upTo(text(200), 0, 5).default([]),
});

export const ScheduleSchema = z.object({
  items: upTo(
      z.object({
        start: Time,
        end: Time,
        title: text(80),
        owner: text(40),
        note: text(200).default(""),
      }),
    3,
    20,
  ),
  changes,
});

export const BudgetSchema = z.object({
  lines: upTo(
      z.object({
        category: text(40),
        amount: z.coerce.number().nonnegative(),
        note: text(200).default(""),
      }),
    3,
    12,
  ),
  changes,
});

export const ChecklistSchema = z.object({
  items: upTo(
      z.object({
        task: text(160),
        when: z.enum(WHEN),
        owner: text(40),
        forItem: text(80).default(""),
      }),
    5,
    40,
  ),
  changes,
});

export const CritiqueSchema = z.object({
  verdict: z.enum(["approve", "revise"]),
  issues: upTo(
    z.object({
      severity: z.enum(["high", "medium", "low"]),
      target: z.enum(STEP_IDS),
      problem: text(260),
      fix: text(260),
    }),
    0,
    5,
  ),
});

export type Steps = z.infer<typeof StepsSchema>;
export type Schedule = z.infer<typeof ScheduleSchema>;
export type Budget = z.infer<typeof BudgetSchema>;
export type Checklist = z.infer<typeof ChecklistSchema>;
export type Critique = z.infer<typeof CritiqueSchema>;
export type Plan = { schedule: Schedule; budget: Budget; checklist: Checklist };

export type Issue = {
  id: string;
  round: number;
  source: "code" | "review";
  severity: "high" | "medium" | "low";
  target: StepId;
  problem: string;
  fix?: string;
};
export type FinalIssue = Issue & { status: "fixed" | "open"; change?: string; after?: string };

export type Agent = "mastermind" | "workhorse" | "devil" | "system";
export type PlanEvent = {
  agent: Agent;
  type: "thinking" | "message" | "result" | "issue" | "fix" | "done" | "error";
  payload: Record<string, unknown>;
};

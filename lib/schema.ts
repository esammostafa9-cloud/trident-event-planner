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

const changes = z.array(z.string().max(240)).max(8).default([]);

export const StepsSchema = z.object({
  summary: z.string().max(500),
  steps: z
    .array(
      z.object({
        id: z.enum(STEP_IDS),
        title: z.string().max(100),
        instructions: z.string().max(700),
        acceptance: z.array(z.string().max(200)).min(1).max(5),
      }),
    )
    .length(3)
    .refine((s) => new Set(s.map((x) => x.id)).size === 3, "one step each for schedule, budget and checklist"),
  assumptions: z.array(z.string().max(200)).max(5).default([]),
});

export const ScheduleSchema = z.object({
  items: z
    .array(
      z.object({
        start: Time,
        end: Time,
        title: z.string().min(2).max(80),
        owner: z.string().max(40),
        note: z.string().max(200).default(""),
      }),
    )
    .min(3)
    .max(20),
  changes,
});

export const BudgetSchema = z.object({
  lines: z
    .array(
      z.object({
        category: z.string().min(2).max(40),
        amount: z.coerce.number().nonnegative(),
        note: z.string().max(200).default(""),
      }),
    )
    .min(3)
    .max(12),
  changes,
});

export const ChecklistSchema = z.object({
  items: z
    .array(
      z.object({
        task: z.string().min(3).max(160),
        when: z.enum(WHEN),
        owner: z.string().max(40),
        forItem: z.string().max(80).default(""),
      }),
    )
    .min(5)
    .max(40),
  changes,
});

export const CritiqueSchema = z.object({
  verdict: z.enum(["approve", "revise"]),
  issues: z
    .array(
      z.object({
        severity: z.enum(["high", "medium", "low"]),
        target: z.enum(STEP_IDS),
        problem: z.string().max(260),
        fix: z.string().max(260),
      }),
    )
    .max(5),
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

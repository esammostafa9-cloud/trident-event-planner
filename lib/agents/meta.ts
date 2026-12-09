import type { Agent } from "../schema.ts";

export const AGENTS: Record<Exclude<Agent, "system">, { name: string; role: string; mark: string; tone: string }> = {
  mastermind: { name: "Mastermind", role: "Breaks the job into steps and assigns them", mark: "M", tone: "bg-accent text-white" },
  workhorse: { name: "Workhorse", role: "Builds the schedule, budget and checklist", mark: "W", tone: "bg-text text-bg" },
  devil: { name: "Devil's Advocate", role: "Hunts for mistakes and sends work back", mark: "D", tone: "bg-bad text-bg" },
};

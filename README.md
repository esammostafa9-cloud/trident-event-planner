<div align="center">

# Trident

**Plan your event with three AI agents that check each other's work.**

[**Live demo**](https://promptwars-2026-seven.vercel.app) · [Prompts](PROMPTS.md) · [Security](SECURITY.md) · [How it works](#how-it-works)

![Next.js 16](https://img.shields.io/badge/Next.js-16-black) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6) ![Groq](https://img.shields.io/badge/AI-Groq-7c3aed) ![Tests](https://img.shields.io/badge/tests-node%3Atest-34d399) ![PromptWars](https://img.shields.io/badge/PromptWars-x%20Syntax%20Squad-6d28d9)

<a href="https://promptwars-2026-seven.vercel.app"><img src="docs/hero.jpg" alt="Trident home page: three AI agents that check each other's work, with a live war room preview" width="900"></a>

</div>

## The problem

Planning an event (a college fest, a workshop, a birthday party) means fitting a schedule, a limited budget and dozens of small tasks together. Done by hand, mistakes surface late: overspending, clashing times, forgotten items. A single AI can draft a plan in seconds, but it does not catch its own mistakes.

## The solution

Enter the event type, date, budget and number of guests. Three AI agents plan it as a team, live on screen:

| Agent | Job |
|---|---|
| **Mastermind** | Breaks the job into three steps (schedule, budget, checklist) and assigns each one with checkable acceptance criteria. |
| **Workhorse** | Builds each step: a timed run-of-show, a budget split with a buffer, and a checklist grouped by when to do it. |
| **Devil's Advocate** | Checks the work with **7 code checks** and an **AI risk review**, then sends it back to be fixed, for up to 2 revision rounds. |

You get a plan that is practical, checked and ready to use, with a report of every issue the Devil caught and how it was fixed. Export it as a formatted PDF or as Markdown.

## What makes it different

- **You watch the teamwork.** The agents' conversation streams live in a "war room": the Devil rejects work with specific reasons, and the Workhorse fixes it in front of you.
- **"Checked" is provable, not an opinion.** Budget arithmetic, buffer, clashing times, event window, prep coverage and lead times are checked by plain TypeScript with unit tests ([`lib/checks.ts`](lib/checks.ts)). The AI reviewer covers only what code cannot see: monsoon rain, permits, halal and vegetarian food, power, vendor lead times.
- **It is honest about limits.** If replanning cannot fix something (MYR 500 for 200 wedding guests), Trident says so and leaves the decision to you instead of pretending.
- **It does not break.** Calls fail over across three models and keep the work already done; as a last resort, a clearly labelled demo mode still produces a checked plan.

## Screenshots

<table>
  <tr>
    <td width="50%"><a href="docs/war-room.jpg"><img src="docs/war-room.jpg" alt="Live war room: the Devil sends work back and the Workhorse fixes it"></a></td>
    <td width="50%"><a href="docs/devil-caught.jpg"><img src="docs/devil-caught.jpg" alt="What the Devil caught: each issue with before, fix and after"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Live war room: the Devil sends work back, the Workhorse fixes it</sub></td>
    <td align="center"><sub>What the Devil caught: before, fix and after</sub></td>
  </tr>
</table>

## How it meets the challenge

| Requirement | How Trident handles it |
|---|---|
| Event type, date, budget, guests | Validated form (client and server, zod) with presets, currency, start time, hours, location and notes. Three one-click examples. |
| Three agents work as a team | Mastermind → Workhorse → Devil's Advocate, every message streamed to the war room |
| Mastermind splits and assigns | 3 steps, each with instructions and checkable acceptance criteria |
| Workhorse completes each step | Schedule, budget and checklist as validated JSON; revises only what was sent back |
| Devil's Advocate checks and sends back | 7 code checks + AI review → issues → "Sent back" → targeted fixes → re-check, up to 2 rounds |
| Schedule · Budget split · Checklist | Timetable with owners; category table, donut chart and buffer; checklist grouped by timeframe with tick boxes |
| Practical, checked, ready to use | Status badge, before/after issue report, PDF and Markdown export |

## How it works

```mermaid
flowchart LR
  U[Form: type, date, budget, guests] --> M[Mastermind<br/>gpt-oss-120b]
  M -->|3 assignments| W[Workhorse<br/>gpt-oss-20b + qwen3.8-27b]
  W -->|schedule, budget, checklist| C{Devil's Advocate}
  C --> K[7 code checks<br/>lib/checks.ts]
  C --> R[AI risk review<br/>gpt-oss-120b]
  K --> D{Blocking issues?}
  R --> D
  D -->|yes, up to 2 rounds| W
  D -->|no| P[Checked plan + What the Devil caught]
```

- **Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS 4 and zod, on Vercel. No UI kit, chart or PDF library: the donut is a CSS `conic-gradient` and the PDF comes from a small built-in writer ([`lib/pdf.ts`](lib/pdf.ts)).
- **Models:** Groq's OpenAI-compatible API in JSON mode. The agents are spread over three models, each with its own free-tier limit, so a run takes about 20–30 seconds.
- **Streaming:** `POST /api/plan` streams NDJSON events (`thinking`, `message`, `result`, `issue`, `fix`, `done`) that the UI renders as they arrive.
- **Reliability:** every reply is validated with zod and retried once with the error fed back; a rate-limited call moves to another model; a failed fix keeps the previous draft.

```
app/
  page.tsx             Website: nav, hero with war-room preview, how it works, checks, planner
  Planner.tsx          Form and live war room (reads the NDJSON stream)
  Thread.tsx           One row of the agents' conversation
  Results.tsx          Status badge, Devil's report, schedule, budget, checklist, export
  api/plan/route.ts    POST endpoint: validation, rate limit, streamed agent events
lib/
  pipeline.ts          The agent loop: Mastermind -> Workhorse -> Devil, up to 2 revision rounds
  agents/prompts.ts    The five system prompts
  checks.ts            The 7 deterministic code checks
  llm.ts               Groq client: JSON mode, validation, retry, model failover
  demo.ts              Labelled demo mode when no key is set or the AI is down
  schema.ts            zod schemas for input and every agent reply
  pdf.ts, planPdf.ts   PDF layout engine and the plan document
  *.test.ts            Unit tests (node:test)
```

## Run locally

```bash
git clone https://github.com/esammostafa9-cloud/trident-event-planner.git
cd trident-event-planner
npm install
cp .env.example .env.local       # add your GROQ_API_KEY (free at console.groq.com)
npm run dev                      # http://localhost:3000
npm test                         # unit tests (also: npm run typecheck, npm run lint)
```

Without a key the app runs in demo mode. Optional overrides: `GROQ_MODEL` (Mastermind, Devil), `GROQ_WORKER_MODEL` (schedule, budget) and `GROQ_CHECKLIST_MODEL` (checklist); defaults are in [`.env.example`](.env.example).

Security practices and known limits are in [SECURITY.md](SECURITY.md).

## How it was built

Built solo in one 4-hour session for **PromptWars x Syntax Squad** (Hack2skill), with **Claude Code** as the pair programmer. Every prompt is logged in [PROMPTS.md](PROMPTS.md).

1. **Brief:** a master prompt set the rules, rubric, product and architecture; a planning pass cut what did not earn points.
2. **Live link first:** scaffold, repo and a hello-world on Vercel, so the deployment always worked.
3. **Agents:** pipeline tested end to end in demo mode, then the streaming UI.
4. **Real-AI testing:** realistic events exposed rate limits, a forbidden "contingency" line and a reviewer that never stopped nitpicking. Each was fixed and re-tested.
5. **Polish and audit:** a full website design, a formatted PDF export, and a security audit with fixes.

## Key prompts

- **Master prompt:** the full brief: challenge, rubric, product, architecture, design and execution order ([PROMPTS.md #1](PROMPTS.md)).
- **Devil's Advocate:** told that code already checked the maths and timing, so it hunts only real-world risks, quotes the plan and caps itself at 4 issues ([`lib/agents/prompts.ts`](lib/agents/prompts.ts)).
- **Workhorse budget:** spend 80–95% and leave the rest as a buffer, never exceed the total, so code can verify both.

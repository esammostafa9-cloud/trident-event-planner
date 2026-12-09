# Trident: three AI agents plan your event, and you watch them argue until the plan is right

**Live demo:** https://promptwars-2026-seven.vercel.app  ·  Built solo for **PromptWars x Syntax Squad** on Hack2skill

![The Trident war room: Devil's Advocate raises issues, sends work back, and Workhorse fixes it](docs/war-room.jpg)

## Problem

Planning an event (a college fest, a workshop, a birthday party) means fitting a schedule, a limited budget and dozens of small tasks together. Done by hand, mistakes show up late: overspending, clashing times, forgotten items. A single AI can draft a plan fast, but it does not catch its own mistakes.

## Solution

You enter the event type, date, budget and number of guests. Three AI agents work as a team, live on screen:

- **Mastermind** breaks the job into three steps (schedule, budget, checklist) and assigns each to the Workhorse with acceptance criteria.
- **Workhorse** builds each step: a timed run-of-show, a budget split, and a checklist grouped by when to do it.
- **Devil's Advocate** checks the work in two ways and sends it back to be fixed: **7 code checks** that cannot be argued with (the budget adds up, a buffer is kept, no clashing times, every slot has a prep task, the timeline fits the date), plus an **AI risk review** for what code cannot see (monsoon rain, permits, halal and vegetarian food, power, lead times). It runs up to 2 revision rounds.

You get a plan that is practical, checked and ready to use: a "Checked: 7/7" badge, a schedule timeline, a budget donut with the buffer, a tickable checklist, and a **"What the Devil caught"** report showing every issue before and after its fix. Copy it as Markdown or print it to PDF.

## How it meets the challenge

| Challenge requirement | How Trident handles it |
|---|---|
| User enters event type, date, budget, guests | Validated form (client and server, with zod): event type presets or free text, date, budget with currency, guest count, plus optional start time, hours, location and notes. Three one-click examples. |
| Three AI agents work as a team | Mastermind → Workhorse → Devil's Advocate, every message streamed live to the "war room" |
| Mastermind breaks the task into steps and assigns them | Returns 3 steps, each with instructions and checkable acceptance criteria, shown as assignments |
| Workhorse completes each step | Builds the schedule, budget and checklist as validated JSON; revises only the parts sent back |
| Devil's Advocate checks for mistakes and risks, sends work back | 7 deterministic code checks + an AI review → issue list → "Sent back" → targeted fixes → re-check, up to 2 revision rounds |
| Schedule | Timeline with times, owners and notes |
| Budget split | Category table with amounts and %, a CSS donut chart, and the remaining buffer |
| Checklist | Grouped by weeks before / the week before / the day before / on the day, with tickable items |
| Practical, checked, ready to use | "Checked" badge listing each check, a before/after issue report, Copy as Markdown, Print / save PDF |

## What makes it different

- **You can see the teamwork.** The agents' conversation streams in real time, including the Devil rejecting work with specific reasons and the Workhorse fixing it.
- **"Checked" is provable.** The arithmetic and timing checks are plain TypeScript ([`lib/checks.ts`](lib/checks.ts), with tests), not an AI's opinion. The AI reviewer is told not to repeat them and to look only for what code cannot see.
- **It is honest.** If something cannot be fixed by replanning (for example MYR 500 for 200 wedding guests), Trident says so and tells you only more budget or fewer guests can fix it, instead of pretending.
- **It never breaks.** If the AI is unavailable or rate-limited, calls fail over across three models and keep the work already done; as a last resort a clearly labelled demo mode still produces a checked plan.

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

- **Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS 4, zod. No UI kit, chart or PDF library: the donut is a CSS `conic-gradient`, the PDF is the browser's print dialog.
- **AI model:** Groq, through its OpenAI-compatible API with JSON mode. Mastermind and Devil's Advocate use `openai/gpt-oss-120b`; the Workhorse uses `openai/gpt-oss-20b` (schedule, budget) and `qwen/qwen3.8-27b` (checklist). Each model has its own free-tier rate limit, so spreading the agents keeps a run at about 20–30 seconds.
- **Streaming:** `POST /api/plan` streams NDJSON events (`thinking`, `message`, `result`, `issue`, `fix`, `done`) that the UI renders as they arrive.
- **Reliability:** every agent reply is validated with zod and retried once with the validation error; a rate limit waits briefly or moves to another model; a failed fix keeps the previous draft and is carried into the next round; with no key, a labelled demo mode runs.
- **Security:** the API key lives only in server environment variables, is never sent to the browser or logged, and all input is validated and length-limited on the server.

## Run locally

```bash
git clone https://github.com/esammostafa9-cloud/trident-event-planner.git
cd trident-event-planner
npm install
cp .env.example .env.local       # add your GROQ_API_KEY (free at console.groq.com)
npm run dev                      # http://localhost:3000
node --test lib/checks.test.ts   # tests for the Devil's code checks
```

Without a key the app runs in demo mode.

| Env var | Required | Default |
|---|---|---|
| `GROQ_API_KEY` | for real AI | none (demo mode) |
| `GROQ_MODEL` | no | `openai/gpt-oss-120b` (Mastermind, Devil) |
| `GROQ_WORKER_MODEL` | no | `openai/gpt-oss-20b` (Workhorse: schedule, budget) |
| `GROQ_CHECKLIST_MODEL` | no | `qwen/qwen3.8-27b` (Workhorse: checklist) |

## How it was built

Built in one 4-hour session with **Claude Code** as the pair programmer, prompt by prompt (all logged in [PROMPTS.md](PROMPTS.md)):

1. A master prompt set the rules, the rubric, the product and the architecture. A planning pass then cut what the rubric did not reward (a separate landing page, an animation library).
2. Scaffold, repo and a hello-world deployed on Vercel first, so the live link always worked.
3. Agent pipeline next, tested end to end in demo mode, then the streaming UI.
4. Real-AI testing with three realistic events: a 300-guest fest on MYR 5,000, a 20-guest birthday on MYR 800, and an impossible 200-guest wedding on MYR 500. The tests found a free-tier rate limit, a model adding a forbidden "contingency" line, and a reviewer that never stopped nitpicking. Each was fixed: three models with failover, stripping contingency lines, and a rule that after round 1 the Devil only raises new high-severity risks.

## Key prompts

- **Master prompt:** the full brief: challenge, rubric, product, architecture, design and execution order ([PROMPTS.md #1](PROMPTS.md)).
- **Devil's Advocate system prompt:** told that code already checked the maths and timing, so it hunts only for real-world risks, quotes the plan, and caps itself at 4 issues ([lib/agents/prompts.ts](lib/agents/prompts.ts)).
- **Workhorse budget prompt:** spend 80–95% and leave the rest as a buffer, with no "contingency" line, so code can verify the buffer.

Full prompt log, including every in-app system prompt and why it is written that way: [PROMPTS.md](PROMPTS.md).

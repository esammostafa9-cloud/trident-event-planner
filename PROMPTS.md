# Prompts used

This project was built with prompt-driven development using Claude Code. Below are the prompts that shaped it, in order, grouped by build phase. Each entry gives the goal, the prompt as written (with typos fixed), and what it produced.

## Phase 1: Understanding the problem

### 1. Master prompt: roles, rules, product, architecture, design, execution order
- **Time (UTC+8):** 11:54 AM
- **Goal:** Give Claude Code everything it needs to build the whole entry autonomously: the verbatim challenge, a product vision mapped to the rubric, the AI architecture, the design theme and a phased plan that keeps the live link working.
- **Prompt:** the full text is below.
- **Result:** A Phase 0 plan in chat: the product name (Trident), the Groq model (`openai/gpt-oss-120b`, checked against Groq's live model list), three cuts proposed to save time, and a timeline.

<details><summary>Full master prompt</summary>

You are my senior full-stack engineer, product designer and prompt engineer for a 4-hour solo hackathon (PromptWars x Syntax Squad). Read CLAUDE.md and .specify/memory/constitution.md now and follow them strictly: they hold the official rules, the judging rubric, the deadlines (Malaysia time) and the repo rules. Judges will read this prompt in PROMPTS.md, so treat it as part of the deliverable.

# 0. The challenge (verbatim)

Problem Statement: The Agent Trio (AI Event Planner)

Organising an event, whether it's a college fest, workshop or birthday party, means deciding the schedule, splitting a limited budget and keeping track of many small tasks. Doing this by hand takes time, and problems like overspending, clashing timings or forgotten items often show up too late. A single AI can draft a plan quickly, but it may not catch its own mistakes.

Your challenge is to build and deploy an AI Event Planner web app where the user enters the event type, date, budget and number of guests, and three AI agents work as a team to create a schedule, budget split and checklist:
- Mastermind: breaks the task into steps and assigns them
- Workhorse: completes each step
- Devil's Advocate: checks for mistakes and risks, and sends work back to be fixed

The goal is a plan that is practical, checked and ready to use.

(The original image is in design-ref/problem-statement.jpg.)

# 1. Product vision

Pick one short, memorable name yourself (not the generic "AI Event Planner") and move on. One-line pitch: three AI agents plan your event, and you watch them argue until the plan is right.

The memorable thing (Creativity, 20 pts) is that the agent teamwork is VISIBLE and VERIFIABLE:
- A live "war room" where the user watches Mastermind plan, Workhorse build, and Devil's Advocate reject work with specific reasons, then Workhorse fix it, streamed in real time.
- Devil's Advocate is a hybrid critic: deterministic code checks (budget lines add up to at most the budget, no overlapping schedule slots, the date is not in the past, per-guest costs are realistic for the guest count, every schedule item has prep tasks in the checklist) PLUS an LLM review for practical risks (weather, permits, dietary needs, buffer time, vendor lead times). Code checks make the "checked" claim provably true.
- A "What the Devil caught" panel: each issue found, its severity, and how it was fixed, before and after. This is the proof the plan was checked.

Requirement to feature mapping (Problem-Solving, 20 pts). Every one of these must work on the live site:
| Requirement | Feature |
|---|---|
| Inputs: event type, date, budget, guests | Validated form (event type presets + free text, date picker, budget with currency, guest count), plus optional location, duration and notes |
| Three agents as a team | Mastermind → Workhorse → Devil's Advocate loop, at most 2 revision rounds, every message streamed to the UI |
| Mastermind breaks into steps and assigns | Step plan: schedule, budget, checklist steps, each assigned to Workhorse with acceptance criteria |
| Workhorse completes each step | Produces the schedule, budget split and checklist as structured JSON |
| Devil's Advocate checks and sends back | Code checks + LLM critique → issue list → targeted revision request → re-check |
| Schedule | Timeline view with times and owners |
| Budget split | Category breakdown with amounts, percentages, a donut chart, and the remaining buffer |
| Checklist | Grouped by timeframe (weeks before, day before, on the day), with tickable items |
| Practical, checked, ready to use | Final "Checked" badge with the checks passed, plus export: copy as Markdown, print / save as PDF |

# 2. AI architecture (Output Quality + Accuracy, 35 pts)

- Next.js (App Router, TypeScript, Tailwind) single app on Vercel. Agents run in a server route (`/api/plan`) that streams NDJSON events: `{agent, type: "thinking"|"message"|"result"|"issue"|"fix"|"done"|"error", payload}`.
- LLM provider: Groq only, via a small `fetch` to its OpenAI-compatible Chat Completions endpoint (`https://api.groq.com/openai/v1/chat/completions`) with JSON mode. No SDK, no multi-provider layer.
  - Env vars: `GROQ_API_KEY`, `GROQ_MODEL`. Before choosing the default model, list Groq's current models via `GET /openai/v1/models` and pick a strong, fast model that supports JSON output. Do not guess model names.
  - If the key is missing, or a call still fails after 1 retry (rate limit, timeout, invalid JSON), switch to a deterministic, clearly labelled DEMO MODE plan so the live site never breaks.
- Every agent returns strict JSON validated with zod; on validation failure, retry once with the validation error in the prompt.
- Agent system prompts live in `lib/agents/prompts.ts`, written carefully (role, inputs, output schema, constraints, a short example), and are copied into the "Prompts inside the product" section of PROMPTS.md.
- Keep total latency low: small focused calls, cap the revision loop at 2 rounds, timeouts per call, and stream progress so the UI is never idle.
- Security: the key only in env vars, never sent to the client, never logged. Validate and length-limit all user input server side.

# 3. Design (Presentation + Output Quality)

Use the installed skills: frontend-design (a short design plan first: tokens, type, layout, principles) and senior-frontend (every state: loading, empty, error, long content; keyboard, screen reader, 375px width; open it in a browser and check before saying done). Keep dependencies minimal: Next.js, Tailwind, zod, motion. No chart, UI-kit or PDF libraries.

Theme: take ONLY the visual theme from design-ref/theme-reference.png. Never copy its brand name, logo, copy, logos or layout content. The theme:
- Near-black canvas with a subtle dark radial glow behind the hero (static CSS gradient, no animated background)
- One vivid violet accent for primary actions and highlights (around #7C3AED / #6D28D9, define exact tokens), with a soft violet glow
- Crisp white bold sans-serif headlines, centred hero, muted grey body text
- Small pill badge above the hero with a thin border
- Dark glass panels with 1px hairline borders and generous radius for the app preview and cards
- A product preview frame under the hero that shows the actual war room UI
- Define everything as CSS variables / Tailwind tokens; one accent; no random hex values.

Pages:
1. Interactive, animated landing page (`/`): a hero with the pitch and a primary "Plan my event" button; an animated visual of the three agents passing work between them, with the Devil's Advocate visibly sending one item back (one orchestrated motion moment, not scattered effects); a "How the trio works" section; a live demo preview; a footer with a GitHub link and "Built for PromptWars x Syntax Squad". Use `motion` for the one animation.
2. Planner (`/plan`): the input form → war room (three agent columns or a threaded timeline with avatars, live status, streamed messages, issue and fix chips) → results (schedule timeline, budget donut drawn with CSS conic-gradient + table, checklist, "What the Devil caught", export: copy as Markdown and the browser's print dialog for PDF).
Mobile-first, fully responsive, accessible (visible focus, labels, aria-live for streaming updates), fast (Lighthouse-friendly).

# 4. Execution order (keep the live link working at all times)

Phase 0 (only if it is before 1:00 PM Malaysia time): planning in chat only. No files, no git, no GitHub repo before 1:00 PM; the rules check this. Ask me to confirm the build window is open.

Phase 1 (1:00 PM): repo and live link within 20 minutes.
1. Check the Malaysia time is 1:00 PM or later.
2. `git init -b main`; set the repo-local email to my GitHub no-reply address (see CLAUDE.md).
3. Scaffold Next.js (TypeScript, Tailwind, App Router, ESLint) in this folder, keeping existing files. Add `.env.example` with all the env var names above and empty values. Create `docs/problem-statement.md` with the challenge text.
4. Log THIS prompt as entry #1 in PROMPTS.md (lightly cleaned, structured format), plus every later prompt of mine as we go.
5. Commit, `gh repo create <name> --public --source . --remote origin --push`, then `vercel --prod --yes`, put the live URL in README.md, commit, push. Tell me the live URL and remind me to add `GROQ_API_KEY` (and `GROQ_MODEL`) in Vercel and in `.env.local`. I will add the key myself; never read or print `.env*` files.

Phase 2 (to about 3:00 PM): the agent pipeline end to end (API route, LLM client with fallback and demo mode, agents, validators), then the planner UI with streaming. Commit, push and redeploy after each working step. Test with realistic inputs: a college fest for 300 guests on RM 5,000; a birthday for 20 on RM 800; an impossible budget, to prove the Devil catches it.

Phase 3 (3:00 to 3:45 PM): the animated landing page and polish. Feature freeze at 3:45 PM; remind me.

Phase 4 (3:45 to 4:30 PM): bugs only. Walk the rubric in CLAUDE.md row by row and fix the weakest row. Finish README.md (live link at the top, screenshot, problem, solution, requirement mapping, architecture diagram in Mermaid, what makes it different, how it was built, key prompts, how to run locally, env vars). Check the repo is under 10 MB with one branch and no secrets. Draft my LinkedIn post (problem, what I built, how the three agents work, the live link, the repo link, tagging @Syntax Squad and @Hack2skill, #PromptWars #VibeCoding #AIAgents). At 4:30 PM give me the final checklist with all three links to verify in a private window before I submit (max 2 attempts, hard deadline 5:00 PM Malaysia time).

Work fast and autonomously; ask me only when a decision is genuinely mine. Start with Phase 0 or 1 depending on the time.

</details>

### 2. Cut the separate landing page
- **Time (UTC+8):** 11:56 AM
- **Goal:** Spend the 4 hours on the agents, not on a marketing page.
- **Prompt:**
  > Yes, drop it.
- **Result:** One page: a short hero, then the form, the live war room and the results. No animation library; the Devil sending work back is the animation.

### 3. Start building (window moved by the organisers)
- **Time (UTC+8):** 12:01 PM
- **Goal:** Begin as soon as the official window opened.
- **Prompt:**
  > [Pasted the organisers' announcement: problem released 9:00 AM IST, submission window 9:00 AM – 1:00 PM IST.] This is the message from them on WhatsApp, so let's start working, because they already gave the problem statement and say we can start.
- **Result:** Schedule updated to 11:30 AM – 3:30 PM Malaysia time; Next.js scaffolded, git initialised, repo created and a hello-world deployed.

## Phase 2: Building the core

## Phase 3: Polish and deploy

## Phase 4: Documentation

---

## Prompts inside the product

The system prompts the app itself sends to the AI model at runtime.

### <prompt name>
- **Used for:**
- **Model:**
- **Prompt:**
  ```
  ```
- **Why it is written this way:**

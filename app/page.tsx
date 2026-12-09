import { AGENTS } from "@/lib/agents/meta";
import Planner from "./Planner";

const REPO = "https://github.com/esammostafa9-cloud/trident-event-planner";

function Logo({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22V9M5 3v4a7 7 0 0 0 14 0V3M12 2v7M3.5 4.5 5 3l1.5 1.5M17.5 4.5 19 3l1.5 1.5M10.5 3.5 12 2l1.5 1.5" />
    </svg>
  );
}

function Nav() {
  return (
    <header className="no-print sticky top-0 z-20 border-b border-line bg-bg/70 backdrop-blur-md">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-2 font-display text-lg font-bold">
          <Logo className="size-6 text-accent-text" />
          Trident
        </a>
        <ul className="hidden items-center gap-8 text-sm text-muted md:flex">
          <li><a href="#how" className="hover:text-text">How it works</a></li>
          <li><a href="#checks" className="hover:text-text">What gets checked</a></li>
          <li><a href={REPO} className="hover:text-text">GitHub</a></li>
        </ul>
        <a href="#plan" className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white shadow-[0_0_24px_-6px_var(--accent)] hover:bg-accent-strong">
          Plan my event
        </a>
      </nav>
    </header>
  );
}

function Arcs() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[46rem] w-full" viewBox="0 0 1200 740" preserveAspectRatio="xMidYMin slice" fill="none">
      <ellipse cx="160" cy="300" rx="520" ry="210" transform="rotate(-24 160 300)" stroke="white" strokeOpacity="0.07" />
      <ellipse cx="170" cy="310" rx="560" ry="230" transform="rotate(-24 170 310)" stroke="white" strokeOpacity="0.04" />
      <ellipse cx="1060" cy="330" rx="520" ry="210" transform="rotate(24 1060 330)" stroke="white" strokeOpacity="0.07" />
      <ellipse cx="1050" cy="340" rx="560" ry="230" transform="rotate(24 1050 340)" stroke="white" strokeOpacity="0.04" />
    </svg>
  );
}

function Avatar({ k, size = "size-7" }: { k: keyof typeof AGENTS; size?: string }) {
  return (
    <span aria-hidden className={`grid ${size} shrink-0 place-items-center rounded-full text-xs font-bold ${AGENTS[k].tone}`}>
      {AGENTS[k].mark}
    </span>
  );
}

// A still of the real war room, playing one short sequence: the Devil rejects the lunch slot, Workhorse fixes it.
function Preview() {
  const rows = [
    { k: "mastermind", body: "Assigned to Workhorse: run-of-show for 300 guests, 10:00 to 18:00", tone: "" },
    { k: "workhorse", body: "Delivered the schedule (12 slots) and the budget (6 lines)", tone: "" },
    { k: "devil", body: "Lunch is 30 minutes for 300 guests at outdoor stalls. Queues will eat the next band's slot.", tone: "border-bad/40 bg-bad/10", chip: ["High risk", "bg-bad"] },
    { k: "devil", body: "Sent back to Workhorse: 1 issue in the schedule", tone: "border-bad/50 bg-bad/10", chip: ["Sent back", "bg-bad"] },
    { k: "workhorse", body: "Lunch now 12:30 to 13:30 with two serving lines; Band 3 moved to 13:45", tone: "border-ok/30 bg-ok/5", chip: ["Fixed", "bg-ok"] },
    { k: "devil", body: "7 of 7 code checks pass. Plan approved.", tone: "" },
  ] as const;
  return (
    <figure className="relative mx-auto mt-16 max-w-5xl">
      <div aria-hidden className="absolute -inset-x-10 -top-10 -z-10 h-64 rounded-full bg-accent/25 blur-3xl" />
      <div aria-hidden className="overflow-hidden rounded-3xl border border-line bg-surface/90 p-2 shadow-2xl shadow-black/60 ring-1 ring-white/5">
        <div className="flex items-center justify-between rounded-t-2xl border-b border-line px-4 py-3 text-xs text-muted">
          <span className="font-semibold text-text">War room</span>
          <span>College fest, 300 guests, MYR 5,000</span>
        </div>
        <div className="grid gap-2 p-2 md:grid-cols-[12rem_1fr_13rem]">
          <ul className="hidden space-y-2 md:block">
            {(["mastermind", "workhorse", "devil"] as const).map((k) => (
              <li key={k} className="flex items-center gap-2 rounded-xl border border-line bg-panel p-2.5">
                <Avatar k={k} />
                <span className="min-w-0 text-left">
                  <span className="block text-xs font-semibold">{AGENTS[k].name}</span>
                  <span className="block text-[0.7rem] text-muted">{k === "devil" ? "Reviewing" : "Done"}</span>
                </span>
              </li>
            ))}
          </ul>
          <ol className="seq space-y-1.5 rounded-xl border border-line bg-panel p-2 text-left">
            {rows.map((r, i) => (
              <li key={i} className={`flex gap-2.5 rounded-lg border px-2.5 py-2 ${r.tone || "border-transparent"}`}>
                <Avatar k={r.k} size="size-6" />
                <p className="min-w-0 text-[0.8rem] leading-snug">
                  <span className="font-semibold">{AGENTS[r.k].name}</span>
                  {"chip" in r && <span className={`ml-2 rounded px-1.5 py-0.5 text-[0.65rem] font-bold text-bg ${r.chip[1]}`}>{r.chip[0]}</span>}
                  <span className="block text-text/85">{r.body}</span>
                </p>
              </li>
            ))}
          </ol>
          <div className="hidden flex-col gap-2 md:flex">
            <div className="rounded-xl border border-line bg-panel p-3 text-left">
              <p className="text-xs font-semibold text-ok">✓ Checked: 7/7</p>
              <p className="mt-1 text-[0.7rem] text-muted">Budget adds up, no clashes, every slot has prep</p>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-line bg-panel p-3">
              <div className="grid size-24 place-items-center rounded-full" style={{ background: "conic-gradient(var(--accent-text) 0 38%, var(--accent) 38% 62%, var(--accent-strong) 62% 80%, color-mix(in oklch, var(--accent-strong) 60%, black) 80% 90%, var(--ok) 90% 100%)" }}>
                <span className="grid size-14 place-items-center rounded-full bg-surface text-[0.65rem] text-muted">10% buffer</span>
              </div>
              <p className="mt-2 text-[0.7rem] text-muted">MYR 4,500 of 5,000 planned</p>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="sr-only">
        Example of the war room: the Devil&apos;s Advocate rejects a 30-minute lunch for 300 guests, sends it back, and the Workhorse fixes it.
      </figcaption>
    </figure>
  );
}

const CHECKS = [
  "The budget lines add up to no more than your budget",
  "At least 5% is kept back as a buffer for surprises",
  "The budget per guest is realistic for your currency",
  "No two schedule slots overlap, and each ends after it starts",
  "The schedule fits your event hours, plus setup and pack-down",
  "Every slot in the schedule has a prep task in the checklist",
  "Checklist deadlines are possible before your event date",
];
const RISKS = ["Rain and venue capacity", "Permits, noise and security", "Halal, vegetarian and allergy needs", "Power and equipment", "Vendor lead times", "Local prices"];

export default function Home() {
  return (
    <>
      <Nav />
      <main id="top" className="flex-1">
        <section className="no-print relative isolate overflow-hidden px-4 pb-24 pt-16 text-center sm:px-6 sm:pt-24">
          <Arcs />
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3.5 py-1.5 text-xs text-muted">
            <span className="size-1.5 rounded-full bg-ok" aria-hidden />
            Built for PromptWars x Syntax Squad
          </p>
          <h1 className="mx-auto mt-7 max-w-4xl font-display text-4xl font-bold leading-[1.05] tracking-tight text-balance sm:text-6xl lg:text-7xl">
            Plan your event with three AI agents that check each other&apos;s work
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted text-pretty sm:text-lg">
            Tell Trident the event, the date, the budget and the guest count. One agent plans, one builds, and one hunts for mistakes and sends the work back until the schedule, budget and checklist hold up.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <a href="#plan" className="rounded-full bg-accent px-6 py-3 font-semibold text-white shadow-[0_0_40px_-8px_var(--accent)] hover:bg-accent-strong">Plan my event</a>
            <a href="#how" className="rounded-full border border-line bg-panel px-6 py-3 font-semibold hover:border-accent">See how it works</a>
          </div>
          <Preview />
        </section>

        <section id="how" aria-labelledby="how-title" className="no-print border-t border-line px-4 py-24 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <h2 id="how-title" className="max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-5xl">One plans. One builds. One tries to break it.</h2>
            <p className="mt-4 max-w-2xl text-muted">A single AI can draft a plan fast, but it rarely catches its own mistakes. Trident splits the work so a separate agent checks it.</p>
            <ol className="mt-12 grid gap-4 md:grid-cols-3">
              {([
                ["mastermind", "Breaks your event into three jobs (schedule, budget, checklist) and gives each one clear pass criteria."],
                ["workhorse", "Builds each job: a timed run-of-show, a budget split with a buffer, and a checklist timed to your date."],
                ["devil", "Runs seven code checks and an AI risk review, then sends anything wrong back to the Workhorse. Up to two rounds."],
              ] as const).map(([k, text], i) => (
                <li key={k} className="relative rounded-3xl border border-line bg-panel p-6">
                  <div className="flex items-center gap-3">
                    <Avatar k={k} size="size-10" />
                    <div>
                      <p className="text-xs text-muted">Step {i + 1}</p>
                      <h3 className="font-display text-xl font-bold">{AGENTS[k].name}</h3>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-muted">{text}</p>
                  {k === "devil" && (
                    <p className="mt-4 inline-block rounded-full border border-bad/40 bg-bad/10 px-3 py-1 text-xs text-bad">↩ Sends work back until it passes</p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="checks" aria-labelledby="checks-title" className="no-print border-t border-line px-4 py-24 sm:px-6">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <h2 id="checks-title" className="font-display text-3xl font-bold tracking-tight sm:text-5xl">&ldquo;Checked&rdquo; means something here</h2>
              <p className="mt-4 text-muted">
                The maths and the timing are checked by code, not by an AI&apos;s opinion, so they either pass or they don&apos;t. The AI review then looks for what code can&apos;t see.
              </p>
              <h3 className="mt-10 font-semibold">The AI review looks for</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {RISKS.map((r) => (
                  <li key={r} className="rounded-full border border-line bg-panel px-3 py-1.5 text-sm text-muted">{r}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-line bg-panel p-6 sm:p-8">
              <h3 className="font-semibold">Seven code checks on every plan</h3>
              <ul className="mt-5 divide-y divide-line">
                {CHECKS.map((c) => (
                  <li key={c} className="flex gap-3 py-3 text-sm">
                    <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-ok/15 text-xs text-ok">✓</span>
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="plan" aria-labelledby="plan-heading" className="border-t border-line px-4 py-24 sm:px-6">
          <div className="mx-auto max-w-5xl">
            <div className="no-print mb-10 text-center">
              <h2 id="plan-heading" className="font-display text-3xl font-bold tracking-tight sm:text-5xl">Plan your event</h2>
              <p className="mx-auto mt-4 max-w-xl text-muted">Takes about 30 seconds. You can watch the agents work while it runs, then copy or print the plan.</p>
            </div>
            <Planner />
          </div>
        </section>
      </main>

      <footer className="no-print border-t border-line px-4 py-10 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-muted sm:flex-row">
          <p className="flex items-center gap-2">
            <Logo className="size-5 text-accent-text" />
            <span><span className="font-semibold text-text">Trident</span>, built for PromptWars x Syntax Squad on Hack2skill</span>
          </p>
          <ul className="flex gap-6">
            <li><a href={REPO} className="hover:text-text">Source code</a></li>
            <li><a href={`${REPO}/blob/main/PROMPTS.md`} className="hover:text-text">Prompts used</a></li>
          </ul>
        </div>
      </footer>
    </>
  );
}

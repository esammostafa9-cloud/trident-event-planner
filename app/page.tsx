import { AGENTS } from "@/lib/agents/meta";
import Planner from "./Planner";

const STEPS = [
  { k: "mastermind", text: "Reads your event and splits the job into three steps, each with acceptance criteria." },
  { k: "workhorse", text: "Builds the schedule, the budget split and the checklist, then fixes whatever comes back." },
  { k: "devil", text: "Runs 7 code checks (budget maths, clashing times, missing prep) plus an AI risk review, and sends work back." },
] as const;

export default function Home() {
  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 sm:px-6">
        <header className="no-print py-14 text-center sm:py-20">
          <p className="inline-block rounded-full border border-line px-3 py-1 text-xs text-muted">Three AI agents · one checked plan</p>
          <h1 className="mt-6 text-5xl font-bold tracking-tight sm:text-7xl">Trident</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted">
            Three AI agents plan your event, and you watch them argue until the plan is right: a schedule, a budget split and a checklist, checked before you get them.
          </p>
          <a href="#form-title" className="mt-8 inline-block rounded-full bg-accent px-6 py-3 font-semibold text-white shadow-[0_0_40px_-8px_var(--accent)] hover:bg-accent-strong">
            Plan my event
          </a>
        </header>

        <section aria-labelledby="how" className="no-print mb-10">
          <h2 id="how" className="sr-only">How the trio works</h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map(({ k, text }, i) => (
              <li key={k} className="rounded-2xl border border-line bg-panel p-4">
                <div className="flex items-center gap-3">
                  <span aria-hidden className={`grid size-8 place-items-center rounded-full text-sm font-bold ${AGENTS[k].tone}`}>{AGENTS[k].mark}</span>
                  <p className="font-semibold">{i + 1}. {AGENTS[k].name}</p>
                </div>
                <p className="mt-2 text-sm text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <Planner />
      </main>
      <footer className="no-print border-t border-line px-4 py-6 text-center text-sm text-muted">
        Built for PromptWars x Syntax Squad ·{" "}
        <a href="https://github.com/esammostafa9-cloud/trident-event-planner" className="underline hover:text-text">Source on GitHub</a>
      </footer>
    </>
  );
}

import type { ReactNode } from "react";
import { AGENTS } from "@/lib/agents/meta";

// One row of the war room conversation, shared by the hero preview and the live war room.
export type RowKind = "message" | "thinking" | "high" | "medium" | "low" | "handoff" | "fix" | "approved" | "flagged";
type AgentKey = keyof typeof AGENTS;

const CHIP: Partial<Record<RowKind, [string, string]>> = {
  high: ["High risk", "border-bad/40 bg-bad/10 text-bad"],
  medium: ["Medium risk", "border-warn/40 bg-warn/10 text-warn"],
  low: ["Low risk", "border-line bg-panel-strong text-muted"],
  handoff: ["Sent back", "border-bad/40 bg-bad/10 text-bad"],
  fix: ["Fixed", "border-ok/40 bg-ok/10 text-ok"],
  approved: ["Approved", "border-ok/40 bg-ok/10 text-ok"],
  flagged: ["Over to you", "border-warn/40 bg-warn/10 text-warn"],
};
const BODY: Partial<Record<RowKind, string>> = {
  high: "mt-1.5 rounded-r-lg border-l-2 border-bad bg-bad/[0.07] px-3 py-2",
  medium: "mt-1.5 rounded-r-lg border-l-2 border-warn bg-warn/[0.06] px-3 py-2",
  low: "mt-1.5 rounded-r-lg border-l-2 border-line px-3 py-2",
  fix: "mt-1.5 rounded-r-lg border-l-2 border-ok bg-ok/[0.06] px-3 py-2",
};

export function Avatar({ k, size = "size-6", faded = false }: { k: AgentKey; size?: string; faded?: boolean }) {
  return (
    <span aria-hidden className={`relative z-10 grid ${size} shrink-0 place-items-center rounded-full text-[0.65rem] font-bold ${AGENTS[k].tone} ${faded ? "opacity-50" : ""}`}>
      {AGENTS[k].mark}
    </span>
  );
}

export function ThreadRow({ k, kind, time, tag, children }: { k: AgentKey; kind: RowKind; time?: string; tag?: string; children: ReactNode }) {
  const chip = CHIP[kind];
  return (
    <li className="group/row relative flex gap-3 py-2">
      <span aria-hidden className="absolute -bottom-2 left-3 top-8 w-px bg-white/15 group-last/row:hidden" />
      <Avatar k={k} faded={kind === "thinking"} />
      <div className="min-w-0 flex-1 text-sm leading-snug">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={`font-semibold ${kind === "thinking" ? "text-muted" : ""}`}>{AGENTS[k].name}</span>
          {chip && <span className={`rounded-full border px-2 py-px text-[0.68rem] font-semibold ${chip[1]}`}>{chip[0]}</span>}
          {tag && <span className="text-[0.68rem] text-muted">{tag}</span>}
          {time && <time className="ml-auto shrink-0 text-[0.68rem] tabular-nums text-muted">{time}</time>}
        </div>
        {kind === "handoff" ? (
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-text/85">
            <span aria-hidden className="inline-flex items-center gap-1 rounded-full border border-dashed border-bad/50 py-0.5 pl-0.5 pr-2 text-[0.68rem] text-bad">
              <Avatar k="devil" size="size-4" />
              <span>↩</span>
              <Avatar k="workhorse" size="size-4" />
            </span>
            <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
          </p>
        ) : (
          <div className={`[overflow-wrap:anywhere] ${BODY[kind] ?? "mt-0.5"} ${kind === "thinking" ? "text-muted italic" : "text-text/85"}`}>{children}</div>
        )}
      </div>
    </li>
  );
}

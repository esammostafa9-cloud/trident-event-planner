import { plan } from "@/lib/pipeline";
import { InputSchema, type PlanEvent } from "@/lib/schema";

export const maxDuration = 120;

// shortcut: in-memory and per server instance, so it slows abuse but is not a global limit; move to a shared store (e.g. Upstash) if traffic grows.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();
function limited(ip: string, now = Date.now()) {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.size > 5000) hits.clear(); // keep memory bounded
  hits.set(ip, [...recent, now]);
  return recent.length >= MAX_PER_WINDOW;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limited(ip)) {
    return Response.json({ error: "Too many plans in a minute. Please wait a moment and try again." }, { status: 429, headers: { "Retry-After": "60" } });
  }
  if (Number(req.headers.get("content-length")) > 4000) return Response.json({ error: "Request too large" }, { status: 413 });
  const raw = await req.text();
  if (raw.length > 4000) return Response.json({ error: "Request too large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = InputSchema.safeParse(body);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return Response.json({ error: `${i.path.join(".")}: ${i.message}` }, { status: 400 });
  }

  const enc = new TextEncoder();
  let gone = false; // the user left: stop the agents instead of spending AI quota on nobody
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: PlanEvent) => {
        if (gone) throw new Error("client disconnected");
        controller.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      };
      try {
        await plan(parsed.data, emit);
      } catch (e) {
        if (gone) return;
        console.error("[plan] unexpected error:", e instanceof Error ? e.message : e);
        emit({ agent: "system", type: "error", payload: { message: "The planner hit an unexpected error. Please try again." } });
      }
      controller.close();
    },
    cancel() {
      gone = true;
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}

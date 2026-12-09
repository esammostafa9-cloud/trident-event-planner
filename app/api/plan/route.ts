import { plan } from "@/lib/pipeline";
import { InputSchema, type PlanEvent } from "@/lib/schema";

export const maxDuration = 120;

export async function POST(req: Request) {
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
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: PlanEvent) => controller.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      try {
        await plan(parsed.data, emit);
      } catch {
        emit({ agent: "system", type: "error", payload: { message: "The planner hit an unexpected error. Please try again." } });
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}

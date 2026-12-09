import type { z } from "zod";

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const TIMEOUT_MS = 25_000;

export const hasKey = () => Boolean(process.env.GROQ_API_KEY);

type Msg = { role: "system" | "user" | "assistant"; content: string };

// The free tier allows 8K tokens/minute per model, so the lead agents and the Workhorse use different models.
export const LEAD_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
export const WORKER_MODEL = process.env.GROQ_WORKER_MODEL || "openai/gpt-oss-20b";
export const CHECKLIST_MODEL = process.env.GROQ_CHECKLIST_MODEL || "qwen/qwen3.8-27b";
const POOL = [LEAD_MODEL, WORKER_MODEL, CHECKLIST_MODEL];
const MAX_WAIT_S = 10;
// A model that answers 429 with a long wait (a daily or hourly limit) is skipped until then, on this server instance.
const coolingUntil = new Map<string, number>();
const cool = (m: string) => (coolingUntil.get(m) ?? 0) > Date.now();

// One Groq JSON-mode call, validated with zod. A failed call, bad JSON or a schema error is retried once,
// with the validation error fed back to the model. A rate limit (429) moves the call to another model in the
// pool, then waits once all are busy; neither counts as a failed attempt.
export async function askJson<T>(system: string, user: unknown, schema: z.ZodType<T>, preferred = LEAD_MODEL): Promise<T> {
  const ordered = [...new Set([preferred, ...POOL])];
  const ready = ordered.filter((m) => !cool(m));
  const models = ready.length ? ready : ordered;
  let model = models.shift()!;
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("no API key");
  const messages: Msg[] = [
    { role: "system", content: system },
    { role: "user", content: JSON.stringify(user) },
  ];
  let lastError = "";

  for (let attempt = 0, waits = 0; attempt < 2; attempt++) {
    let res: Response;
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages,
          response_format: { type: "json_object" },
          reasoning_effort: model.startsWith("qwen") ? "none" : "low", // gpt-oss has no "none"
          temperature: 0.5,
          max_completion_tokens: 2048, // Groq counts the requested maximum against the 8K/min limit
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      lastError = e instanceof Error && e.name === "TimeoutError" ? "timeout" : "network error";
      continue;
    }
    if (!res.ok) {
      lastError = `HTTP ${res.status} retry-after ${res.headers.get("retry-after")}`;
      if (res.status === 429 && waits < 4) {
        const retry = Number(res.headers.get("retry-after")) || 0;
        if (retry > MAX_WAIT_S) coolingUntil.set(model, Date.now() + retry * 1000);
        waits++;
        attempt--;
        if (models.length) model = models.shift()!; // another model has its own per-minute budget
        else await new Promise((r) => setTimeout(r, Math.min(retry || 3, MAX_WAIT_S) * 1000));
      }
      continue;
    }
    const data = await res.json().catch(() => null);
    console.log(`[groq] ${model} ${data?.usage?.total_tokens ?? "?"} tokens`);
    const text: string = data?.choices?.[0]?.message?.content ?? "";
    let json: unknown;
    try {
      json = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    } catch {
      lastError = "invalid JSON";
      messages.push({ role: "assistant", content: text }, { role: "user", content: "That was not valid JSON. Return only the JSON object." });
      continue;
    }
    const parsed = schema.safeParse(json);
    if (parsed.success) return parsed.data;
    lastError = parsed.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
      .join("; ");
    messages.push(
      { role: "assistant", content: text },
      { role: "user", content: `Your JSON failed validation: ${lastError}. Return the corrected JSON object only.` },
    );
  }
  console.log(`[groq] ${model} failed: ${lastError}`);
  throw new Error(`AI call failed (${lastError})`);
}

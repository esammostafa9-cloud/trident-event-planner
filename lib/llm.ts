import type { z } from "zod";

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const TIMEOUT_MS = 25_000;

export const hasKey = () => Boolean(process.env.GROQ_API_KEY);

type Msg = { role: "system" | "user" | "assistant"; content: string };

// One Groq JSON-mode call, validated with zod. Two attempts: a failed call, bad JSON or a schema error
// is retried once, with the validation error fed back to the model.
export async function askJson<T>(system: string, user: unknown, schema: z.ZodType<T>): Promise<T> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("no API key");
  const messages: Msg[] = [
    { role: "system", content: system },
    { role: "user", content: JSON.stringify(user) },
  ];
  let lastError = "";

  for (let attempt = 0; attempt < 2; attempt++) {
    let res: Response;
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
          messages,
          response_format: { type: "json_object" },
          reasoning_effort: "low",
          temperature: 0.5,
          max_completion_tokens: 4096,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      lastError = e instanceof Error && e.name === "TimeoutError" ? "timeout" : "network error";
      continue;
    }
    if (!res.ok) {
      lastError = `HTTP ${res.status}`;
      if (res.status === 429) await new Promise((r) => setTimeout(r, 1500));
      continue;
    }
    const data = await res.json().catch(() => null);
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
  throw new Error(`AI call failed (${lastError})`);
}

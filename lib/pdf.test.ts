import { test } from "node:test";
import assert from "node:assert/strict";
import { PdfDoc, measure, winAnsi, wrap } from "./pdf.ts";
import { planPdf } from "./planPdf.ts";
import { plan } from "./pipeline.ts";
import type { PlanEvent } from "./schema.ts";

const text = (b: Uint8Array) => String.fromCharCode(...b);

function assertValid(pdf: string) {
  assert.ok(pdf.startsWith("%PDF-1.4"));
  assert.ok(pdf.trimEnd().endsWith("%%EOF"));
  const xref = Number(pdf.match(/startxref\n(\d+)/)![1]);
  assert.ok(pdf.slice(xref).startsWith("xref"));
  const offsets = [...pdf.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  offsets.forEach((o, i) => assert.ok(pdf.slice(o).startsWith(`${i + 1} 0 obj`), `object ${i + 1}`));
}

test("long content flows onto numbered pages and stays a valid PDF", () => {
  const doc = new PdfDoc("Test plan");
  doc.heading("Hello (world)");
  for (let i = 0; i < 80; i++) doc.checkbox(`Task ${i} – ${"word ".repeat(20)}`, "Owner: Host");
  const pdf = text(doc.toBytes("footer"));
  assertValid(pdf);
  assert.match(pdf, /\/Count [3-9]/);
  assert.match(pdf, /Page 3 of/);
  assert.match(pdf, /Hello \\\(world\\\)/, "parentheses are escaped");
});

test("wrapping never exceeds the column width", () => {
  for (const row of wrap("A very long sentence with Supercalifragilisticexpialidociousword inside it, repeated. ".repeat(5), 10, 120)) {
    assert.ok(measure(row, 10) <= 120, row);
  }
});

test("maps characters outside WinAnsi and drops Markdown markers", () => {
  assert.equal(winAnsi("a→b ✓ 你 Pack‑down **bold** `code`"), "a->b v ? Pack-down bold code");
});

test("a full demo plan renders as a valid PDF with every section", async () => {
  const saved = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  const events: PlanEvent[] = [];
  const date = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  await plan({ eventType: "College fest", date, budget: 5000, currency: "MYR", guests: 300, startTime: "10:00", durationHours: 8, location: "Main hall", notes: "" }, (e) => events.push(e));
  if (saved) process.env.GROQ_API_KEY = saved;
  const done = events.at(-1)!;
  assert.equal(done.type, "done");
  const pdf = text(planPdf(done.payload as never));
  assertValid(pdf);
  for (const s of ["Schedule", "Budget split", "Checklist", "Code checks", "Devil's Advocate caught", "Buffer kept back"]) assert.ok(pdf.includes(s), s);
});

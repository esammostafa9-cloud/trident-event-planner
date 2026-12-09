import { test } from "node:test";
import assert from "node:assert/strict";
import { makePdf, winAnsi } from "./pdf.ts";

const text = (b: Uint8Array) => String.fromCharCode(...b);

test("produces a valid PDF whose xref offsets point at each object", () => {
  const pdf = text(makePdf([{ text: "Hello (world) – 10:00–11:00 ✓", bold: true }, { text: "x ".repeat(3000) }], "Test plan"));
  assert.ok(pdf.startsWith("%PDF-1.4"));
  assert.ok(pdf.trimEnd().endsWith("%%EOF"));
  const xref = Number(pdf.match(/startxref\n(\d+)/)![1]);
  assert.ok(pdf.slice(xref).startsWith("xref"));
  const offsets = [...pdf.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  offsets.forEach((o, i) => assert.ok(pdf.slice(o).startsWith(`${i + 1} 0 obj`), `object ${i + 1}`));
  assert.match(pdf, /\/Count [2-9]/, "long text breaks onto more pages");
  assert.match(pdf, /Hello \\\(world\\\)/, "parentheses are escaped");
});

test("maps characters outside WinAnsi", () => {
  assert.equal(winAnsi("a→b ✓ 你 Pack‑down"), "a->b v ? Pack-down");
});

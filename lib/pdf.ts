// A tiny PDF writer: text only, A4, built-in Helvetica, automatic wrapping and page breaks.
// Enough for a printable plan without adding a PDF library to the bundle.
export type PdfLine = { text: string; size?: number; bold?: boolean; color?: [number, number, number]; indent?: number; gap?: number };

const W = 595;
const H = 842;
const M = 50;

// Helvetica's built-in encoding is WinAnsi: map the few non-Latin-1 characters the plan uses.
const MAP: Record<string, string> = { "–": "\x96", "—": "\x97", "‘": "\x91", "’": "\x92", "“": "\x93", "”": "\x94", "•": "\x95", "…": "\x85", "€": "\x80", "→": "->", "↩": "<-", "✓": "v" };
export const winAnsi = (s: string) =>
  [...s.replace(/[‐-‒−]/g, "-")].map((c) => MAP[c] ?? (/\s/.test(c) ? " " : c.charCodeAt(0) < 256 ? c : "?")).join("");
const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);

// shortcut: average glyph width instead of real font metrics; lines wrap a little early, which is safe.
function wrap(text: string, charW: number, width: number) {
  const max = Math.max(10, Math.floor(width / charW));
  const rows: string[] = [];
  let row = "";
  for (let word of text.split(" ")) {
    while (word.length > max) {
      if (row) rows.push(row);
      row = "";
      rows.push(word.slice(0, max));
      word = word.slice(max);
    }
    if (row && row.length + 1 + word.length > max) {
      rows.push(row);
      row = word;
    } else row = row ? `${row} ${word}` : word;
  }
  rows.push(row);
  return rows;
}

export function makePdf(lines: PdfLine[], title: string): Uint8Array<ArrayBuffer> {
  const pages: string[] = [];
  let ops: string[] = [];
  let y = H - M;
  const flush = () => {
    pages.push(ops.join("\n"));
    ops = [];
    y = H - M;
  };
  for (const l of lines) {
    const size = l.size ?? 10;
    const x = M + (l.indent ?? 0);
    const lead = size * 1.4;
    y -= l.gap ?? 0;
    const [r, g, b] = l.color ?? [0.1, 0.1, 0.12];
    for (const row of wrap(winAnsi(l.text), size * (l.bold ? 0.56 : 0.52), W - M - x)) {
      if (y - lead < M) flush();
      y -= lead;
      ops.push(`BT /${l.bold ? "F2" : "F1"} ${size} Tf ${r} ${g} ${b} rg ${x} ${y.toFixed(1)} Td (${esc(row)}) Tj ET`);
    }
  }
  if (ops.length || !pages.length) flush();

  const objs: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "", // page tree, filled in below
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Title (${esc(winAnsi(title))}) /Producer (Trident) >>`,
  ];
  const kids = pages.map((content, i) => {
    const c = `${content}\nBT /F1 8 Tf 0.5 0.5 0.5 rg ${M} 30 Td (${esc(winAnsi(`${title} - page ${i + 1} of ${pages.length}`))}) Tj ET`;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${objs.length + 2} 0 R >>`);
    objs.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
    return `${objs.length - 1} 0 R`;
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages.length} >>`;

  let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offsets = objs.map((o, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(out, (c) => c.charCodeAt(0));
}

// A small PDF layout engine: A4, built-in Helvetica, measured text, tables and safe page breaks.
// Enough for an executive-ready plan without adding a PDF library to the bundle.
type RGB = readonly [number, number, number];
export const INK: RGB = [0.09, 0.09, 0.11];
export const MUTED: RGB = [0.4, 0.4, 0.45];
export const ACCENT: RGB = [0.43, 0.16, 0.85];
export const GOOD: RGB = [0.02, 0.47, 0.34];
export const WARN: RGB = [0.7, 0.4, 0];
const RULE: RGB = [0.86, 0.86, 0.89];
const FILL: RGB = [0.96, 0.95, 0.99];

const W = 595;
const H = 842;
const M = 56; // page margin
const TOP = H - M;
const BOTTOM = M + 24; // room for the footer
export const CONTENT = W - 2 * M;

// Helvetica advance widths (1/1000 em) for ASCII 32..126, from the standard AFM.
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

// Helvetica's built-in encoding is WinAnsi: map the few non-Latin-1 characters plans use, and drop Markdown markers.
const MAP: Record<string, string> = { "–": "\x96", "—": "\x97", "‘": "\x91", "’": "\x92", "“": "\x93", "”": "\x94", "•": "\x95", "…": "\x85", "€": "\x80", "→": "->", "↩": "<-", "✓": "v" };
export const winAnsi = (s: string) =>
  [...s.replace(/[‐-‒−]/g, "-").replace(/\*\*|__|`/g, "")].map((c) => MAP[c] ?? (/\s/.test(c) ? " " : c.charCodeAt(0) < 256 ? c : "?")).join("");
const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);

// shortcut: bold is measured as regular + 6%, close to Helvetica-Bold; use the real bold AFM widths if a column ever clips.
export const measure = (s: string, size: number, bold = false) =>
  ([...s].reduce((w, c) => w + (WIDTHS[c.charCodeAt(0) - 32] ?? 556), 0) * size * (bold ? 1.06 : 1)) / 1000;

export function wrap(text: string, size: number, width: number, bold = false) {
  const rows: string[] = [];
  let row = "";
  for (let word of winAnsi(text).split(" ")) {
    while (measure(word, size, bold) > width) {
      let n = word.length;
      while (n > 1 && measure(word.slice(0, n), size, bold) > width) n--;
      if (row) rows.push(row);
      rows.push(word.slice(0, n));
      row = "";
      word = word.slice(n);
    }
    const next = row ? `${row} ${word}` : word;
    if (row && measure(next, size, bold) > width) {
      rows.push(row);
      row = word;
    } else row = next;
  }
  rows.push(row);
  return rows;
}

export type Cell = { text: string; bold?: boolean; color?: RGB; sub?: string };
export type Column = { width: number; align?: "left" | "right" };

export class PdfDoc {
  private pages: string[][] = [[]];
  private y = TOP;
  private title: string;
  constructor(title: string) {
    this.title = title;
  }

  private get ops() {
    return this.pages[this.pages.length - 1];
  }
  private text(s: string, x: number, y: number, size: number, bold = false, color: RGB = INK) {
    this.ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${color.join(" ")} rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${esc(s)}) Tj ET`);
  }
  private rect(x: number, y: number, w: number, h: number, fill: RGB) {
    this.ops.push(`${fill.join(" ")} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  }
  private line(x1: number, y: number, x2: number, color: RGB = RULE, width = 0.6) {
    this.ops.push(`${color.join(" ")} RG ${width} w ${x1.toFixed(1)} ${y.toFixed(1)} m ${x2.toFixed(1)} ${y.toFixed(1)} l S`);
  }
  /** Start a new page when fewer than h points are left. Returns true if it did. */
  private ensure(h: number) {
    if (this.y - h >= BOTTOM || this.y === TOP) return false;
    this.pages.push([]);
    this.y = TOP;
    return true;
  }
  private space(h: number) {
    if (this.y !== TOP) this.y -= h;
  }

  /** First-page block: brand line, title, details and a coloured status panel. */
  cover(title: string, details: string, status: string, ok: boolean) {
    this.rect(0, H - 8, W, 8, ACCENT);
    this.text("Trident event plan", M, this.y - 2, 9, true, ACCENT);
    this.y -= 34;
    for (const row of wrap(title, 24, CONTENT, true)) {
      this.text(row, M, this.y, 24, true);
      this.y -= 29;
    }
    for (const row of wrap(details, 10, CONTENT)) {
      this.text(row, M, this.y + 6, 10, false, MUTED);
      this.y -= 14;
    }
    const rows = wrap(status, 10, CONTENT - 28, true);
    const h = rows.length * 14 + 14;
    this.y -= 4;
    this.rect(M, this.y - h, CONTENT, h, FILL);
    this.rect(M, this.y - h, 3, h, ok ? GOOD : WARN);
    rows.forEach((row, i) => this.text(row, M + 14, this.y - 17 - i * 14, 10, true, ok ? GOOD : WARN));
    this.y -= h + 6;
  }

  /** Section heading with a rule, never left alone at the bottom of a page. */
  heading(text: string, keep = 70) {
    this.space(20);
    this.ensure(32 + keep);
    this.text(winAnsi(text), M, this.y - 15, 15, true, ACCENT);
    this.y -= 23;
    this.line(M, this.y, W - M, RULE, 0.8);
    this.y -= 6;
  }

  subheading(text: string, keep = 30) {
    this.space(8);
    this.ensure(18 + keep);
    this.text(winAnsi(text), M, this.y - 11, 10.5, true);
    this.y -= 18;
  }

  paragraph(text: string, { size = 10, color = INK, bold = false, indent = 0 } = {}) {
    for (const row of wrap(text, size, CONTENT - indent, bold)) {
      this.ensure(size * 1.45);
      this.text(row, M + indent, this.y - size, size, bold, color);
      this.y -= size * 1.45;
    }
  }

  /** A table whose rows never split across pages; the header row repeats on each new page. */
  table(columns: Column[], header: string[], rows: Cell[][], totals: Cell[][] = []) {
    const xs = columns.map((_, i) => M + columns.slice(0, i).reduce((a, c) => a + c.width, 0));
    const pad = 6;
    const layout = (cells: Cell[]) =>
      cells.map((c, i) => ({
        c,
        main: wrap(c.text, 10, columns[i].width - 2 * pad, c.bold),
        sub: c.sub ? wrap(c.sub, 8.5, columns[i].width - 2 * pad) : [],
      }));
    const drawHeader = () => {
      this.rect(M, this.y - 20, CONTENT, 20, FILL);
      header.forEach((t, i) => {
        const x = columns[i].align === "right" ? xs[i] + columns[i].width - pad - measure(t, 8.5, true) : xs[i] + pad;
        this.text(t, x, this.y - 13.5, 8.5, true, MUTED);
      });
      this.y -= 20;
    };
    const drawRow = (cells: Cell[], fill?: RGB) => {
      const l = layout(cells);
      const h = Math.max(...l.map((x) => x.main.length * 13 + x.sub.length * 11.5)) + 2 * pad - 2;
      if (this.ensure(h)) drawHeader();
      if (fill) this.rect(M, this.y - h, CONTENT, h, fill);
      l.forEach(({ c, main, sub }, i) => {
        const right = columns[i].align === "right";
        let y = this.y - pad - 8.5;
        for (const row of main) {
          const x = right ? xs[i] + columns[i].width - pad - measure(row, 10, c.bold) : xs[i] + pad;
          this.text(row, x, y, 10, c.bold, c.color ?? INK);
          y -= 13;
        }
        for (const row of sub) {
          this.text(row, xs[i] + pad, y + 1, 8.5, false, MUTED);
          y -= 11.5;
        }
      });
      this.y -= h;
      this.line(M, this.y, W - M);
    };
    this.ensure(20 + 36);
    drawHeader();
    rows.forEach((r) => drawRow(r));
    totals.forEach((r) => drawRow(r, FILL));
  }

  /** A tick-box item; the box is drawn, not typed. */
  checkbox(text: string, note = "") {
    const rows = wrap(text, 10, CONTENT - 22);
    const h = rows.length * 13 + (note ? 11 : 0) + 6;
    this.ensure(h);
    this.ops.push(`${MUTED.join(" ")} RG 0.8 w ${M + 2} ${(this.y - 10.5).toFixed(1)} 8.5 8.5 re S`);
    rows.forEach((row, i) => this.text(row, M + 20, this.y - 9.5 - i * 13, 10));
    if (note) this.text(winAnsi(note), M + 20, this.y - 9.5 - rows.length * 13 + 1, 8.5, false, MUTED);
    this.y -= h;
  }

  /** A labelled block kept on one page: a coloured tag line, then wrapped labelled lines. */
  card(tag: string, tagColor: RGB, lines: [string, string][]) {
    const laid = lines.map(([label, text]) => ({ label: winAnsi(label), rows: wrap(text, 10, CONTENT - 70) }));
    const h = 18 + laid.reduce((a, l) => a + l.rows.length * 13, 0) + 10;
    this.ensure(h);
    this.rect(M, this.y - h + 4, 2.5, h - 8, tagColor);
    this.text(winAnsi(tag), M + 12, this.y - 11, 9, true, tagColor);
    let y = this.y - 26;
    for (const l of laid) {
      this.text(l.label, M + 12, y, 9, true, MUTED);
      l.rows.forEach((row, i) => this.text(row, M + 70, y - i * 13, 10));
      y -= l.rows.length * 13;
    }
    this.y -= h;
  }

  toBytes(footer: string): Uint8Array<ArrayBuffer> {
    const n = this.pages.length;
    const objs: string[] = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "", // page tree, filled in below
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
      `<< /Title (${esc(winAnsi(this.title))}) /Producer (Trident) >>`,
    ];
    const kids = this.pages.map((ops, i) => {
      const num = `Page ${i + 1} of ${n}`;
      const c = [
        ...ops,
        `${RULE.join(" ")} RG 0.6 w ${M} 48 m ${W - M} 48 l S`,
        `BT /F1 8 Tf ${MUTED.join(" ")} rg ${M} 36 Td (${esc(winAnsi(footer))}) Tj ET`,
        `BT /F1 8 Tf ${MUTED.join(" ")} rg ${(W - M - measure(num, 8)).toFixed(1)} 36 Td (${num}) Tj ET`,
      ].join("\n");
      objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${objs.length + 2} 0 R >>`);
      objs.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
      return `${objs.length - 1} 0 R`;
    });
    objs[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${n} >>`;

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
}

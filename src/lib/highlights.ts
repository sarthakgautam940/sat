"use client";

// Highlights in a question's passage and stem, like Bluebook's highlighter.
//
// A highlight is stored as a span of character offsets into the text of the question's
// stem, so it doesn't depend on any particular DOM nodes: it's redrawn from the offsets
// whenever the question renders. Drawing uses the CSS Custom Highlight API, which paints
// ranges without changing the page, so highlights can't interfere with React, math, or
// clicking answers. Highlights are kept per question in this browser only.

export type Span = { s: number; e: number };

const KEY = "sat-highlights";
const NAME = "sat-hl";
const ACTIVE = "sat-hl-active";

export function highlightSupported(): boolean {
  return typeof window !== "undefined" && typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight === "function";
}

// ---------------------------------------------------------------- spans (pure)

/** Sort and join overlapping or touching spans, dropping empty ones. */
export function mergeSpans(spans: Span[]): Span[] {
  const sorted = spans.filter((x) => x.e > x.s).sort((a, b) => a.s - b.s || a.e - b.e);
  const out: Span[] = [];
  for (const x of sorted) {
    const last = out[out.length - 1];
    if (last && x.s <= last.e) last.e = Math.max(last.e, x.e);
    else out.push({ ...x });
  }
  return out;
}

/** The span that contains offset, if any. */
export function spanAt(spans: Span[], offset: number): Span | undefined {
  return spans.find((x) => offset >= x.s && offset < x.e);
}

// ---------------------------------------------------------------- storage (per question, this browser)

type Saved = Record<string, Span[]>;
let cache: Saved | null = null;
const listeners = new Set<() => void>();
const EMPTY: Span[] = [];

function all(): Saved {
  if (cache) return cache;
  try {
    cache = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Saved;
  } catch {
    cache = {};
  }
  return cache;
}

export function spansFor(qid: string | null): Span[] {
  if (!qid || typeof window === "undefined") return EMPTY;
  return all()[qid] ?? EMPTY;
}

export function setSpansFor(qid: string, spans: Span[]) {
  const next = { ...all() };
  const merged = mergeSpans(spans);
  if (merged.length) next[qid] = merged;
  else delete next[qid];
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage full or blocked: highlights still work until the page closes
  }
  for (const l of listeners) l();
}

export function subscribeHighlights(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

// ---------------------------------------------------------------- DOM <-> offsets

/** Characters of text in container before the point (node, offset). */
export function offsetOf(container: Node, node: Node, offset: number): number {
  const r = document.createRange();
  r.setStart(container, 0);
  r.setEnd(node, offset);
  return r.toString().length;
}

/** The span a selection covers inside container (clamped to it), or null if none. */
export function spanOfRange(container: HTMLElement, range: Range): Span | null {
  if (range.collapsed) return null;
  const full = document.createRange();
  full.selectNodeContents(container);
  const total = full.toString().length;
  const at = (node: Node, offset: number) => {
    const where = full.comparePoint(node, offset);
    return where < 0 ? 0 : where > 0 ? total : offsetOf(container, node, offset);
  };
  const s = at(range.startContainer, range.startOffset);
  const e = at(range.endContainer, range.endOffset);
  if (e <= s) return null;
  // ignore a selection of nothing but spaces
  if (!full.toString().slice(s, e).trim()) return null;
  return { s, e };
}

/** A live Range for a span of container's text, or null if the text no longer reaches it. */
export function rangeOf(container: HTMLElement, span: Span): Range | null {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let pos = 0;
  let start: [Node, number] | null = null;
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const len = n.data.length;
    if (!start && span.s < pos + len) start = [n, span.s - pos];
    if (start && span.e <= pos + len) {
      const r = document.createRange();
      r.setStart(start[0], start[1]);
      r.setEnd(n, span.e - pos);
      return r;
    }
    pos += len;
  }
  return null;
}

/** Paint the spans (and the one whose menu is open) for container. */
export function paint(container: HTMLElement | null, spans: Span[], active: Span | null) {
  if (!highlightSupported()) return;
  const ranges: Range[] = [];
  let activeRange: Range | null = null;
  if (container) {
    for (const x of spans) {
      const r = rangeOf(container, x);
      if (!r) continue;
      if (active && x.s === active.s && x.e === active.e) activeRange = r;
      else ranges.push(r);
    }
  }
  CSS.highlights.set(NAME, new Highlight(...ranges));
  if (activeRange) CSS.highlights.set(ACTIVE, new Highlight(activeRange));
  else CSS.highlights.delete(ACTIVE);
}

export function clearPaint() {
  if (!highlightSupported()) return;
  CSS.highlights.delete(NAME);
  CSS.highlights.delete(ACTIVE);
}

/** The span drawn under the screen point (x, y), if any. */
export function spanUnder(container: HTMLElement, spans: Span[], x: number, y: number): Span | undefined {
  for (const s of spans) {
    const r = rangeOf(container, s);
    if (!r) continue;
    for (const rect of Array.from(r.getClientRects())) {
      if (x >= rect.left - 1 && x <= rect.right + 1 && y >= rect.top - 1 && y <= rect.bottom + 1) return s;
    }
  }
  return undefined;
}

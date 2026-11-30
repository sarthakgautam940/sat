// Grid-in (student-produced response) checking, by the test's rules. The College Board lists
// accepted forms for each question ("-4.9, -49/10"). A response counts when it equals one of
// them in value: an equivalent fraction (98/20) or the same decimal with or without a leading
// zero (0.0465 for .0465). The box holds 5 characters (6 for a negative answer, the minus sign
// included), and a decimal with more digits than fit may be rounded or truncated, but it must
// fill the box: for 2/3, .6666, .6667, 0.666 and 0.667 count; .66, .67, 0.66 and 0.67 don't.

const EPS = 1e-9;

function normalize(raw: string): string {
  return raw.trim().replace(/\s+/g, "").replace(/−/g, "-");
}

export function parseNumber(raw: string): number | null {
  const s = normalize(raw);
  if (!s) return null;
  const frac = /^(-?)(\d+(?:\.\d+)?|\.\d+)\/(-?)(\d+(?:\.\d+)?|\.\d+)$/.exec(s);
  if (frac) {
    const num = parseFloat(frac[2]);
    const den = parseFloat(frac[4]);
    if (den === 0) return null;
    const sign = (frac[1] ? -1 : 1) * (frac[3] ? -1 : 1);
    return (sign * num) / den;
  }
  if (/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return parseFloat(s);
  return null;
}

/** Characters the answer box holds: 5, or 6 for a negative answer (the minus sign counts). */
export function gridLimit(s: string): number {
  return s.startsWith("-") ? 6 : 5;
}

/** t cut off, or rounded, to d decimal places. */
function cut(t: number, d: number, round: boolean): number {
  const m = 10 ** d;
  const a = Math.abs(t) * m;
  const n = round ? Math.round(a + EPS) : Math.floor(a + EPS);
  return (Math.sign(t) * n) / m;
}

export function checkGridIn(response: string, accepted: string[]): boolean {
  const v = parseNumber(response);
  if (v === null) return false;
  const forms = accepted.map((a) => ({ a, t: parseNumber(a) })).filter((f): f is { a: string; t: number } => f.t !== null);
  if (forms.some((f) => Math.abs(v - f.t) < EPS)) return true;
  // A decimal that fills the box (or, typed before the box had its limit, more) may be the
  // exact answer rounded or truncated to its own number of places. Compared with the exact
  // forms: the fractions when the key has any (its decimals are then roundings themselves).
  const s = normalize(response);
  const dec = /^-?\d*\.(\d+)$/.exec(s);
  if (!dec || s.length < gridLimit(s)) return false;
  const d = dec[1].length;
  const fractions = forms.filter((f) => f.a.includes("/"));
  const exact = fractions.length ? fractions : forms;
  return exact.some((f) => Math.abs(v - cut(f.t, d, false)) < EPS || Math.abs(v - cut(f.t, d, true)) < EPS);
}

/** What the answer box keeps of what's typed: number characters, up to the box's limit. */
export function cleanGridInput(raw: string): string {
  const s = raw.replace(/[^0-9./\-]/g, "");
  return s.slice(0, gridLimit(s));
}

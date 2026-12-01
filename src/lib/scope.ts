import { TARGET } from "./engine";
import { dayIds } from "./lockin";
import { questions, sections, subByKey, subKeyOf, type QMeta } from "./bank";
import type { Scope, State } from "./store";
import type { Mode } from "./progress";

// Which questions a session draws from, in priority order.

export function scopeFromParams(p: URLSearchParams): Scope {
  const kind = (p.get("s") ?? "all") as Scope["kind"];
  const value = p.get("v") ?? undefined;
  const start = p.get("q") ?? undefined;
  return { kind, value, start, label: scopeLabel(kind, value) };
}

export function scopeHref(scope: Pick<Scope, "kind" | "value" | "start">): string {
  const p = new URLSearchParams();
  p.set("s", scope.kind);
  if (scope.value) p.set("v", scope.value);
  if (scope.start) p.set("q", scope.start);
  return `/practice/?${p.toString()}`;
}

export function scopeLabel(kind: Scope["kind"], value?: string): string {
  switch (kind) {
    case "all":
      return "All questions";
    case "section":
      return value === "rw" ? "All Reading and Writing" : "All Math";
    case "category":
      return value?.split(":")[1] ?? "Category";
    case "sub": {
      const s = value ? subByKey.get(value) : undefined;
      return s ? `${s.n}. ${s.name}` : "Pattern";
    }
    case "missed":
      return "Missed questions";
    case "bookmarked":
      return "Bookmarked";
    case "harden":
      return "Final check";
    case "lockin":
      return `Lock-in day ${value ?? ""}`.trim();
    default:
      return "Practice";
  }
}

export function modeOf(scope: Scope): Mode {
  return scope.kind === "harden" ? "harden" : "learn";
}

/** Interleave Math and Reading and Writing patterns so a long session alternates subjects. */
function curriculumOrder(): QMeta[] {
  const lanes = sections.map((s) => s.categories.flatMap((c) => c.subs));
  const out: QMeta[] = [];
  const byId = new Map(questions.map((q) => [q.id, q]));
  const n = Math.max(...lanes.map((l) => l.length));
  for (let i = 0; i < n; i++) {
    for (const lane of lanes) {
      const sub = lane[i];
      if (sub) for (const id of sub.qs) out.push(byId.get(id)!);
    }
  }
  return out;
}

const ORDER = curriculumOrder();

/** The bank's own order: section, topic, pattern, question. Review lists use it. */
export const BANK_ORDER: string[] = sections.flatMap((s) => s.categories.flatMap((c) => c.subs.flatMap((sub) => sub.qs)));
const byIdMeta = new Map(questions.map((q) => [q.id, q]));

export function poolFor(scope: Scope, state: State): string[] {
  const p = (id: string) => state.q[id];
  const inProgress = (q: QMeta) => (p(q.id)?.n ?? 0) > 0 && (p(q.id)?.c ?? 0) < TARGET;
  const byRecentMiss = (a: QMeta, b: QMeta) => (p(b.id)?.lw ?? 0) - (p(a.id)?.lw ?? 0) || (p(a.id)?.t ?? 0) - (p(b.id)?.t ?? 0);
  let list: QMeta[];
  switch (scope.kind) {
    case "section":
      list = ORDER.filter((q) => q.section === scope.value);
      break;
    case "category":
      list = ORDER.filter((q) => `${q.section}:${q.category}` === scope.value);
      break;
    case "sub":
      list = ORDER.filter((q) => subKeyOf(q) === scope.value);
      break;
    case "missed":
      // the questions whose last try is still a miss (red), in the bank's order
      list = BANK_ORDER.filter((id) => p(id)?.lw).map((id) => byIdMeta.get(id)!);
      break;
    case "bookmarked":
      list = BANK_ORDER.filter((id) => p(id)?.bm).map((id) => byIdMeta.get(id)!);
      break;
    case "harden":
      list = ORDER.filter((q) => (p(q.id)?.c ?? 0) >= TARGET && !p(q.id)?.h).sort((a, b) => (p(b.id)?.w ?? 0) - (p(a.id)?.w ?? 0));
      break;
    case "lockin":
      list = dayIds(Number(scope.value)).map((id) => byIdMeta.get(id)).filter((q): q is QMeta => !!q);
      break;
    case "custom":
      list = (scope.value ?? "").split(",").map((id) => questions.find((q) => q.id === id)).filter((q): q is QMeta => !!q);
      break;
    default:
      // the whole bank: finish what is in progress (latest misses first), then new questions in curriculum order
      list = [...ORDER.filter(inProgress).sort(byRecentMiss), ...ORDER.filter((q) => !inProgress(q))];
  }
  if (scope.kind !== "all" && scope.kind !== "missed" && scope.kind !== "bookmarked" && scope.kind !== "harden") {
    // inside a chosen set, finish started questions first
    list = [...list.filter(inProgress), ...list.filter((q) => !inProgress(q))];
  }
  const ids = list.map((q) => q.id);
  if (scope.start && ids.includes(scope.start)) return [scope.start, ...ids.filter((id) => id !== scope.start)];
  return ids;
}

/**
 * Questions from outside a set, to mix in while everything left in the set is waiting for
 * its spacing: the same topic first, then the same section, then the rest, with questions
 * already started ahead of new ones. Mastered questions are left out.
 */
export function fillersFor(scope: Scope, state: State): string[] {
  const inSet = new Set(poolFor({ ...scope, start: undefined }, state));
  const anchor = ORDER.find((q) => inSet.has(q.id));
  if (!anchor) return [];
  const p = (id: string) => state.q[id];
  const rank = (q: QMeta) => (q.section !== anchor.section ? 4 : q.category !== anchor.category ? 2 : 0) + ((p(q.id)?.n ?? 0) > 0 ? 0 : 1);
  return ORDER.filter((q) => !inSet.has(q.id) && (p(q.id)?.c ?? 0) < TARGET)
    .sort((a, b) => rank(a) - rank(b))
    .map((q) => q.id);
}

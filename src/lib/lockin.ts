import { subByKey } from "./bank";

// The 3-day lock-in plan: which patterns to drill, in order, and how many of each pattern's
// questions (every question in the bank is a hard one). Weak topics get all of their
// questions; topics that only need a refresher or the hardest versions get a couple each.

type Part = { sub: number; take?: number };
export type Day = { n: number; title: string; blurb: string; parts: Part[] };

const all = (from: number, to: number): Part[] => Array.from({ length: to - from + 1 }, (_, i) => ({ sub: from + i }));

export const DAYS: Day[] = [
  {
    n: 1,
    title: "Quadratics and polynomials",
    blurb: "The biggest gap, so it gets a full day: factoring, discriminant, sum and product, vertex form, systems with a line, polynomial zeros. Then a hard transformations and radical-model refresher.",
    parts: [...all(37, 47), { sub: 2, take: 3 }, { sub: 4 }],
  },
  {
    n: 2,
    title: "Angles, triangles, and circles",
    blurb: "Angle rules, similarity and congruence, special triangles, trig and radians, then circle equations, tangents and arcs.",
    parts: [...all(48, 56), ...all(57, 61)],
  },
  {
    n: 3,
    title: "Area and volume, then the hard refreshers",
    blurb: "Area, volume, scaling, then two of the hardest questions from each topic you said needs a refresher: algebra with many constants, hard percentages and exponentials, inequalities, linear constants, parallel and perpendicular lines, hard rates.",
    parts: [
      ...all(62, 64),
      { sub: 13, take: 2 },
      { sub: 15, take: 2 },
      { sub: 17, take: 2 },
      { sub: 18, take: 2 },
      { sub: 20, take: 2 },
      { sub: 9, take: 2 },
      { sub: 11, take: 2 },
      { sub: 24, take: 2 },
      { sub: 25, take: 2 },
      { sub: 27, take: 2 },
      { sub: 29, take: 2 },
      { sub: 32, take: 1 },
      { sub: 34, take: 2 },
      { sub: 66, take: 2 },
      { sub: 67, take: 2 },
    ],
  },
];

export function dayIds(n: number): string[] {
  const day = DAYS.find((d) => d.n === n);
  if (!day) return [];
  return day.parts.flatMap((p) => (subByKey.get(`m${p.sub}`)?.qs ?? []).slice(0, p.take));
}

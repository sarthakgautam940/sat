"use client";

import Link from "next/link";
import { useMemo } from "react";
import { subByKey } from "@/lib/bank";
import { TARGET } from "@/lib/engine";
import { DAYS, dayIds } from "@/lib/lockin";
import { scopeHref } from "@/lib/scope";
import { useHydrated, useStore } from "@/lib/store";

export function LockinView() {
  const state = useStore();
  const ready = useHydrated();
  const days = useMemo(
    () =>
      DAYS.map((d) => {
        const ids = dayIds(d.n);
        const done = ready ? ids.filter((id) => (state.q[id]?.c ?? 0) >= TARGET).length : 0;
        const patterns = d.parts.map((p) => subByKey.get(`m${p.sub}`)?.name).filter(Boolean) as string[];
        return { ...d, ids, done, patterns };
      }),
    [state, ready],
  );
  const total = days.reduce((a, d) => a + d.ids.length, 0);
  const done = days.reduce((a, d) => a + d.done, 0);
  return (
    <div>
      <h1 className="title">Lock-in</h1>
      <p className="subtitle">
        Three days, built from what you said you are weak on: {done} of {total} mastered. Each day is a session of hard questions, ordered
        as listed, with misses coming back after 2 other questions. Do the days in order.
      </p>
      {days.map((d) => (
        <section className="section" key={d.n}>
          <h2 className="h2">
            Day {d.n}: {d.title} <span className="tnum muted">{d.done} of {d.ids.length}</span>
          </h2>
          <p className="muted">{d.blurb}</p>
          <p className="muted">{d.patterns.join(", ")}.</p>
          <Link className="btn" href={scopeHref({ kind: "lockin", value: String(d.n) })}>
            {d.done ? "Continue day " : "Start day "}
            {d.n}
          </Link>
        </section>
      ))}
      <section className="section">
        <h2 className="h2">Reading and Writing drill</h2>
        <p className="muted">You are strong on comprehension and grammar intuition, so this is volume: 238 questions, mixed. Fit a block into each day.</p>
        <Link className="btn btn-ghost" href={scopeHref({ kind: "section", value: "rw" })}>
          Drill Reading and Writing
        </Link>
      </section>
    </div>
  );
}

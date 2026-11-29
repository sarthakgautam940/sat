"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { clearPaint, paint, setSpansFor, spanOfRange, spansFor, spanUnder, subscribeHighlights, type Span } from "@/lib/highlights";

// The highlighter for a question's stem (see lib/highlights.ts).
//
// Highlight mode on: with a mouse, any text selected in the stem turns into a highlight as
// soon as the button is released; on a touch screen, selecting shows a Highlight button
// (touch selections are adjusted with handles, so they can't be applied on release).
// In either mode, clicking a highlight opens a small menu to remove it, or all of them.

type At = { qid: string; span: Span; x: number; y: number };

const NONE: Span[] = [];

/** Keep a popup on screen: x centered on the point, below it (or above, near the bottom). */
function place(x: number, y: number, w = 190, h = 96) {
  const left = Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8);
  const top = y + 14 + h > window.innerHeight ? Math.max(8, y - h - 14) : y + 14;
  return { left, top };
}

export function useHighlighter(ref: RefObject<HTMLDivElement | null>, qid: string | null, on: boolean) {
  const spans = useSyncExternalStore(
    subscribeHighlights,
    () => spansFor(qid),
    () => NONE,
  );
  const [menu, setMenu] = useState<At | null>(null);
  const [pending, setPending] = useState<At | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<string>("mouse");
  // only for this question, and a pending touch selection only in highlight mode
  const openMenu = menu && menu.qid === qid ? menu : null;
  const openPending = on && pending && pending.qid === qid ? pending : null;

  // Redraw from the stored offsets after every render, so highlights follow the current DOM.
  useLayoutEffect(() => {
    paint(ref.current, spans, openMenu?.span ?? null);
  });
  useEffect(() => () => clearPaint(), []);

  // The menu closes on Escape, a press elsewhere, or scrolling.
  useEffect(() => {
    if (!openMenu) return;
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("scroll", close, true);
    };
  }, [openMenu]);

  // Touch: a selection in the stem offers a Highlight button once it settles.
  useEffect(() => {
    if (!on || !qid) return;
    let t: ReturnType<typeof setTimeout> | null = null;
    const onChange = () => {
      if (pointer.current !== "touch") return;
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        const el = ref.current;
        const sel = window.getSelection();
        if (!el || !sel || sel.rangeCount === 0 || sel.isCollapsed) return setPending(null);
        const range = sel.getRangeAt(0);
        const span = spanOfRange(el, range);
        if (!span) return setPending(null);
        const rect = range.getBoundingClientRect();
        setPending({ qid, span, x: rect.left + rect.width / 2, y: rect.bottom + 8 });
      }, 300);
    };
    document.addEventListener("selectionchange", onChange);
    return () => {
      if (t) clearTimeout(t);
      document.removeEventListener("selectionchange", onChange);
    };
  }, [on, qid, ref]);

  // Mouse: a selection that starts in the stem becomes a highlight when the button is
  // released, wherever that is (a drag can end over the answer choices).
  useEffect(() => {
    if (!on || !qid) return;
    let fromStem = false;
    const down = (e: PointerEvent) => {
      pointer.current = e.pointerType;
      fromStem = !!ref.current?.contains(e.target as Node);
    };
    const up = (e: PointerEvent) => {
      if (!fromStem || e.pointerType === "touch") return;
      fromStem = false;
      // let the browser finish the selection, then turn it into a highlight
      requestAnimationFrame(() => {
        const el = ref.current;
        const sel = window.getSelection();
        if (!el || !sel || sel.rangeCount === 0 || sel.isCollapsed) return;
        const span = spanOfRange(el, sel.getRangeAt(0));
        if (!span) return;
        setSpansFor(qid, [...spansFor(qid), span]);
        sel.removeAllRanges();
      });
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
    };
  }, [on, qid, ref]);

  const add = (span: Span) => {
    if (qid) setSpansFor(qid, [...spansFor(qid), span]);
  };

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      pointer.current = e.pointerType;
    },
    onClick: (e: React.MouseEvent) => {
      const el = ref.current;
      if (!el || !qid) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return; // making a selection, not clicking a highlight
      const hit = spanUnder(el, spans, e.clientX, e.clientY);
      if (hit) {
        setPending(null);
        setMenu({ qid, span: hit, x: e.clientX, y: e.clientY });
      }
    },
  };

  let overlay: ReactNode = null;
  if (openMenu && qid) {
    const pos = place(openMenu.x, openMenu.y);
    overlay = (
      <div ref={menuRef} className="hl-menu" role="menu" style={pos}>
        <button
          role="menuitem"
          onClick={() => {
            setSpansFor(
              qid,
              spans.filter((x) => !(x.s === openMenu.span.s && x.e === openMenu.span.e)),
            );
            setMenu(null);
          }}
        >
          Remove highlight
        </button>
        {spans.length > 1 ? (
          <button
            role="menuitem"
            onClick={() => {
              setSpansFor(qid, []);
              setMenu(null);
            }}
          >
            Remove all highlights
          </button>
        ) : null}
      </div>
    );
  } else if (openPending) {
    const pos = place(openPending.x, openPending.y - 14, 120, 44);
    overlay = (
      <button
        className="hl-add"
        style={pos}
        // keep the selection: a press here must not clear it before the click lands
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => {
          add(openPending.span);
          window.getSelection()?.removeAllRanges();
          setPending(null);
        }}
      >
        Highlight
      </button>
    );
  }

  return { handlers, overlay, count: spans.length };
}

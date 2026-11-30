"use client";

import { useEffect } from "react";
import { checkGridIn } from "@/lib/answer";
import { byId } from "@/lib/bank";
import { regradeAnswers } from "@/lib/progress";
import { getState, subscribe } from "@/lib/store";

const accepts = (id: string, response: string) => {
  const accepted = byId.get(id)?.accept;
  return !!accepted && checkGridIn(response, accepted);
};

/**
 * Checks past grid-in answers again with the current grader (see regradeAnswers): when the
 * app opens, and after any change, such as a sync bringing in answers from another device.
 */
export function Regrader() {
  useEffect(() => {
    let queued = false;
    const run = () => {
      if (queued) return;
      queued = true;
      // after the change that triggered it has finished notifying everyone
      setTimeout(() => {
        queued = false;
        regradeAnswers(getState(), accepts);
      }, 0);
    };
    run();
    return subscribe(run);
  }, []);
  return null;
}

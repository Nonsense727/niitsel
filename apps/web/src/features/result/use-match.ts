"use client";

import { useEffect, useState } from "react";
import type { Answers } from "@/features/questionnaire/answers";
import { questionnaire } from "@/features/questionnaire/content";
import { match } from "@/lib/api/gen/matching/matching";
import type { MatchRequest, MatchResponse } from "@/lib/api/gen/models";

export type MatchState =
  | { kind: "loading" }
  | { kind: "done"; result: MatchResponse }
  | { kind: "failed"; reason: "unavailable" | "changed" };

export function toRequest({ answers, importance }: Answers): MatchRequest {
  return {
    questionnaire_version: questionnaire.version,
    // A skipped question is left out: zero would mean "neutral".
    answers: Object.entries(answers).flatMap(([question, value]) =>
      value === "skipped" ? [] : [{ question, value }],
    ),
    importance,
  };
}

/** Sends the answers in the request body, once per change. Nothing is sent for null. */
export function useMatch(answers: Answers | null): [MatchState, retry: () => void] {
  const [state, setState] = useState<MatchState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` repeats the request.
  useEffect(() => {
    if (answers === null) return;
    let left = false;
    // One controller for leaving and for the time limit: AbortSignal.any is missing in Safari 16.
    const request = new AbortController();
    const timer = setTimeout(() => request.abort(), 10_000);
    setState({ kind: "loading" });
    match(toRequest(answers), { cache: "no-store", signal: request.signal })
      .then((response) => {
        if (left) return;
        if (response.status === 200) setState({ kind: "done", result: response.data });
        else
          setState({ kind: "failed", reason: response.status === 409 ? "changed" : "unavailable" });
      })
      .catch(() => {
        if (!left) setState({ kind: "failed", reason: "unavailable" });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      left = true;
      request.abort();
    };
  }, [answers, attempt]);

  return [state, () => setAttempt((count) => count + 1)];
}

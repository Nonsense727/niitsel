"use client";

import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import {
  type Answers,
  clearAnswers,
  useAnswers,
  useHydrated,
} from "@/features/questionnaire/answers";
import type { MatchResponse } from "@/lib/api/gen/models";
import { format, messages } from "@/lib/messages";
import { CandidateCard } from "./candidate-card";
import { type MatchState, useMatch } from "./use-match";

const text = messages.result;
const errors = messages.errors;
const byName = new Intl.Collator("mn");

/** The button that was pressed disappears with the result. The title of the page takes the focus. */
const focusTitle = () => document.getElementById("title")?.focus();

interface View {
  message: string;
  action?: ReactNode;
  result?: MatchResponse;
}

function describe(state: MatchState, retry: () => void): View {
  if (state.kind === "loading") return { message: text.loading };
  if (state.kind === "failed") {
    return state.reason === "changed"
      ? {
          message: errors.changed,
          action: <Button onClick={() => window.location.reload()}>{errors.reload}</Button>,
        }
      : { message: errors.unavailable, action: <Button onClick={retry}>{errors.retry}</Button> };
  }
  const { result } = state;
  if (result.status === "insufficient_answers") {
    return {
      message: format(errors.tooFew, { required: result.required, answered: result.answered }),
      action: <ButtonLink href="/asuulga">{errors.toQuestions}</ButtonLink>,
    };
  }
  return { message: format(text.ready, { count: result.candidates.length }), result };
}

export function Result() {
  const hydrated = useHydrated();
  const answers = useAnswers();
  const empty = Object.keys(answers.answers).length === 0;
  const [state, retry] = useMatch(empty ? null : answers);

  let view: View;
  if (!hydrated) view = { message: "" };
  else if (empty) {
    view = {
      message: errors.empty,
      action: <ButtonLink href="/asuulga">{messages.nav.start}</ButtonLink>,
    };
  } else {
    view = describe(state, () => {
      retry();
      focusTitle();
    });
  }
  const { message, action, result } = view;

  return (
    <>
      <div
        className={cn(
          !result && "mt-8 max-w-reading",
          action && "rounded-panel bg-white p-6 shadow-card",
        )}
      >
        {/* Always the same element: screen readers announce a change of text, not a new element. */}
        <p role="status" className={result ? "sr-only" : "text-pretty"}>
          {message}
        </p>
        {action && <div className="mt-5">{action}</div>}
      </div>
      {result && <Candidates result={result} answers={answers.answers} />}
    </>
  );
}

function Candidates({ result, answers }: { result: MatchResponse; answers: Answers["answers"] }) {
  const [order, setOrder] = useState<"match" | "name">("match");
  const candidates =
    order === "match"
      ? result.candidates
      : result.candidates.toSorted((a, b) => byName.compare(a.name, b.name));
  const tie = result.candidates.some(
    ({ percent }, index) => percent !== null && percent === result.candidates[index + 1]?.percent,
  );
  return (
    <>
      <fieldset className="mt-8 flex flex-wrap items-center gap-2">
        <legend className="contents">
          <span className="mr-2 w-full text-muted-ink sm:w-auto">{text.order}</span>
        </legend>
        {(["match", "name"] as const).map((value) => (
          <label
            key={value}
            className="scale-option relative flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-3"
          >
            <input
              type="radio"
              name="order"
              checked={order === value}
              onChange={() => setOrder(value)}
              className="scale-input"
            />
            <span>{value === "match" ? text.orderByMatch : text.orderByName}</span>
          </label>
        ))}
      </fieldset>
      <ol className="mt-5 grid grid-cols-1 gap-4">
        {candidates.map((candidate) => (
          <CandidateCard
            key={candidate.code}
            candidate={candidate}
            answered={result.answered}
            answers={answers}
          />
        ))}
      </ol>
      {tie && order === "match" && <p className="mt-4 text-sm text-muted-ink">{text.tie}</p>}
      <p className="mt-8 max-w-reading text-sm leading-normal text-pretty text-muted-ink">
        {text.disclaimer}
      </p>
      <div className="mt-4 -ml-3 flex flex-wrap">
        <ButtonLink look="quiet" className="px-3" href="/asuulga">
          {text.edit}
        </ButtonLink>
        <Button
          look="quiet"
          className="px-3"
          onClick={() => {
            clearAnswers();
            focusTitle();
          }}
        >
          {text.clear}
        </Button>
        <ButtonLink look="quiet" className="px-3" href="/argachlal">
          {messages.nav.method}
        </ButtonLink>
      </div>
    </>
  );
}

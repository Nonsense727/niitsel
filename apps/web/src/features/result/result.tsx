"use client";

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
import { useMatch } from "./use-match";

const text = messages.result;
const errors = messages.errors;
const byName = new Intl.Collator("mn");

export function Result() {
  const hydrated = useHydrated();
  const answers = useAnswers();
  if (!hydrated) return <Loading />;
  if (Object.keys(answers.answers).length === 0) {
    return (
      <Notice text={errors.empty}>
        <ButtonLink href="/asuulga">{messages.nav.start}</ButtonLink>
      </Notice>
    );
  }
  return <Matched answers={answers} />;
}

function Matched({ answers }: { answers: Answers }) {
  const [state, retry] = useMatch(answers);
  if (state.kind === "loading") return <Loading />;
  if (state.kind === "failed") {
    return state.reason === "changed" ? (
      <Notice text={errors.changed}>
        <Button onClick={() => window.location.reload()}>{errors.reload}</Button>
      </Notice>
    ) : (
      <Notice text={errors.unavailable}>
        <Button onClick={retry}>{errors.retry}</Button>
      </Notice>
    );
  }
  const { result } = state;
  if (result.status === "insufficient_answers") {
    return (
      <Notice
        text={format(errors.tooFew, { required: result.required, answered: result.answered })}
      >
        <ButtonLink href="/asuulga">{errors.toQuestions}</ButtonLink>
      </Notice>
    );
  }
  return <Candidates result={result} answers={answers.answers} />;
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
        <legend className="float-left mr-2 text-muted-ink">{text.order}</legend>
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
      <ol className="mt-5 grid gap-4">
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
      <div className="mt-4 -ml-5 flex flex-wrap">
        <ButtonLink look="quiet" href="/asuulga">
          {text.edit}
        </ButtonLink>
        <Button look="quiet" onClick={clearAnswers}>
          {text.clear}
        </Button>
        <ButtonLink look="quiet" href="/argachlal">
          {messages.nav.method}
        </ButtonLink>
      </div>
    </>
  );
}

function Loading() {
  return (
    <p role="status" className="mt-10 text-muted-ink">
      {text.loading}
    </p>
  );
}

function Notice({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="mt-8 max-w-reading rounded-panel bg-white p-6 shadow-card">
      <p role="status" className="text-pretty">
        {text}
      </p>
      <div className="mt-5">{children}</div>
    </div>
  );
}

"use client";

import { cn } from "cn";
import Link from "next/link";
import { useState, ViewTransition } from "react";
import { Button, ButtonLink } from "@/components/button";
import { FivePoint } from "@/components/five-point";
import { type Answers, firstOpen, setAnswer, useAnswers } from "@/features/questionnaire/answers";
import { questionnaire, topicName } from "@/features/questionnaire/content";
import { QuestionCard } from "@/features/questionnaire/question-card";
import { format, messages } from "@/lib/messages";

const HERO = 3;
const questions = questionnaire.questions.slice(0, HERO);

/** The real questionnaire, not a picture of it: the first three questions, answered in place. */
export function HeroCard() {
  const { answers } = useAnswers();
  const [moved, setMoved] = useState<number | null>(null);
  const position = moved ?? Math.min(firstOpen(answers), HERO);
  const question = questions[position];

  return (
    <ViewTransition name="question-card" share="morph" default="none">
      {/* The height stays the same after the last question, so the page does not jump. */}
      <div className="flex flex-col rounded-panel bg-white p-5 shadow-hero sm:p-7 lg:min-h-[27rem]">
        {question ? (
          <QuestionCard
            key={question.code}
            question={question}
            progress={format(messages.question.progress, { current: position + 1, total: HERO })}
            answer={answers[question.code]}
            focusOnMount={moved !== null}
            onAnswer={(value) => {
              setMoved(position);
              setAnswer(question.code, value);
            }}
            onSkip={() => {
              setAnswer(question.code, "skipped");
              setMoved(position + 1);
            }}
            onNext={() => setMoved(position + 1)}
            onBack={position > 0 ? () => setMoved(position - 1) : undefined}
          />
        ) : (
          <Ready answers={answers} onBack={() => setMoved(HERO - 1)} focus={moved !== null} />
        )}
        <noscript>
          <p className="mt-4 border-t border-line pt-4 text-sm">
            {messages.question.noScript}{" "}
            <Link href="/argachlal" className="text-link">
              {messages.nav.method}
            </Link>
          </p>
        </noscript>
      </div>
    </ViewTransition>
  );
}

interface ReadyProps {
  answers: Answers["answers"];
  onBack: () => void;
  focus: boolean;
}

/** The first answers as points on the line, and the way to the other questions. */
function Ready({ answers, onBack, focus }: ReadyProps) {
  const text = messages.hero;
  const answered = Object.values(answers).filter((answer) => answer !== "skipped").length;
  const left = questionnaire.questions.length - Object.keys(answers).length;
  return (
    <div
      role="status"
      tabIndex={-1}
      ref={(element) => {
        if (focus) element?.focus({ preventScroll: true });
      }}
      className={cn("my-auto outline-none", focus && "animate-question-in")}
    >
      <p className="font-display text-heading font-bold">
        {answered > 0 ? format(text.ready, { count: answered }) : text.readyNone}
      </p>
      <dl className="mt-5 grid gap-4">
        {questions.map(({ code, topic }) => {
          const answer = answers[code];
          return (
            <div key={code} className="grid gap-2 sm:grid-cols-2 sm:items-center sm:gap-6">
              <dt className="text-sm leading-snug text-muted-ink">{topicName(topic)}</dt>
              <dd className="text-sm">
                {typeof answer === "number" ? (
                  <>
                    <span className="sr-only">{messages.scale[`${answer}`]}</span>
                    <FivePoint you={answer} youLabel="" candidate={null} className="h-6" />
                  </>
                ) : (
                  messages.question.skippedShort
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-5 text-sm text-muted-ink">
        {left > 0 ? format(text.remaining, { count: left }) : text.complete}
      </p>
      <div className="mt-5 flex items-center">
        <Button look="quiet" className="-ml-3 px-3" onClick={onBack}>
          {messages.question.back}
        </Button>
        <ButtonLink href={left > 0 ? "/asuulga" : "/ur-dun"} className="ml-auto">
          {left > 0 ? messages.question.continue : messages.importance.submit}
        </ButtonLink>
      </div>
    </div>
  );
}

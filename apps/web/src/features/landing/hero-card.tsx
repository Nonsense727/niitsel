"use client";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { FivePoint } from "@/components/five-point";
import { NoScript } from "@/components/no-script";
import {
  type Answers,
  coverage,
  firstOpen,
  setAnswer,
  useAnswers,
} from "@/features/questionnaire/answers";
import { questionnaire, topicName } from "@/features/questionnaire/content";
import { Panel } from "@/features/questionnaire/panel";
import { QuestionCard } from "@/features/questionnaire/question-card";
import { format, messages } from "@/lib/messages";

const HERO = 3;
const questions = questionnaire.questions.slice(0, HERO);

/** The real questionnaire, not a picture of it: the first three questions, answered in place. */
export function HeroCard() {
  const { answers } = useAnswers();
  const [moved, setMoved] = useState<number | null>(null);
  const position = Math.min(moved ?? HERO, firstOpen(answers), HERO);
  const question = questions[position];

  return (
    // The height stays the same after the last question, so the page does not jump.
    <Panel className="flex flex-col sm:p-7 lg:min-h-[27rem]">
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
      <NoScript />
    </Panel>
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
  const { answered, enough } = coverage(answers);
  const left = questionnaire.questions.length - Object.keys(answers).length;
  const done = left === 0 && enough;
  const heading = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (focus) heading.current?.focus();
  }, [focus]);
  return (
    <div className={cn("my-auto", focus && "animate-question-in")}>
      <p ref={heading} tabIndex={-1} className="font-display text-heading font-bold outline-none">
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
        <ButtonLink href={done ? "/ur-dun" : "/asuulga"} className="ml-auto">
          {done ? messages.importance.submit : messages.question.continue}
        </ButtonLink>
      </div>
    </div>
  );
}

"use client";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { NoScript } from "@/components/no-script";
import {
  type Answer,
  type Answers,
  coverage,
  firstOpen,
  setAnswer,
  useAnswers,
  VALUES,
} from "@/features/questionnaire/answers";
import { questionnaire } from "@/features/questionnaire/content";
import { OneClick } from "@/features/questionnaire/one-click";
import { QuestionCard, SCALE } from "@/features/questionnaire/question-card";
import { format, messages } from "@/lib/messages";

const HERO = 3;
const questions = questionnaire.questions.slice(0, HERO);
/** One place with its answer. On the large line: the statement, the mark and the word in rows. */
const ANSWER =
  "relative flex min-h-9 items-center gap-3 px-3 py-1.5 leading-tight @min-[26rem]:flex-col @min-[26rem]:justify-start @min-[26rem]:gap-2 @min-[26rem]:px-1 @min-[26rem]:pt-4 @min-[26rem]:text-center @min-[26rem]:text-micro @min-[56rem]:row-span-3 @min-[56rem]:grid @min-[56rem]:grid-cols-1 @min-[56rem]:grid-rows-subgrid @min-[56rem]:justify-items-center @min-[56rem]:gap-2.5 @min-[56rem]:px-2 @min-[56rem]:py-0 @min-[56rem]:text-base";

/** The real questionnaire, not a picture of it: the first three questions, answered in place. */
export function HeroCard() {
  const { answers } = useAnswers();
  const [moved, setMoved] = useState<number | null>(null);
  const position = Math.min(moved ?? HERO, firstOpen(answers), HERO);
  const question = questions[position];

  return (
    // No frame: here the line belongs to the page. The usual height after the last question is
    // reserved from the start, so the page does not jump.
    <OneClick className="flex flex-col lg:min-h-[25rem]">
      {question ? (
        <QuestionCard
          key={question.code}
          question={question}
          progress={format(messages.question.progress, {
            current: position + 1,
            total: questionnaire.questions.length,
          })}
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
    </OneClick>
  );
}

interface ReadyProps {
  answers: Answers["answers"];
  onBack: () => void;
  focus: boolean;
}

/** The first answers, all on the line they were given on, and the way to the other questions. */
function Ready({ answers, onBack, focus }: ReadyProps) {
  const text = messages.hero;
  const { answered, enough } = coverage(answers);
  const left = questionnaire.questions.length - Object.keys(answers).length;
  const done = left === 0 && enough;
  const heading = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!focus) return;
    heading.current?.focus({ preventScroll: true });
    // The whole block, with the button that leads on.
    heading.current?.parentElement?.scrollIntoView({ block: "nearest" });
  }, [focus]);
  return (
    <div className={cn("@container my-auto", focus && "animate-question-in")}>
      <p
        ref={heading}
        tabIndex={-1}
        className="font-display text-heading font-bold outline-none lg:text-subtitle"
      >
        {answered > 0 ? format(text.ready, { count: answered }) : text.readyNone}
      </p>
      <AnswerLine answers={answers} />
      <p className="mt-5 text-sm text-muted-ink">
        {left > 0 ? format(text.remaining, { count: left }) : text.complete}
      </p>
      <div className="mt-5 flex flex-wrap-reverse items-center gap-y-2">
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

/** The first statements, whole, at the places that the visitor chose. */
function AnswerLine({ answers }: { answers: Answers["answers"] }) {
  const statementsAt = (answer: Answer) =>
    questions.filter(({ code }) => answers[code] === answer).map(({ text }) => text);
  const skipped = statementsAt("skipped");
  return (
    <>
      {Object.keys(answers).length > HERO && (
        <p className="mt-2 text-sm">{format(messages.hero.first, { count: HERO })}</p>
      )}
      <ul className={cn("scale answers mt-4", SCALE)}>
        {VALUES.map((value) => {
          const statements = statementsAt(value);
          const word = messages.scale[`${value}`];
          return statements.length === 0 ? (
            // A dot and not a circle: nothing can be chosen here any more.
            <li key={value} aria-hidden="true" className={cn("scale-option", ANSWER)}>
              <span className="mark mark-dot" />
              <span className="text-muted-ink @min-[56rem]:row-start-3">{word}</span>
            </li>
          ) : (
            <li key={value} className={cn("scale-option", ANSWER)}>
              <span className="mark mark-you" />
              <span className="grid gap-1 @min-[56rem]:contents">
                <span className="font-semibold @min-[56rem]:row-start-3">{word}</span>
                <span className="grid gap-1.5 text-sm leading-tight @min-[26rem]:text-micro @min-[56rem]:row-start-1 @min-[56rem]:self-end @min-[56rem]:text-sm @min-[56rem]:leading-tight">
                  {statements.map((statement) => (
                    <span key={statement}>{statement}</span>
                  ))}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {skipped.length > 0 && (
        <div className="mt-3 grid gap-1.5 text-sm leading-tight">
          <p className="font-semibold">{messages.question.skippedShort}</p>
          {skipped.map((statement) => (
            <p key={statement}>{statement}</p>
          ))}
        </div>
      )}
    </>
  );
}

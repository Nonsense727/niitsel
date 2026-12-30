"use client";

import { cn } from "cn";
import { type CSSProperties, useEffect, useRef, useState } from "react";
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
import { Panel } from "@/features/questionnaire/panel";
import { PLACE, QuestionCard, SCALE } from "@/features/questionnaire/question-card";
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
    // No frame: here the line belongs to the page. The height stays the same after the last
    // question, so the page does not jump.
    <Panel className="flex flex-col rounded-none bg-transparent p-0 shadow-none lg:min-h-[25rem]">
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
    </Panel>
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
    heading.current?.scrollIntoView({ block: "nearest" });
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

/** The first statements at the places that the visitor chose. */
function AnswerLine({ answers }: { answers: Answers["answers"] }) {
  const statementsAt = (answer: Answer) =>
    questions.filter(({ code }) => answers[code] === answer).map(({ text }) => text);
  const skipped = statementsAt("skipped");
  const places = VALUES.map((value) => ({ value, statements: statementsAt(value) }));
  // On the large line the statements stand above it, three rows of text for each.
  const rows = Math.max(1, ...places.map(({ statements }) => statements.length));
  return (
    <>
      <ul
        className={cn("scale mt-4 @min-[56rem]:mt-(--statements)", SCALE)}
        style={{ "--statements": `${rows * 3.5 + 0.5}rem` } as CSSProperties}
      >
        {places.map(({ value, statements }) =>
          statements.length === 0 ? (
            // A dot and not a circle: nothing can be chosen here any more.
            <li key={value} aria-hidden="true" className={cn("scale-option", PLACE, "min-h-9")}>
              <span className="mark mark-dot" />
              <span className="text-muted-ink">{messages.scale[`${value}`]}</span>
            </li>
          ) : (
            <li key={value} className={cn("scale-option py-1.5", PLACE)}>
              <span className="mark mark-you" />
              <span className="grid gap-1">
                <span className="font-semibold">{messages.scale[`${value}`]}</span>
                <span className="grid gap-1 text-sm leading-tight @min-[26rem]:text-micro @min-[56rem]:absolute @min-[56rem]:inset-x-2 @min-[56rem]:bottom-[calc(100%-0.5rem)] @min-[56rem]:text-sm @min-[56rem]:leading-tight">
                  {statements.map((statement) => (
                    <span key={statement} className="line-clamp-2 @min-[26rem]:line-clamp-3">
                      {statement}
                    </span>
                  ))}
                </span>
              </span>
            </li>
          ),
        )}
      </ul>
      {skipped.length > 0 && (
        <div className="mt-3 grid gap-1 text-sm leading-tight">
          <p className="font-semibold">{messages.question.skippedShort}</p>
          {skipped.map((statement) => (
            <p key={statement} className="line-clamp-2">
              {statement}
            </p>
          ))}
        </div>
      )}
    </>
  );
}

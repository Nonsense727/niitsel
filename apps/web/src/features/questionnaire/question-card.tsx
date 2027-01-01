"use client";

import { cn } from "cn";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/button";
import type { Question } from "@/lib/api/gen/models";
import { messages } from "@/lib/messages";
import { type Answer, type StanceValue, VALUES } from "./answers";

const text = messages.question;

/** The five places: a list on a phone, side by side in a card, and as large as the page allows. */
export const SCALE = "grid gap-1 @min-[26rem]:grid-cols-5 @min-[26rem]:gap-0";
export const PLACE =
  "relative flex min-h-12 items-center gap-3 rounded-control px-3 leading-tight @min-[26rem]:min-h-24 @min-[26rem]:flex-col @min-[26rem]:justify-start @min-[26rem]:gap-2 @min-[26rem]:px-1 @min-[26rem]:pt-4 @min-[26rem]:text-center @min-[26rem]:text-micro @min-[56rem]:min-h-28 @min-[56rem]:gap-4 @min-[56rem]:text-base";

interface Props {
  question: Question;
  /** Left out where the question stands alone. */
  topic?: string;
  progress: string;
  answer: Answer | undefined;
  /** Moves the focus to the question, for people who do not see that it changed. */
  focusOnMount?: boolean;
  nextLabel?: string;
  onAnswer: (value: StanceValue) => void;
  onSkip: () => void;
  onNext: () => void;
  onBack?: (() => void) | undefined;
}

/** One statement with five native radio buttons. Give it `key={question.code}`. */
export function QuestionCard(props: Props) {
  const { question, answer, focusOnMount = false, onAnswer } = props;
  const id = useId();
  const fieldset = useRef<HTMLFieldSetElement>(null);
  // Read once: the card must not take the focus away from a visitor who is choosing an answer.
  const [takesFocus] = useState(focusOnMount);
  const [reminder, setReminder] = useState(false);
  const missing = reminder && typeof answer !== "number";

  useEffect(() => {
    if (!takesFocus) return;
    fieldset.current?.focus({ preventScroll: true });
    // On a short screen the start of the new question is above the edge.
    fieldset.current?.form?.firstElementChild?.scrollIntoView({ block: "nearest" });
  }, [takesFocus]);

  // On a slow connection the visitor can choose before React is ready. Keep that answer.
  useEffect(() => {
    const chosen = fieldset.current?.querySelector<HTMLInputElement>("input:checked")?.value;
    const value = VALUES.find((option) => `${option}` === chosen);
    if (value !== undefined && value !== answer) onAnswer(value);
  }, [answer, onAnswer]);

  return (
    // method="dialog" outside a dialog submits nowhere. Without it, pressing the button before
    // JavaScript is ready would put the answer into the address.
    // autoComplete="off": after a restart or Back the browser would put the last chosen button back
    // into the static page, which always shows the first question, and the effect above would save
    // it as the answer to that one.
    <form
      method="dialog"
      autoComplete="off"
      className="@container relative"
      onSubmit={(event) => {
        event.preventDefault();
        if (typeof answer === "number") props.onNext();
        else setReminder(true);
      }}
    >
      <p className="text-micro font-semibold text-muted-ink @min-[56rem]:absolute @min-[56rem]:top-2.5 @min-[56rem]:right-0">
        {props.progress}
      </p>
      <fieldset
        ref={fieldset}
        tabIndex={-1}
        aria-describedby={missing ? `${id}-reminder` : undefined}
        className={takesFocus ? "animate-question-in outline-none" : "outline-none"}
      >
        <legend className="contents">
          {props.topic && (
            <span className="mt-3 block text-sm text-muted-ink sm:mt-5">{props.topic}</span>
          )}
          <span className="mt-1 flex min-h-[5.4em] max-w-[52rem] items-start font-display text-heading font-bold sm:min-h-[4.05em] @min-[56rem]:min-h-[2.5em] @min-[56rem]:max-w-[min(52rem,100%-7rem)] @min-[56rem]:text-subtitle">
            {question.text}
          </span>
        </legend>
        <div className={cn("scale mt-3 sm:mt-5 @min-[56rem]:mt-9", SCALE)}>
          {VALUES.map((value) => (
            <label
              key={value}
              data-you={messages.result.you}
              className={cn("scale-option cursor-pointer", PLACE)}
            >
              <input
                type="radio"
                name="stance"
                value={value}
                checked={answer === value}
                onChange={() => onAnswer(value)}
                className="scale-input"
              />
              <span>{messages.scale[`${value}`]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p id={`${id}-reminder`} role="status" className="mt-3 min-h-6 text-sm text-notice">
        {missing && text.chooseOrSkip}
        {answer === "skipped" && !missing && text.skipped}
      </p>
      {/* With large text the main button gets a row of its own, above the two quiet ones. */}
      <div className="mt-2 flex flex-wrap-reverse items-center gap-x-1 gap-y-2">
        {props.onBack && (
          <Button look="quiet" className="-ml-3 px-3" onClick={props.onBack}>
            {text.back}
          </Button>
        )}
        <Button
          look="quiet"
          className={cn(!props.onBack && "-ml-3", "px-3 @min-[56rem]:ml-auto")}
          onClick={props.onSkip}
        >
          {text.skip}
        </Button>
        {/* Filled as soon as there is an answer to go on with. */}
        <Button
          type="submit"
          look={typeof answer === "number" ? "primary" : "outline"}
          className="ml-auto @min-[56rem]:ml-3"
        >
          {props.nextLabel ?? text.next}
        </Button>
      </div>
    </form>
  );
}

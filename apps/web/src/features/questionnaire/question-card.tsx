"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/button";
import type { Question } from "@/lib/api/gen/models";
import { messages } from "@/lib/messages";
import { type Answer, type StanceValue, VALUES } from "./answers";
import { topicName } from "./content";

const text = messages.question;

interface Props {
  question: Question;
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
      className="@container"
      onSubmit={(event) => {
        event.preventDefault();
        if (typeof answer === "number") props.onNext();
        else setReminder(true);
      }}
    >
      <p className="text-micro font-semibold text-muted-ink">{props.progress}</p>
      <fieldset
        ref={fieldset}
        tabIndex={-1}
        aria-describedby={missing ? `${id}-reminder` : undefined}
        className={takesFocus ? "animate-question-in outline-none" : "outline-none"}
      >
        <legend className="contents">
          <span className="mt-3 block text-sm text-muted-ink sm:mt-5">
            {topicName(question.topic)}
          </span>
          <span className="mt-1 flex min-h-[4.05em] items-start font-display text-heading font-bold">
            {question.text}
          </span>
        </legend>
        <div className="scale mt-3 grid gap-1 sm:mt-5 @min-[26rem]:grid-cols-5 @min-[26rem]:gap-0">
          {VALUES.map((value) => (
            <label
              key={value}
              className="scale-option relative flex min-h-12 cursor-pointer items-center gap-3 rounded-control px-3 leading-tight @min-[26rem]:min-h-28 @min-[26rem]:flex-col @min-[26rem]:justify-start @min-[26rem]:gap-2 @min-[26rem]:px-1 @min-[26rem]:pt-4 @min-[26rem]:text-center @min-[26rem]:text-micro"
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
      <div className="mt-2 flex items-center gap-1">
        {props.onBack && (
          <Button look="quiet" className="-ml-3 px-3" onClick={props.onBack}>
            {text.back}
          </Button>
        )}
        <Button
          look="quiet"
          className={props.onBack ? "px-3" : "-ml-3 px-3"}
          onClick={props.onSkip}
        >
          {text.skip}
        </Button>
        <Button type="submit" className="ml-auto">
          {props.nextLabel ?? text.next}
        </Button>
      </div>
    </form>
  );
}

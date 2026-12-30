"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button } from "@/components/button";
import { format, messages } from "@/lib/messages";
import { type Answer, type Answers, coverage, LEVELS, setImportance } from "./answers";
import { questionnaire } from "./content";

const text = messages.importance;

function answerText(answer: Answer | undefined): string {
  if (answer === undefined) return messages.question.unanswered;
  return answer === "skipped" ? messages.question.skippedShort : messages.scale[`${answer}`];
}

interface Props extends Answers {
  /** The visitor comes back from changing an answer in the list. */
  listOpen: boolean;
  onBack: () => void;
  onEdit: (position: number) => void;
  onDone: () => void;
}

/** After the questions: the importance of the topics, and a list to check and change answers. */
export function LastStep({ answers, importance, listOpen, onBack, onEdit, onDone }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const { answered, required, enough } = coverage(answers);

  return (
    <form
      method="dialog"
      onSubmit={(event) => {
        event.preventDefault();
        onDone();
      }}
    >
      <h2 ref={heading} tabIndex={-1} className="text-heading outline-none">
        {text.title}
      </h2>
      <p className="mt-2 text-muted-ink">{text.help}</p>
      <div className="mt-4 divide-y divide-line">
        {questionnaire.topics.map((topic) => (
          <fieldset
            key={topic.code}
            className="grid grid-cols-1 gap-x-6 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_20rem] sm:items-center"
          >
            <legend className="contents">
              <span className="leading-snug font-semibold">{topic.name}</span>
            </legend>
            <div className="-ml-3 flex flex-wrap sm:ml-0 sm:grid sm:grid-cols-3 sm:gap-2">
              {LEVELS.map((level) => (
                <label
                  key={level}
                  className="scale-option relative flex min-h-12 cursor-pointer items-center gap-2 rounded-control px-3"
                >
                  <input
                    type="radio"
                    name={topic.code}
                    value={level}
                    checked={(importance[topic.code] ?? "normal") === level}
                    onChange={() => setImportance(topic.code, level)}
                    className="scale-input"
                  />
                  <span>{text[level]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      {!enough && (
        <p className="pb-4 text-notice">{format(messages.errors.tooFew, { answered, required })}</p>
      )}
      <details open={listOpen || !enough} className="border-y border-line">
        <summary className="disclosure font-semibold">{text.review}</summary>
        <ol className="-mx-3 pb-3">
          {questionnaire.questions.map((question, position) => (
            <li key={question.code}>
              <button
                type="button"
                onClick={() => onEdit(position)}
                className="block w-full cursor-pointer rounded-control px-3 py-2.5 text-left hover:bg-surface"
              >
                <span className="block text-sm leading-snug">{question.text}</span>
                <span className="mt-0.5 block text-sm font-semibold">
                  {answerText(answers[question.code])}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </details>
      <p className="mt-5 text-sm text-muted-ink">
        {text.sending}{" "}
        <Link href="/nuutslal" className="text-link">
          {messages.nav.privacy}
        </Link>
      </p>
      <div className="mt-4 flex items-center">
        <Button look="quiet" className="-ml-3 px-3" onClick={onBack}>
          {messages.question.back}
        </Button>
        <Button type="submit" className="ml-auto">
          {text.submit}
        </Button>
      </div>
    </form>
  );
}

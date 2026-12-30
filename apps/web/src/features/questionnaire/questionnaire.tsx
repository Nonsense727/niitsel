"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { format, messages } from "@/lib/messages";
import { type Answer, firstOpen, setAnswer, useAnswers } from "./answers";
import { questionnaire, topicName } from "./content";
import { LastStep } from "./last-step";
import { OneClick } from "./one-click";
import { QuestionCard } from "./question-card";

const { questions } = questionnaire;
const LAST = questions.length;

/** All questions one by one, then the importance of the topics. */
export function Questionnaire() {
  const router = useRouter();
  const { answers, importance } = useAnswers();
  // Until the visitor moves, the position follows the stored answers.
  const [moved, setMoved] = useState<number | null>(null);
  // Changing one answer from the list at the end leads back to that list.
  const [editing, setEditing] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  // Nobody can be past the first open question. This also leads back to the start after deleting.
  const position = Math.min(moved ?? LAST, firstOpen(answers));
  const question = questions[position];
  const carried = moved === null && position > 0 && position < LAST;

  function go(to: number) {
    setEditing(false);
    setMoved(to);
  }

  function answer(value: Answer) {
    if (!question) return;
    setMoved(position);
    setAnswer(question.code, value);
  }

  return (
    <>
      <OneClick className="rounded-panel bg-white p-5 shadow-hero sm:p-8">
        <div
          role="progressbar"
          aria-label={messages.question.progressLabel}
          aria-valuemin={0}
          aria-valuemax={LAST}
          aria-valuenow={position}
          className="mb-5 h-1 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full origin-left bg-ink transition-transform duration-180 ease-calm"
            style={{ transform: `scaleX(${position / LAST})` }}
          />
        </div>
        {question ? (
          <QuestionCard
            key={question.code}
            question={question}
            topic={topicName(question.topic)}
            progress={format(messages.question.progress, { current: position + 1, total: LAST })}
            answer={answers[question.code]}
            focusOnMount={moved !== null}
            nextLabel={editing ? messages.question.done : messages.question.next}
            onAnswer={answer}
            onSkip={() => {
              answer("skipped");
              go(editing ? LAST : position + 1);
            }}
            onNext={() => go(editing ? LAST : position + 1)}
            onBack={position > 0 && !editing ? () => go(position - 1) : undefined}
          />
        ) : (
          <LastStep
            answers={answers}
            importance={importance}
            onBack={() => go(LAST - 1)}
            listOpen={listOpen}
            onEdit={(to) => {
              setListOpen(true);
              setEditing(true);
              setMoved(to);
            }}
            onDone={() => router.push("/ur-dun")}
          />
        )}
        {carried && (
          <p className="mt-4 border-t border-line pt-4 text-sm text-muted-ink">
            {messages.question.carried}
          </p>
        )}
      </OneClick>
      {question && <p className="mt-6 px-1 text-sm text-muted-ink">{messages.scale.help}</p>}
    </>
  );
}

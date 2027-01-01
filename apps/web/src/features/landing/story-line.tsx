"use client";

import type { CSSProperties } from "react";
import { FivePoint } from "@/components/five-point";
import { useAnswers, VALUES } from "@/features/questionnaire/answers";
import { questionnaire } from "@/features/questionnaire/content";
import { format, messages } from "@/lib/messages";

const text = messages.story;
const CANDIDATE = 1;
const question = questionnaire.questions.find(({ code }) => code === "university-funding");
/** Agreement on one question for a gap of 0 to 4, as in docs/methodology.md. */
const AGREEMENT = [100, 75, 50, 25, 0];

/**
 * The line of the first question again, with its places in the same five columns. It holds the
 * visitor's own answer, or an example when there is none.
 */
export function StoryLine() {
  const { answers } = useAnswers();
  const own = question && answers[question.code];
  const you = typeof own === "number" ? own : 2;
  const gap = Math.abs(you - CANDIDATE);
  /** The middle of the piece of tape, on a line from 0 to 1. */
  const middle = ((you + CANDIDATE) / 2 + 2) / 4;
  return (
    <div className="story-dock" aria-hidden="true">
      <div data-part="plumb" className="graphic fill" />
      <FivePoint
        you={you}
        candidate={CANDIDATE}
        youLabel={typeof own === "number" ? text.you : text.exampleAnswer}
        candidateLabel={text.candidate}
        large
        className="stage:mx-[10%]"
      />
      {/* All five words where there is room for them, otherwise the two ends. */}
      <div className="mt-3 hidden grid-cols-5 text-center stage:grid">
        {VALUES.map((value) => (
          <span key={value}>{messages.scale[`${value}`]}</span>
        ))}
      </div>
      <p className="flex justify-between text-micro text-muted-ink stage:hidden">
        <span>{messages.scale["-2"]}</span>
        <span>{messages.scale["2"]}</span>
      </p>
      {/* What the visitor has answered. The sentence of the candidate is a different one. */}
      <p data-part="question">
        <span className="font-semibold">{text.question}</span> {question?.text}
      </p>
      <p
        data-part="agreement"
        data-step="4"
        className="font-display font-bold"
        style={{ "--middle": middle } as CSSProperties}
      >
        {format(text.gap, { gap, percent: AGREEMENT[gap] ?? 0 })}
      </p>
    </div>
  );
}

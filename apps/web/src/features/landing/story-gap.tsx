"use client";

import { FivePoint } from "@/components/five-point";
import { useAnswers } from "@/features/questionnaire/answers";
import { format, messages } from "@/lib/messages";

const text = messages.story;
const CANDIDATE = 1;
/** Agreement on one question for a gap of 0 to 4, as in docs/methodology.md. */
const AGREEMENT = [100, 75, 50, 25, 0];

/** The visitor's own answer to the first question, or an example when there is none. */
export function StoryGap() {
  const { answers } = useAnswers();
  const own = answers["university-funding"];
  const you = typeof own === "number" ? own : 2;
  const gap = Math.abs(you - CANDIDATE);
  return (
    <div data-part="gap" className="px-6 pt-3 pb-5">
      <FivePoint
        you={you}
        candidate={CANDIDATE}
        youLabel={typeof own === "number" ? text.you : text.exampleAnswer}
        candidateLabel={text.candidate}
        className="mx-3"
      />
      <p data-part="agreement" className="mt-1 text-sm">
        {format(text.gap, { gap, percent: AGREEMENT[gap] ?? 0 })}
      </p>
    </div>
  );
}

import { FivePoint } from "@/components/five-point";
import type { Answers, StanceValue } from "@/features/questionnaire/answers";
import { questionnaire, topicName } from "@/features/questionnaire/content";
import type { CandidateResult, QuestionResult } from "@/lib/api/gen/models";
import { format, messages } from "@/lib/messages";

const text = messages.result;
const statement = new Map(questionnaire.questions.map(({ code, text }) => [code, text]));
const level = (value: StanceValue) => messages.scale[`${value}`];

interface Props {
  candidate: CandidateResult;
  answered: number;
  answers: Answers["answers"];
}

/** The same fields, size and order for everyone (docs/design.md). */
export function CandidateCard({ candidate, answered, answers }: Props) {
  return (
    <li className="rounded-panel bg-white p-5 shadow-card sm:p-7">
      <article aria-label={candidate.name}>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-[12rem_minmax(0,1fr)_7rem] sm:items-center">
          <div>
            <h2 className="text-heading">{candidate.name}</h2>
            <p className="text-sm text-muted-ink">{candidate.party ?? text.independent}</p>
          </div>
          <div className="order-last sm:order-none">
            <MatchLine percent={candidate.percent} />
            <p className="mt-2 text-sm text-muted-ink">
              {format(text.compared, { compared: candidate.compared, answered })}
              {candidate.few_compared && `. ${text.few}`}
            </p>
          </div>
          <p className="font-display text-[1.75rem] leading-none font-bold tabular-nums sm:text-right">
            {candidate.percent === null ? (
              <span className="block font-sans text-base leading-tight font-semibold text-muted-ink">
                {text.noPercent}
              </span>
            ) : (
              <span
                role="img"
                aria-label={format(text.percentLabel, { percent: candidate.percent })}
              >
                {candidate.percent}%
              </span>
            )}
          </p>
        </div>

        <p className="mt-5 border-t border-line pt-5 text-pretty">{explain(candidate)}</p>
        {candidate.missing_important_topics.map((topic) => (
          <p key={topic} className="mt-2 text-sm text-pretty text-muted-ink">
            {format(text.missingImportant, { topic: topicName(topic) })}
          </p>
        ))}

        <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
          {candidate.topics.map((topic) => (
            // The value stays beside the topic, and takes a row of its own only when there is no
            // room for the longest word of both.
            <div key={topic.topic} className="flex flex-wrap items-baseline gap-x-4">
              <dt className="min-w-min flex-1 text-sm leading-snug">{topicName(topic.topic)}</dt>
              {topic.percent === null ? (
                <dd className="ml-auto text-right text-sm leading-snug text-muted-ink">
                  {topic.compared === 0 ? text.topicNotCompared : text.topicNoPercent}
                </dd>
              ) : (
                <dd className="ml-auto text-sm font-semibold tabular-nums">{topic.percent}%</dd>
              )}
            </div>
          ))}
        </dl>

        <details className="mt-4 border-t border-line pt-1">
          <summary className="disclosure font-semibold">{text.details}</summary>
          <ol className="divide-y divide-line">
            {candidate.questions.map((question) => (
              <QuestionDetail
                key={question.question}
                result={question}
                yours={answers[question.question]}
              />
            ))}
          </ol>
        </details>
      </article>
    </li>
  );
}

function explain({ percent, closest_topics, farthest_topics }: CandidateResult): string {
  if (percent === null) return text.noPercentText;
  if (closest_topics.length === 0) return text.explanationEqual;
  return format(text.explanation, {
    closest: namesOf(closest_topics),
    farthest: namesOf(farthest_topics),
  });
}

function namesOf(topics: string[]): string {
  return topics.map((topic) => format(text.topicName, { topic: topicName(topic) })).join(", ");
}

/** A dot on the same line for everyone. Never a filled bar: a bar reads as a race. */
function MatchLine({ percent }: { percent: string | null }) {
  return (
    <div aria-hidden="true" className="graphic relative mx-2.5 h-5">
      <div
        className={
          percent === null
            ? "absolute inset-x-0 top-1/2 border-t-2 border-dashed border-control/70"
            : "fill absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-control/45"
        }
      />
      {percent !== null && (
        <div
          className="mark mark-candidate absolute top-1/2 -translate-1/2 [--mark:1.25rem]"
          style={{ left: `${percent}%` }}
        />
      )}
    </div>
  );
}

function QuestionDetail({
  result: { question, stance },
  yours,
}: {
  result: QuestionResult;
  yours: Answers["answers"][string] | undefined;
}) {
  const you = typeof yours === "number" ? yours : null;
  return (
    <li className="grid gap-x-8 gap-y-3 py-5 md:grid-cols-[minmax(0,1fr)_17rem]">
      <div>
        <p className="leading-snug font-semibold text-pretty">{statement.get(question)}</p>
        <p className="mt-2 text-sm">
          {you === null ? text.skipped : format(text.yourAnswer, { answer: level(you) })}
        </p>
        {stance === null ? (
          <p className="mt-1 text-sm text-muted-ink">{text.noStance}</p>
        ) : (
          <>
            <p className="mt-1 text-sm">
              {format(text.theirStance, { answer: level(stance.value) })}
            </p>
            <blockquote
              cite={stance.evidence.url}
              className="mt-3 border-l-2 border-ink pl-3 text-sm leading-normal"
            >
              «{stance.quote}»
              <footer className="mt-1">
                <a
                  href={stance.evidence.url}
                  rel="noreferrer"
                  className="underline underline-offset-3"
                >
                  {format(text.source, {
                    title: stance.evidence.title,
                    date: stance.stated_on.replaceAll("-", "."),
                  })}
                </a>
              </footer>
            </blockquote>
          </>
        )}
      </div>
      <FivePoint
        you={you}
        candidate={stance?.value ?? null}
        candidateLabel={text.candidate}
        className="self-start"
      />
    </li>
  );
}

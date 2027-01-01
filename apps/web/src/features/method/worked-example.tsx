import { cn } from "cn";
import { FivePoint } from "@/components/five-point";
import example from "@/content/example.json";
import type { StanceValue } from "@/features/questionnaire/answers";
import { topicName } from "@/features/questionnaire/content";
import { format, messages } from "@/lib/messages";

const text = messages.example;
const LEVELS = ["low", "normal", "high"] as const;
const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`.replace("-", "−"));

/**
 * A small match that anyone can check by hand. The three totals are in the page and CSS shows the
 * chosen one, so it works without JavaScript and nothing is computed here. An API test recalculates
 * the numbers in example.json with the real calculator.
 */
export function WorkedExample({ framed = true }: { framed?: boolean }) {
  return (
    <div
      className={cn(
        "example",
        framed
          ? "overflow-hidden rounded-panel bg-white shadow-card [--gutter:1.25rem] sm:[--gutter:1.75rem]"
          : "[--gutter:0px]",
      )}
    >
      {/* On very narrow screens and with large text the table scrolls sideways, also by keyboard. */}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region needs the focus. */}
      <section aria-label={text.caption} tabIndex={0} className="relative overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className={cn("px-(--gutter) pb-3 text-left font-semibold", framed && "pt-5")}>
            {text.caption}
            <span className="mt-1 block text-micro font-normal text-muted-ink">{text.legend}</span>
          </caption>
          <thead className="text-micro text-muted-ink">
            <tr className="border-b border-line *:px-1 *:py-2 *:font-semibold *:first:pl-(--gutter) *:last:pr-(--gutter) sm:*:px-2">
              <th scope="col">{text.columns.question}</th>
              <td aria-hidden="true" className="hidden md:table-cell" />
              <th scope="col" className="text-right">
                {text.columns.you}
              </th>
              <th scope="col" className="text-right">
                {text.columns.them}
              </th>
              <th scope="col" className="text-right">
                {text.columns.gap}
              </th>
            </tr>
          </thead>
          <tbody>
            {example.rows.map(({ question, you, them }) => (
              <tr
                key={question}
                className="border-b border-line *:px-1 *:py-3 *:first:pl-(--gutter) *:last:pr-(--gutter) sm:*:px-2"
              >
                <th scope="row" className="leading-snug font-normal">
                  {text.rows[question as keyof typeof text.rows]}
                  <Line you={you} them={them} className="mx-2.5 mt-2 min-w-20 md:hidden" />
                </th>
                <td aria-hidden="true" className="hidden w-52 md:table-cell">
                  <Line you={you} them={them} />
                </td>
                <Cell value={you === null ? null : signed(you)} missing={text.skipped} />
                <Cell value={them === null ? null : signed(them)} missing={text.unknown} />
                {you === null || them === null ? (
                  <td className="text-right text-muted-ink">
                    <span aria-hidden="true">–</span>
                    <span className="sr-only">{text.notCounted}</span>
                  </td>
                ) : (
                  <Cell value={`${Math.abs(you - them)}`} missing="" />
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="grid grid-cols-1 gap-5 px-(--gutter) py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <fieldset>
          <legend className="text-sm leading-snug">
            {format(text.importance, { topic: topicName(example.topic) })}
          </legend>
          <div className="mt-2 -ml-3 flex flex-wrap">
            {LEVELS.map((level) => (
              <label
                key={level}
                className="scale-option relative flex min-h-12 cursor-pointer items-center gap-2 rounded-control px-3"
              >
                <input
                  type="radio"
                  name="example"
                  value={level}
                  defaultChecked={level === "normal"}
                  className="scale-input"
                />
                <span>{messages.importance[level]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="flex items-baseline gap-3 sm:block sm:text-right">
          <span className="text-sm text-muted-ink">{text.total}</span>
          {LEVELS.map((level) => (
            <output
              key={level}
              data-level={level}
              className={cn(
                "font-display leading-none font-bold tabular-nums",
                framed ? "text-title" : "text-display",
              )}
            >
              {example.totals[level]}%
            </output>
          ))}
        </p>
      </div>
      <p className="border-t border-line px-(--gutter) py-4 text-sm text-muted-ink">
        {text.coverage}
      </p>
    </div>
  );
}

/** The same as the numbers in the row, on the line of the site. */
function Line({
  you,
  them,
  className,
}: {
  you: number | null;
  them: number | null;
  className?: string;
}) {
  return (
    <FivePoint
      you={you as StanceValue | null}
      candidate={them as StanceValue | null}
      youLabel=""
      className={cn("h-6", className)}
    />
  );
}

function Cell({ value, missing }: { value: string | null; missing: string }) {
  return value === null ? (
    <td className="text-right text-micro leading-snug text-muted-ink">{missing}</td>
  ) : (
    <td className="text-right font-semibold tabular-nums">{value}</td>
  );
}

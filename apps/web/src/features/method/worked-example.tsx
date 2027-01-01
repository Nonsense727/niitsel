import example from "@/content/example.json";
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
export function WorkedExample() {
  return (
    <div className="example overflow-hidden rounded-panel bg-white shadow-card">
      {/* On very narrow screens and with large text the table scrolls sideways, also by keyboard. */}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region needs the focus. */}
      <section aria-label={text.caption} tabIndex={0} className="relative overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="px-5 pt-5 pb-3 text-left font-semibold sm:px-7">
            {text.caption}
          </caption>
          <thead className="text-micro text-muted-ink">
            <tr className="border-b border-line *:px-2 *:py-2 *:font-semibold *:first:pl-5 *:last:pr-5 sm:*:first:pl-7 sm:*:last:pr-7">
              <th scope="col">{text.columns.question}</th>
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
                className="border-b border-line align-baseline *:px-2 *:py-3 *:first:pl-5 *:last:pr-5 sm:*:first:pl-7 sm:*:last:pr-7"
              >
                <th scope="row" className="leading-snug font-normal">
                  {text.rows[question as keyof typeof text.rows]}
                </th>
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
      <div className="grid gap-5 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end sm:px-7">
        <fieldset>
          <legend className="text-sm leading-snug">
            {format(text.importance, { topic: topicName(example.topic) })}
          </legend>
          <div className="mt-2 -ml-3 flex">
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
              className="font-display text-title leading-none font-bold tabular-nums"
            >
              {example.totals[level]}%
            </output>
          ))}
        </p>
      </div>
      <p className="border-t border-line px-5 py-4 text-sm text-muted-ink sm:px-7">
        {text.coverage}
      </p>
    </div>
  );
}

function Cell({ value, missing }: { value: string | null; missing: string }) {
  return value === null ? (
    <td className="text-right text-micro leading-snug text-muted-ink">{missing}</td>
  ) : (
    <td className="text-right font-semibold tabular-nums">{value}</td>
  );
}

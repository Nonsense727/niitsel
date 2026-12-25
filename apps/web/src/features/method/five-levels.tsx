import { messages } from "@/lib/messages";

const LEVELS = ["-2", "-1", "0", "1", "2"] as const;
const shown = { "-2": "−2", "-1": "−1", "0": "0", "1": "+1", "2": "+2" } as const;

/** The five answers with the numbers behind them, on the line that the whole site uses. */
export function FiveLevels() {
  return (
    <ol className="relative grid gap-4 sm:grid-cols-5 sm:gap-2">
      <li
        aria-hidden="true"
        className="absolute top-3 bottom-3 left-[calc(0.75rem-1px)] w-0.5 bg-control/45 sm:top-[calc(0.75rem-1px)] sm:right-[10%] sm:bottom-auto sm:left-[10%] sm:h-0.5 sm:w-auto"
      />
      {LEVELS.map((level) => (
        <li
          key={level}
          className="relative flex items-center gap-3 sm:flex-col sm:gap-2 sm:text-center"
        >
          <span className="grid size-6 flex-none place-items-center rounded-full bg-surface">
            <span className="size-4 rounded-full border-2 border-control bg-white" />
          </span>
          <span className="w-7 flex-none font-semibold tabular-nums sm:w-auto">{shown[level]}</span>
          <span className="text-sm leading-tight">{messages.scale[level]}</span>
        </li>
      ))}
    </ol>
  );
}

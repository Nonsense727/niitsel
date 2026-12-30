import { cn } from "cn";
import type { StanceValue } from "@/features/questionnaire/answers";
import { messages } from "@/lib/messages";

const TICKS = [0, 25, 50, 75, 100];
const place = (value: StanceValue) => `${(value + 2) * 25}%`;
/** Centred over the point, but never past the end of the line. */
const anchor = (value: StanceValue) =>
  value === -2 ? "-left-2.5" : value === 2 ? "right-full -mr-2.5" : "left-0 -translate-x-1/2";

interface Props {
  you: StanceValue | null;
  candidate: StanceValue | null;
  youLabel?: string;
  candidateLabel?: string;
  className?: string;
}

/**
 * The five-point line, the one visual motif of the site. The candidate stands above the line and
 * the visitor below it, so the labels never collide. Decorative: say the same in text next to it.
 */
export function FivePoint({
  you,
  candidate,
  youLabel = messages.result.you,
  candidateLabel,
  className,
}: Props) {
  const gap = you !== null && candidate !== null ? Math.abs(you - candidate) : 0;
  const same = you !== null && you === candidate;
  return (
    <div aria-hidden="true" className={cn("graphic relative mx-3 h-20", className)}>
      <div data-part="scale" className="absolute inset-0">
        <div className="fill absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-control/45" />
        {TICKS.map((left) => (
          <div
            key={left}
            className="outlined absolute top-1/2 size-2 -translate-1/2 rounded-full bg-white ring-2 ring-control/70"
            style={{ left: `${left}%` }}
          />
        ))}
      </div>
      {you !== null && candidate !== null && gap > 0 && (
        <div
          data-part="line"
          className="fill absolute top-1/2 h-1 -translate-y-1/2 bg-brand-line"
          style={{
            left: place(Math.min(you, candidate) as StanceValue),
            width: `${gap * 25}%`,
            transformOrigin: you > candidate ? "left" : "right",
          }}
        />
      )}
      {candidate !== null && (
        <div data-part="candidate" className="absolute top-1/2" style={{ left: place(candidate) }}>
          <div className="fill size-5 -translate-1/2 rounded-full bg-brand" />
          {candidateLabel && (
            <span
              className={cn(
                "absolute bottom-full text-micro font-semibold whitespace-nowrap",
                same ? "mb-5" : "mb-3.5",
                anchor(candidate),
              )}
            >
              {candidateLabel}
            </span>
          )}
        </div>
      )}
      {you !== null && (
        <div data-part="you" className="absolute top-1/2" style={{ left: place(you) }}>
          <div
            className={cn(
              "outlined -translate-1/2 rounded-full ring-3 ring-ink",
              same ? "size-7" : "size-4 bg-white",
            )}
          />
          {youLabel && (
            <span
              className={cn(
                "absolute text-micro font-semibold whitespace-nowrap",
                same ? "top-5" : "top-3.5",
                anchor(you),
              )}
            >
              {youLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

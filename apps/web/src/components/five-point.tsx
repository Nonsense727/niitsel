import { cn } from "cn";
import type { CSSProperties } from "react";
import type { StanceValue } from "@/features/questionnaire/answers";
import { messages } from "@/lib/messages";

const PLACES = [-2, -1, 0, 1, 2] as const;
const at = (value: number) => ({ left: `${(value + 2) * 25}%` });
/** On a narrow line a name never goes past the ends. */
const edge = (value: StanceValue) => (value === -2 ? "start" : value === 2 ? "end" : undefined);

interface Props {
  you: StanceValue | null;
  candidate: StanceValue | null;
  youLabel?: string;
  candidateLabel?: string;
  /** On large screens drawn exactly like the line of a question that fills the page. */
  large?: boolean;
  className?: string;
}

/**
 * The five-point line, the one visual motif of the site. five-point.css describes the drawing.
 * Decorative: say the same in text next to it.
 */
export function FivePoint({
  you,
  candidate,
  youLabel = messages.result.you,
  candidateLabel,
  large = false,
  className,
}: Props) {
  const same = you !== null && you === candidate;
  return (
    <div
      aria-hidden="true"
      data-large={large || undefined}
      data-same={same || undefined}
      className={cn("graphic five-point", className)}
    >
      <div className="axis fill" />
      {you !== null && candidate !== null && !same && <Tape from={candidate} to={you} />}
      {PLACES.map((value) => (
        <div key={value} className="mark" style={at(value)} />
      ))}
      {candidate !== null && (
        <div data-part="candidate" className="point" style={at(candidate)}>
          <div className="mark mark-candidate" />
          {candidateLabel && (
            <span className="name" data-edge={edge(candidate)}>
              {candidateLabel}
            </span>
          )}
        </div>
      )}
      {you !== null && (
        <div data-part="you" className="point" style={at(you)}>
          <div className="mark mark-you" />
          {youLabel && (
            <span className="name" data-edge={edge(you)}>
              {youLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** A piece of the tape from the candidate to the visitor, with a mark for every tenth of a place. */
function Tape({ from, to }: { from: StanceValue; to: StanceValue }) {
  const gap = Math.abs(from - to);
  const style = {
    ...at(Math.min(from, to)),
    width: `${gap * 25}%`,
    "--gap": gap,
    "--rolled-up": from < to ? "inset(0 100% 0 0)" : "inset(0 0 0 100%)",
  } as CSSProperties;
  return <div data-part="line" className="tape" style={style} />;
}

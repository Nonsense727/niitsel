import { messages } from "@/lib/messages";
import { StoryGap } from "./story-gap";

const text = messages.story;

/**
 * One sentence leaves a document, becomes a stance with its source, and lands on the line that the
 * visitor has just used. story.css replays that way while the page scrolls. Without it, this is
 * simply the finished picture. The steps carry the meaning, so the stage is hidden from screen
 * readers.
 */
export function Story() {
  return (
    <section className="bg-surface">
      <div className="story page">
        <div className="story-head">
          <h2 className="text-title">{text.title}</h2>
          <p className="mt-3 max-w-[30rem] text-lead text-muted-ink">{text.lead}</p>
        </div>
        <div className="story-stage" aria-hidden="true">
          <div data-part="document" className="rounded-card bg-white p-6 shadow-card">
            <p className="text-micro font-semibold text-muted-ink">{text.documentTitle}</p>
            <Lines widths={["94%", "62%"]} />
            <Quote part="marked" />
            <Lines widths={["88%", "97%", "45%"]} />
          </div>
          <div data-part="stance">
            <Quote part="carried" />
            <p data-part="source" className="flex flex-wrap gap-x-4 text-sm">
              <span className="font-semibold">{messages.scale["1"]}</span>
              <span className="text-muted-ink">{text.source}</span>
            </p>
            <p
              data-part="approved"
              className="flex items-center gap-2 text-sm font-semibold text-brand-strong"
            >
              <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
                <path d="m3 8.5 3.2 3L13 4.5" stroke="currentColor" strokeWidth="2.25" />
              </svg>
              {text.reviewed}
            </p>
          </div>
          <StoryGap />
        </div>
        <ol className="story-steps">
          {text.steps.map((step, index) => (
            <li key={step.title}>
              <h3 className="text-subtitle">
                <span className="text-brand">{index + 1}.</span> {step.title}
              </h3>
              <p className="mt-2 max-w-[30rem] lg:mt-3 lg:text-lead">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Quote({ part }: { part: "marked" | "carried" }) {
  return (
    <p data-part={part} className="story-quote">
      <span>{text.quote}</span>
    </p>
  );
}

function Lines({ widths }: { widths: string[] }) {
  return (
    <div className="grid gap-2.5">
      {widths.map((width) => (
        <div key={width} className="h-2 rounded-full bg-line" style={{ width }} />
      ))}
    </div>
  );
}

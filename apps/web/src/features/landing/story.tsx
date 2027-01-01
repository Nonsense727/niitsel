import { messages } from "@/lib/messages";
import { StoryLine } from "./story-line";

const text = messages.story;

/**
 * One sentence leaves a document on a thread, gets its source and an approval on the way, and comes
 * down to its place on the line. story.css replays that while the page scrolls. Without it, this is
 * simply the finished picture. The steps carry the meaning, so the drawing is hidden from screen
 * readers.
 */
export function Story() {
  return (
    // `clip` and not `hidden`: the sticky parts need the page as their scroll container.
    <section className="overflow-clip bg-surface">
      <div className="story page">
        <div className="story-body">
          <div className="story-head">
            <h2 className="text-title">{text.title}</h2>
            <p className="mt-3 max-w-[30rem] text-lead text-muted-ink">{text.lead}</p>
          </div>
          <div className="story-stage" aria-hidden="true">
            <div data-part="document">
              <p className="text-micro font-semibold text-muted-ink">{text.documentTitle}</p>
              <Lines widths={["94%", "62%"]} />
              <Quote part="marked" step="1" />
              <Lines widths={["88%", "97%", "45%"]} />
            </div>
            <div className="story-shaft">
              <div data-part="thread" className="graphic fill" />
            </div>
            <div data-part="carried">
              <Quote part="copy" />
              <div className="story-facts">
                <p data-part="source" data-step="2" className="grid">
                  <span className="font-semibold">
                    {text.candidate}: {messages.scale["1"]}
                  </span>
                  <span className="text-muted-ink">{text.source}</span>
                </p>
                <p
                  data-part="approved"
                  data-step="3"
                  className="flex items-center gap-2 font-semibold"
                >
                  <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
                    <path d="m3 8.5 3.2 3L13 4.5" stroke="currentColor" strokeWidth="2.25" />
                  </svg>
                  {text.reviewed}
                </p>
              </div>
            </div>
          </div>
          <ol className="story-steps">
            {text.steps.map((step, index) => (
              <li key={step.title}>
                <h3 className="text-subtitle">
                  {index + 1}. {step.title}
                </h3>
                <p className="mt-2 max-w-[30rem] lg:mt-3 lg:text-lead">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
        <StoryLine />
      </div>
    </section>
  );
}

function Quote({ part, step }: { part: "marked" | "copy"; step?: string }) {
  return (
    <p data-part={part} data-step={step} className="story-quote">
      <span className="story-mark">{text.quote}</span>
    </p>
  );
}

/** The other text of the document, as ruled lines. */
function Lines({ widths }: { widths: string[] }) {
  return (
    <div className="grid gap-3">
      {widths.map((width) => (
        <div key={width} className="h-0.5 bg-line" style={{ width }} />
      ))}
    </div>
  );
}

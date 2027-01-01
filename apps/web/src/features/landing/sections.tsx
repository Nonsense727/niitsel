import { WorkedExample } from "@/features/method/worked-example";
import { links } from "@/lib/links";
import { messages } from "@/lib/messages";

/*
 * The page stands on five equal columns, the five places of the line. Every section starts its
 * second part at the edge of the third column.
 */

export function ExampleSection() {
  const text = messages.example;
  return (
    <section className="page grid grid-cols-1 gap-10 py-16 lg:grid-cols-5 lg:gap-0 lg:py-24">
      <div className="lg:col-span-2 lg:pr-16">
        <h2 className="text-title">{text.title}</h2>
        <p className="mt-3 text-lead text-muted-ink">{text.lead}</p>
        <ol className="mt-8 grid gap-5">
          {text.steps.map((step, index) => (
            <li key={step} className="flex gap-4">
              <span className="font-display font-bold tabular-nums">{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="lg:col-span-3">
        <WorkedExample framed={false} />
      </div>
    </section>
  );
}

const PROOFS = [links.copyTest, links.equalTest, links.equalTest, links.aggregateTest];

/** A ledger: the promise, what it means, and the test that checks it. */
export function Commitments() {
  const text = messages.commitments;
  return (
    <section className="bg-surface">
      <div className="page py-16 lg:py-24">
        <div className="lg:grid lg:grid-cols-5 lg:items-end">
          <h2 className="text-title lg:col-span-2 lg:pr-16">{text.title}</h2>
          <p className="mt-3 max-w-[34rem] text-lead text-muted-ink lg:col-span-3 lg:mt-0">
            {text.lead}
          </p>
        </div>
        <ul className="mt-8 border-t border-line lg:mt-12">
          {text.items.map((item, index) => (
            <li
              key={item.title}
              className="grid gap-2 border-b border-line py-6 lg:grid-cols-5 lg:items-baseline lg:gap-0"
            >
              <h3 className="text-heading lg:col-span-2 lg:pr-16">{item.title}</h3>
              <p className="lg:col-span-2 lg:pr-10">{item.text}</p>
              <p className="text-sm">
                <a href={PROOFS[index]} className="text-link">
                  {item.proof}
                </a>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Faq() {
  const text = messages.faq;
  return (
    <section className="page py-16 lg:grid lg:grid-cols-5 lg:py-24">
      <h2 className="text-title lg:col-span-2 lg:pr-16">{text.title}</h2>
      <div className="mt-6 border-t border-line lg:col-span-3 lg:mt-2">
        {text.items.map((item) => (
          <details key={item.q} className="border-b border-line">
            <summary className="disclosure justify-between py-3 font-semibold">{item.q}</summary>
            <p className="max-w-[38rem] pr-8 pb-5 text-muted-ink">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

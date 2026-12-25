import { WorkedExample } from "@/features/method/worked-example";
import { links } from "@/lib/links";
import { messages } from "@/lib/messages";

export function ExampleSection() {
  const text = messages.example;
  return (
    <section className="page grid gap-10 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,38rem)] lg:gap-16 lg:py-24">
      <div>
        <h2 className="text-title">{text.title}</h2>
        <p className="mt-3 text-lead text-muted-ink">{text.lead}</p>
        <ol className="mt-8 grid gap-5">
          {text.steps.map((step, index) => (
            <li key={step} className="flex gap-4">
              <span className="font-display font-bold text-brand tabular-nums">{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>
      <WorkedExample />
    </section>
  );
}

const PROOFS = [links.copyTest, links.equalTest, links.equalTest, links.aggregateTest];

export function Commitments() {
  const text = messages.commitments;
  return (
    <section className="bg-surface">
      <div className="page grid gap-10 py-16 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-16 lg:py-24">
        <div>
          <h2 className="text-title">{text.title}</h2>
          <p className="mt-3 text-muted-ink">{text.lead}</p>
        </div>
        <ul className="border-t border-line">
          {text.items.map((item, index) => (
            <li
              key={item.title}
              className="grid gap-x-8 gap-y-2 border-b border-line py-6 md:grid-cols-[15rem_minmax(0,1fr)]"
            >
              <h3 className="text-heading">{item.title}</h3>
              <div>
                <p>{item.text}</p>
                <p className="mt-2 text-sm">
                  <a href={PROOFS[index]} className="text-link">
                    {item.proof}
                  </a>
                </p>
              </div>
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
    <section className="mx-auto w-full max-w-reading px-5 py-16 lg:py-24">
      <h2 className="text-title">{text.title}</h2>
      <div className="mt-6 border-t border-line">
        {text.items.map((item) => (
          <details key={item.q} name="faq" className="border-b border-line">
            <summary className="disclosure justify-between py-3 font-semibold">{item.q}</summary>
            <p className="pr-8 pb-5 text-muted-ink">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

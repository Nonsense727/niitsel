import type { Metadata } from "next";
import type { ReactNode } from "react";
import { FiveLevels } from "@/features/method/five-levels";
import { WorkedExample } from "@/features/method/worked-example";
import { links } from "@/lib/links";
import { messages } from "@/lib/messages";

const text = messages.method;

export const metadata: Metadata = { title: messages.nav.method, description: text.lead };

export default function MethodPage() {
  return (
    <div className="mx-auto w-full max-w-reading px-4 py-10 sm:py-16">
      <h1 className="text-title">{text.title}</h1>
      <p className="mt-4 text-lead text-muted-ink">{text.lead}</p>

      <Section title={text.inputs.title}>
        <p>{text.inputs.text}</p>
        <FiveLevels />
        <p>{text.inputs.skipped}</p>
      </Section>

      <Section title={text.formula.title}>
        <Formula />
        <p>{text.formula.text}</p>
      </Section>

      <Section title={messages.example.title}>
        <p>{messages.example.lead}</p>
        <WorkedExample />
      </Section>

      <Section title={text.limits.title}>
        <Items items={text.limits.items} />
      </Section>
      <Section title={text.order.title}>
        <p>{text.order.text}</p>
      </Section>
      <Section title={text.weaknesses.title}>
        <Items items={text.weaknesses.items} />
      </Section>

      <Section title={text.proof.title}>
        <p>{text.proof.text}</p>
        <p className="flex flex-wrap gap-x-6 gap-y-2">
          <a className="text-link" href={links.calculator}>
            {text.proof.code}
          </a>
          <a className="text-link" href={links.method}>
            {text.proof.document}
          </a>
        </p>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12 grid gap-5">
      <h2 className="text-heading">{title}</h2>
      {children}
    </section>
  );
}

function Items({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-3">
      {items.map((item) => (
        <li key={item} className="border-l-3 border-brand-line pl-4">
          {item}
        </li>
      ))}
    </ul>
  );
}

function Formula() {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card bg-white p-5 leading-snug shadow-card sm:flex-nowrap">
      <strong>{text.formula.name}</strong>
      <span className="flex-none font-semibold tabular-nums">= 100% −</span>
      <span className="grid text-center text-sm">
        <span className="px-2 pb-2">{text.formula.top}</span>
        <span className="sr-only">÷</span>
        <span className="border-t-2 border-ink px-2 pt-2">{text.formula.bottom}</span>
      </span>
    </p>
  );
}

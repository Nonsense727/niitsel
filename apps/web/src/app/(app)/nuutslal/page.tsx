import type { Metadata } from "next";
import { ClearAnswers } from "@/features/questionnaire/clear-answers";
import { links } from "@/lib/links";
import { messages } from "@/lib/messages";

const text = messages.privacy;

export const metadata: Metadata = { title: text.title, description: text.lead };

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-reading px-4 py-10 sm:py-16">
      <h1 className="text-title">{text.title}</h1>
      <p className="mt-4 text-lead text-muted-ink">{text.lead}</p>
      {text.sections.map((section) => (
        <section key={section.title} className="mt-10">
          <h2 className="text-heading">{section.title}</h2>
          <p className="mt-3">{section.text}</p>
        </section>
      ))}
      <p className="mt-4">
        <a className="text-link" href={links.noTraceTest}>
          {text.proof}
        </a>
      </p>
      <section className="mt-10 border-t border-line pt-8">
        <h2 className="text-heading">{text.clearTitle}</h2>
        <div className="mt-4">
          <ClearAnswers />
        </div>
      </section>
    </div>
  );
}

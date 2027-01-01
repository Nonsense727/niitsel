import { HeroCard } from "@/features/landing/hero-card";
import { Commitments, ExampleSection, Faq } from "@/features/landing/sections";
import { Story } from "@/features/landing/story";
import { questionnaire } from "@/features/questionnaire/content";
import { format, messages } from "@/lib/messages";

const text = messages.hero;

export default function LandingPage() {
  return (
    <>
      <section className="hero">
        <div className="page grid gap-7 pt-7 pb-16 lg:grid-cols-[minmax(0,1fr)_31rem] lg:items-center lg:gap-16 lg:pt-18 lg:pb-24">
          <div>
            <h1 className="text-display">{text.title}</h1>
            <p className="mt-4 max-w-[34rem] text-lead lg:mt-5">
              {format(text.lead, { total: questionnaire.questions.length })}
            </p>
            <p className="mt-3 text-sm text-muted-ink lg:mt-4">{text.note}</p>
          </div>
          <HeroCard />
        </div>
      </section>
      <Story />
      <ExampleSection />
      <Commitments />
      <Faq />
    </>
  );
}

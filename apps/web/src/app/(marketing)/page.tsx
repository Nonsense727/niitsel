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
        <div className="page pt-7 pb-14 lg:pt-12 lg:pb-20">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:items-end lg:gap-0">
            <h1 className="text-hero lg:col-span-3">{text.title}</h1>
            <div className="lg:col-span-2 lg:pb-2">
              <p className="max-w-[34rem] text-lead">
                {format(text.lead, { total: questionnaire.questions.length })}
              </p>
              <p className="mt-2 text-sm text-muted-ink">{text.note}</p>
            </div>
          </div>
          <div className="mt-8 lg:mt-16">
            <HeroCard />
          </div>
        </div>
      </section>
      <Story />
      <ExampleSection />
      <Commitments />
      <Faq />
    </>
  );
}

import type { Metadata } from "next";
import { NoScript } from "@/components/no-script";
import { Questionnaire } from "@/features/questionnaire/questionnaire";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.nav.startShort };

export default function QuestionnairePage() {
  return (
    <div className="mx-auto w-full max-w-reading px-4 py-8 sm:py-14">
      <h1 className="sr-only">{messages.nav.startShort}</h1>
      <Questionnaire />
      <NoScript />
    </div>
  );
}

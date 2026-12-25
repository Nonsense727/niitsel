import type { Metadata } from "next";
import { Result } from "@/features/result/result";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.result.title };

export default function ResultPage() {
  return (
    <div className="mx-auto w-full max-w-result px-4 py-8 sm:py-14">
      <h1 className="text-title">{messages.result.title}</h1>
      <p className="mt-3 max-w-reading text-lead text-muted-ink">{messages.result.lead}</p>
      <Result />
    </div>
  );
}

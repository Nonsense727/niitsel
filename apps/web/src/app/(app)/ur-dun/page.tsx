import type { Metadata } from "next";
import { NoScript } from "@/components/no-script";
import { Result } from "@/features/result/result";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.result.title };

export default function ResultPage() {
  return (
    <div className="mx-auto w-full max-w-result px-4 py-8 sm:py-14">
      <h1 id="title" tabIndex={-1} className="text-title outline-none">
        {messages.result.title}
      </h1>
      <p className="mt-3 max-w-reading text-lead text-muted-ink">{messages.result.lead}</p>
      <Result />
      <NoScript />
    </div>
  );
}

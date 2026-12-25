"use client";

import { Button } from "@/components/button";
import { messages } from "@/lib/messages";
import { clearAnswers, useAnswers } from "./answers";

/** Removes the answers from this tab. For shared computers. */
export function ClearAnswers() {
  const empty = Object.keys(useAnswers().answers).length === 0;
  return (
    <div role="status">
      {empty ? (
        <p className="text-muted-ink">{messages.privacy.cleared}</p>
      ) : (
        <Button onClick={clearAnswers}>{messages.privacy.clear}</Button>
      )}
    </div>
  );
}

"use client";

import { useRef } from "react";
import { Button } from "@/components/button";
import { messages } from "@/lib/messages";
import { clearAnswers, useAnswers, useHydrated } from "./answers";

/** Removes the answers from this tab. For shared computers. */
export function ClearAnswers() {
  const status = useRef<HTMLParagraphElement>(null);
  const empty = Object.keys(useAnswers().answers).length === 0;
  // The static page cannot know what is stored, so it says nothing until it does.
  const hydrated = useHydrated();
  return (
    <>
      <p ref={status} role="status" tabIndex={-1} className="text-muted-ink outline-none">
        {hydrated && empty && messages.privacy.cleared}
      </p>
      {hydrated && !empty && (
        <Button
          onClick={() => {
            clearAnswers();
            // The button is about to disappear. Its answer takes the focus.
            status.current?.focus();
          }}
        >
          {messages.privacy.clear}
        </Button>
      )}
    </>
  );
}

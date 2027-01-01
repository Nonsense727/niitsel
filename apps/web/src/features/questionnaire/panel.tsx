"use client";

import { cn } from "cn";
import { type ReactNode, ViewTransition } from "react";

/**
 * The white card around the questions. It has the same name on the landing page and on /asuulga, so
 * one becomes the other when the visitor continues.
 */
export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <ViewTransition name="question-card" share="morph" default="none">
      <div
        className={cn("rounded-panel bg-white p-5 shadow-hero", className)}
        // The second click of a double click would answer or skip the card that has just appeared.
        onClickCapture={(event) => {
          if (event.detail < 2) return;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        {children}
      </div>
    </ViewTransition>
  );
}

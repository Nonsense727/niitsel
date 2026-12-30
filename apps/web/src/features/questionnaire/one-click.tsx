"use client";

import type { ReactNode } from "react";

/** The second click of a double click would answer or skip the card that has just appeared. */
export function OneClick({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={className}
      onClickCapture={(event) => {
        if (event.detail < 2) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {children}
    </div>
  );
}

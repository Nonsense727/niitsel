"use client";

import { useSyncExternalStore } from "react";
import type { Importance } from "@/lib/api/gen/models";
import { questionnaire } from "./content";

/**
 * The visitor's answers. They are political opinions, so they exist only in this browser tab:
 * in memory and under one sessionStorage key, which the browser removes with the tab.
 * They must never reach a URL, a cookie, localStorage or a log (docs/adr/0003).
 */
export const STORAGE_KEY = "niitsel.answers.v1";

export const VALUES = [-2, -1, 0, 1, 2] as const;
export type StanceValue = (typeof VALUES)[number];
export type Answer = StanceValue | "skipped";
export const LEVELS = ["low", "normal", "high"] as const satisfies readonly Importance[];

export interface Answers {
  readonly answers: Readonly<Record<string, Answer>>;
  readonly importance: Readonly<Record<string, Importance>>;
}

const EMPTY: Answers = { answers: {}, importance: {} };

let current: Answers = EMPTY;
/** The stored text that `current` was read from or written to. */
let saved: string | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function isRecordOf<T>(value: unknown, keys: Set<string>, allowed: readonly T[]) {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.entries(value).every(([key, item]) => keys.has(key) && allowed.includes(item as T))
  );
}

/** Accepts stored data only when it belongs to the current questions. */
export function parse(stored: string | null): Answers {
  if (!stored) return EMPTY;
  try {
    const data = JSON.parse(stored);
    const questions = new Set(questionnaire.questions.map((question) => question.code));
    const topics = new Set(questionnaire.topics.map((topic) => topic.code));
    const valid =
      data?.version === questionnaire.version &&
      isRecordOf(data.answers, questions, [...VALUES, "skipped"]) &&
      isRecordOf(data.importance, topics, LEVELS);
    return valid ? { answers: data.answers, importance: data.importance } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function read(): Answers {
  if (!loaded) {
    loaded = true;
    try {
      saved = sessionStorage.getItem(STORAGE_KEY);
      current = parse(saved);
    } catch {
      // Storage can be switched off. The answers then live in memory only.
    }
  }
  return current;
}

function write(next: Answers) {
  loaded = true;
  current = next;
  try {
    const text =
      next === EMPTY ? null : JSON.stringify({ version: questionnaire.version, ...next });
    if (text === null) sessionStorage.removeItem(STORAGE_KEY);
    else sessionStorage.setItem(STORAGE_KEY, text);
    saved = text;
  } catch {
    // See read().
  }
  for (const listener of listeners) listener();
}

export function setAnswer(question: string, answer: Answer) {
  const { answers, importance } = read();
  write({ importance, answers: { ...answers, [question]: answer } });
}

export function setImportance(topic: string, level: Importance) {
  const { answers, importance } = read();
  write({ answers, importance: { ...importance, [topic]: level } });
}

export function clearAnswers() {
  write(EMPTY);
}

function changedElsewhere(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) !== saved;
  } catch {
    return false; // See read().
  }
}

if (typeof window !== "undefined") {
  // A page that returns from the back-forward cache still has the answers it had when it was left.
  // They may have been deleted since, on another page of this tab. Otherwise nothing happens: the
  // result that the visitor left through a source link stays as it was.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted || !changedElsewhere()) return;
    loaded = false;
    for (const listener of listeners) listener();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Empty on the server and during hydration, the stored answers right after. */
export function useAnswers(): Answers {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** False until the browser has taken over, when the stored answers are still unknown. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/** How many questions have an answer, and how many need one (docs/methodology.md, rule 1). */
export function coverage(answers: Answers["answers"]) {
  const answered = Object.values(answers).filter((answer) => answer !== "skipped").length;
  const required = Math.ceil(questionnaire.questions.length / 2);
  return { answered, required, enough: answered >= required };
}

/** Position of the first question without an answer; the number of questions when none is left. */
export function firstOpen(answers: Answers["answers"]): number {
  const index = questionnaire.questions.findIndex((question) => !(question.code in answers));
  return index === -1 ? questionnaire.questions.length : index;
}

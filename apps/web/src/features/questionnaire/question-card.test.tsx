import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import type { Answer } from "./answers";
import { questionnaire } from "./content";
import { QuestionCard } from "./question-card";

afterEach(cleanup);

const [question] = questionnaire.questions;
if (!question) throw new Error("the questionnaire is empty");

function show(answer?: Answer) {
  const handlers = { onAnswer: vi.fn(), onSkip: vi.fn(), onNext: vi.fn() };
  render(
    <QuestionCard question={question as never} progress="1 / 12" answer={answer} {...handlers} />,
  );
  return handlers;
}

const next = () => fireEvent.click(screen.getByRole("button", { name: messages.question.next }));

test("the five answers are native radio buttons in a group named by the statement", () => {
  show();

  expect(screen.getByRole("group").textContent).toContain(question.text);
  const radios = screen.getAllByRole<HTMLInputElement>("radio");
  expect(radios.map((radio) => radio.labels?.[0]?.textContent)).toEqual([
    "Огт санал нийлэхгүй",
    "Санал нийлэхгүй",
    "Төвийг сахина",
    "Санал нийлнэ",
    "Бүрэн санал нийлнэ",
  ]);
  expect(radios.filter((radio) => radio.checked)).toEqual([]);
});

test("choosing an answer reports its value and does not move on by itself", () => {
  const { onAnswer, onNext } = show();

  fireEvent.click(screen.getByLabelText("Төвийг сахина"));

  expect(onAnswer).toHaveBeenCalledExactlyOnceWith(0);
  expect(onNext).not.toHaveBeenCalled();
});

test("the focus stays on the chosen answer", () => {
  const card = (props: { answer?: Answer; focusOnMount: boolean }) => (
    <QuestionCard
      question={question as never}
      progress="1 / 12"
      answer={props.answer}
      focusOnMount={props.focusOnMount}
      onAnswer={vi.fn()}
      onSkip={vi.fn()}
      onNext={vi.fn()}
    />
  );
  const { rerender } = render(card({ focusOnMount: false }));
  const chosen = screen.getByLabelText("Санал нийлнэ");
  chosen.focus();

  rerender(card({ answer: 1, focusOnMount: true }));

  expect(document.activeElement).toBe(chosen);
});

test("without an answer the card asks to choose or to skip", () => {
  const { onNext } = show();

  next();

  expect(onNext).not.toHaveBeenCalled();
  expect(screen.getByRole("status").textContent).toBe(messages.question.chooseOrSkip);
});

test("a skipped question is not a neutral answer", () => {
  const { onNext } = show("skipped");

  expect(screen.getAllByRole<HTMLInputElement>("radio").some((radio) => radio.checked)).toBe(false);
  expect(screen.getByRole("status").textContent).toBe(messages.question.skipped);
  next();
  expect(onNext).not.toHaveBeenCalled();
});

test("neutral counts as an answer", () => {
  const { onNext } = show(0);

  next();

  expect(onNext).toHaveBeenCalledOnce();
});

test("a submit without JavaScript cannot put the answer into the address", () => {
  show(1);

  expect(document.querySelector("form")?.getAttribute("method")).toBe("dialog");
});

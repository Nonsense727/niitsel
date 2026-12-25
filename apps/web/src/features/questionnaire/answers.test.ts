import { describe, expect, test } from "vitest";
import { toRequest } from "@/features/result/use-match";
import { firstOpen, parse } from "./answers";
import { questionnaire } from "./content";

const { version, questions, topics } = questionnaire;
const [first, second] = questions.map((question) => question.code) as [string, string];
const topic = topics[0]?.code as string;
const empty = { answers: {}, importance: {} };

const stored = (change: object = {}) =>
  JSON.stringify({ version, answers: { [first]: 2 }, importance: { [topic]: "high" }, ...change });

describe("stored answers", () => {
  test("are read back", () => {
    expect(parse(stored())).toEqual({ answers: { [first]: 2 }, importance: { [topic]: "high" } });
  });

  test.each([
    ["nothing", null],
    ["broken text", "{"],
    ["another version of the questions", stored({ version: version + 1 })],
    ["an unknown question", stored({ answers: { gone: 1 } })],
    ["a value outside the scale", stored({ answers: { [first]: 3 } })],
    ["an unknown level", stored({ importance: { [topic]: "huge" } })],
    ["no answers at all", stored({ answers: null })],
  ])("are dropped for %s", (_reason, text) => {
    expect(parse(text)).toEqual(empty);
  });
});

test("the first open question comes after answered and skipped ones", () => {
  expect(firstOpen({})).toBe(0);
  expect(firstOpen({ [first]: "skipped", [second]: 0 })).toBe(2);
  expect(firstOpen(Object.fromEntries(questions.map(({ code }) => [code, 1])))).toBe(12);
});

test("the request keeps a neutral answer and leaves a skipped question out", () => {
  const request = toRequest({ answers: { [first]: 0, [second]: "skipped" }, importance: {} });

  expect(request).toEqual({
    questionnaire_version: version,
    answers: [{ question: first, value: 0 }],
    importance: {},
  });
});

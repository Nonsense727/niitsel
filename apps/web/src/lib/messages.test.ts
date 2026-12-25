import { describe, expect, test } from "vitest";
import { format, messages } from "./messages";

/** Every string in mn.json with its path, so that a failure names the sentence. */
function sentences(node: unknown, path = "mn"): [path: string, text: string][] {
  if (typeof node === "string") return [[path, node]];
  if (node === null || typeof node !== "object") return [];
  return Object.entries(node).flatMap(([key, value]) => sentences(value, `${path}.${key}`));
}

const all = sentences(messages);

describe("Mongolian copy", () => {
  // Words that turn a comparison into advice, a poll or a race, and terms the project does not use.
  const banned =
    /рейтинг|чансаа|тэргүүлж|ялагч|санал өгөөрэй|саналаа өг|сонгоорой|танд тохирох|хамгийн сайн|байр суурь|жинлэ/i;

  test.each(all)("%s has no banned wording", (_path, text) => {
    expect(text).not.toMatch(banned);
  });

  test("a poll is mentioned only to say that this is not one", () => {
    const mentions = all.filter(([, text]) => /санал асуулга/i.test(text));
    for (const [, text] of mentions) expect(text).toMatch(/санал асуулга(, [^.]+)? биш/i);
  });

  test("no English gloss in brackets", () => {
    for (const [, text] of all) expect(text).not.toMatch(/\([A-Za-z]/);
  });
});

test("format fills every placeholder and refuses a missing one", () => {
  expect(format("{a} / {b}", { a: 1, b: 12 })).toBe("1 / 12");
  expect(() => format("{a}", {})).toThrow("missing value for {a}");
});

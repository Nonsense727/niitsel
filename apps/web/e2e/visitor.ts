import type { Page } from "@playwright/test";
import questionnaire from "../src/content/questionnaire.gen.json" with { type: "json" };

export const questions = questionnaire.questions;
export type Value = -2 | -1 | 0 | 1 | 2 | "skip";

const label = {
  "-2": "Огт санал нийлэхгүй",
  "-1": "Санал нийлэхгүй",
  0: "Төвийг сахина",
  1: "Санал нийлнэ",
  2: "Бүрэн санал нийлнэ",
} as const;

/** The first worked example of docs/methodology.md: А 90, Г 81, В 65, Д 40, Б 35, Е no percentage. */
export const EXAMPLE: Record<string, Value> = {
  "income-tax": 2,
  "company-shares": -1,
  "food-price-cap": 1,
  "child-benefit": -1,
  "university-funding": 2,
  "hospital-services": 0,
  "mining-consent": 2,
  "coal-plant": -2,
  "livestock-tax": 1,
  "elect-governors": 1,
  "dual-mandate": -1,
  "district-seats": 2,
};

/** Waits until React has taken over the page, so that key presses and clicks count. */
export async function ready(page: Page) {
  await page.waitForFunction(() => {
    const form = document.querySelector("form");
    return form !== null && Object.keys(form).some((key) => key.startsWith("__reactProps"));
  });
}

export async function openQuestionnaire(page: Page) {
  await page.goto("/asuulga");
  await ready(page);
}

/** Answers the question on the screen and goes to the next one. */
export async function answer(page: Page, value: Value) {
  const statement = await page.locator("legend").first().textContent();
  if (value === "skip") {
    await page.getByRole("button", { name: "Алгасах" }).click();
  } else {
    await page.getByLabel(label[value], { exact: true }).check();
    await page.getByRole("button", { name: /^(Дараах|Болсон)$/ }).click();
  }
  await page.waitForFunction(
    (before) => document.querySelector("legend")?.textContent !== before,
    statement,
  );
}

export async function answerAll(page: Page, values: Record<string, Value> = EXAMPLE) {
  for (const { code } of questions) await answer(page, values[code] ?? "skip");
}

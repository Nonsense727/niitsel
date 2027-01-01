import { expect, type Page, test } from "@playwright/test";
import { answer, questions, ready } from "./visitor";

const FIRST = "[data-part=carried], [data-part=source], [data-part=approved]";
const LAST = "[data-part=candidate], [data-part=you], [data-part=agreement]";

/** Scrolls so that the story is at the given share of its way, 0 to 1. */
async function storyAt(page: Page, share: number) {
  await page.evaluate((at) => {
    const story = document.querySelector(".story") as HTMLElement;
    const { top, height } = story.getBoundingClientRect();
    scrollTo({ top: scrollY + top + (height - innerHeight) * at, behavior: "instant" });
  }, share);
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

const opacities = (page: Page, selector: string) =>
  page
    .locator(".story-stage")
    .locator(selector)
    .evaluateAll((parts) => parts.map((part) => Number(getComputedStyle(part).opacity)));

test("answers from the landing page continue in the questionnaire", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await answer(page, 2);
  await answer(page, "skip");
  await page.getByLabel("Санал нийлэхгүй", { exact: true }).check();
  await page.getByRole("button", { name: "Дараах" }).click();
  await expect(page.getByText("Та 2 асуултад хариуллаа.")).toBeVisible();
  await expect(page.getByText(/Өөр 9 асуулт үлдлээ/)).toBeVisible();

  await page.getByRole("link", { name: "Үргэлжлүүлэх" }).click();

  await expect(page).toHaveURL(/\/asuulga$/);
  await expect(page.getByText("Асуулт 4 / 12")).toBeVisible();
  await page.getByRole("button", { name: "Өмнөх" }).click();
  await expect(page.getByLabel("Санал нийлэхгүй", { exact: true })).toBeChecked();
});

test("nobody is sent to a result that the API would refuse", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.evaluate(
    (codes) => {
      const answers = Object.fromEntries(codes.map((code, i) => [code, i < 5 ? 1 : "skipped"]));
      sessionStorage.setItem(
        "niitsel.answers.v1",
        JSON.stringify({ version: 1, answers, importance: {} }),
      );
    },
    questions.map((question) => question.code),
  );
  await page.reload();

  await expect(page.getByText("Та 5 асуултад хариуллаа.")).toBeVisible();
  await expect(page.locator("main a[href='/ur-dun']")).toHaveCount(0);
  await expect(page.locator("main a[href='/asuulga']")).toBeVisible();
});

for (const [value, gap, percent] of [
  [-2, 3, 25],
  [1, 0, 100],
  [2, 1, 75],
] as const) {
  test(`the story uses the visitor's own answer ${value}`, async ({ page }) => {
    await page.goto("/");
    await ready(page);
    await answer(page, value);

    await expect(page.locator("[data-part=agreement]")).toHaveText(
      `Зөрүү ${gap}. Энэ асуултын нийцэл ${percent}%.`,
    );
    await expect(page.locator("[data-part=you]")).toHaveText("Та");
  });
}

test("the story plays with the scroll position and ends with the finished picture", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  await storyAt(page, 0);
  expect(new Set(await opacities(page, `${FIRST}, ${LAST}`))).toEqual(new Set([0]));

  // When the sentence starts to travel, it lies exactly on the marked one in the document.
  await storyAt(page, 0.2045);
  expect(await opacities(page, "[data-part=carried]")).toEqual([1]);
  const [marked, carried] = await page
    .locator(".story-quote")
    .evaluateAll((quotes) => quotes.map((quote) => quote.getBoundingClientRect().toJSON()));
  expect(Math.abs(carried.x - marked.x)).toBeLessThan(1);
  expect(Math.abs(carried.y - marked.y)).toBeLessThan(3);
  expect(carried.width).toBe(marked.width);

  await storyAt(page, 1);
  expect(new Set(await opacities(page, `${FIRST}, ${LAST}`))).toEqual(new Set([1]));
});

test("with reduced motion nothing moves and the picture is complete", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await storyAt(page, 0);

  expect(new Set(await opacities(page, `${FIRST}, ${LAST}`))).toEqual(new Set([1]));
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the page can be read and the worked example works", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText(/Асуулга ажиллахад JavaScript хэрэгтэй/)).toBeVisible();
    await expect(page.getByRole("heading", { level: 2 })).toHaveCount(4);
    const total = page.locator(".example output:visible");
    await expect(total).toHaveText("75%");
    await page.locator(".example").getByLabel("Их").check();
    await expect(total).toHaveText("80%");
    await page.locator(".example").getByLabel("Бага").check();
    await expect(total).toHaveText("69%");
    await page.getByText("Миний хариулт хадгалагдах уу?").click();
    await expect(page.getByText(/Өгөгдлийн санд хадгалахгүй/)).toBeVisible();
  });
});

test("the first load stays under 500 KB and loads nothing from elsewhere", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  const files = await page.evaluate(() =>
    [
      ...performance.getEntriesByType("navigation"),
      ...performance.getEntriesByType("resource"),
    ].map((entry) => {
      const { name, transferSize } = entry as PerformanceResourceTiming;
      return { origin: new URL(name).origin, transferSize };
    }),
  );
  expect(new Set(files.map((file) => file.origin))).toEqual(new Set([new URL(page.url()).origin]));
  const kilobytes = files.reduce((sum, file) => sum + file.transferSize, 0) / 1000;
  test.info().annotations.push({ type: "first load", description: `${kilobytes.toFixed(0)} KB` });
  expect(kilobytes).toBeLessThan(500);
});

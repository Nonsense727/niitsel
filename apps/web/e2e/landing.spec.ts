import { expect, type Page, test } from "@playwright/test";
import { answer, questions, ready } from "./visitor";

/** What the story adds to the picture, one after another. */
const ADDED = ["source", "approved", "candidate", "agreement"]
  .map((part) => `[data-part=${part}]`)
  .join(", ");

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
    .locator(".story")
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
  // Both answers are on one line, each at its place.
  await expect(page.locator(".hero").getByRole("listitem")).toHaveText([
    `Санал нийлэхгүй${questions[2]?.text}`,
    `Бүрэн санал нийлнэ${questions[0]?.text}`,
  ]);
  await expect(page.getByText(`Алгассан${questions[1]?.text}`)).toBeVisible();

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

    await expect(page.locator(".story [data-part=agreement]")).toHaveText(
      `Зөрүү ${gap}. Энэ асуултын нийцэл ${percent}%.`,
    );
    await expect(page.locator(".story [data-part=you]")).toHaveText("Та");
  });
}

test("the story plays with the scroll position and ends with the finished picture", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  await storyAt(page, 0);
  expect(new Set(await opacities(page, ADDED))).toEqual(new Set([0]));
  // The line with the visitor's place waits at the lower edge from the beginning.
  expect(await opacities(page, "[data-part=you]")).toEqual([1]);
  const dock = await page.locator(".story-dock").boundingBox();
  expect(Math.round((dock?.y ?? 0) + (dock?.height ?? 0))).toBe(800);

  // Before the copy of the sentence leaves, nobody can see that it is a second one.
  const quotes = () =>
    page
      .locator(".story-quote")
      .evaluateAll((all) => all.map((quote) => quote.getBoundingClientRect().toJSON()));
  const [original, copy] = await quotes();
  expect(Math.abs(copy.x - original.x)).toBeLessThan(0.5);
  expect(Math.abs(copy.y - original.y)).toBeLessThan(0.5);
  expect(copy.width).toBe(original.width);

  // Half way it hangs under the sheet, and the thread reaches it.
  await storyAt(page, 0.5);
  const [, waiting] = await quotes();
  const sheet = await page.locator("[data-part=document]").boundingBox();
  const thread = await page.locator("[data-part=thread]").boundingBox();
  expect(waiting.y).toBeGreaterThan((sheet?.y ?? 0) + (sheet?.height ?? 0));
  expect(Math.abs((thread?.y ?? 0) + (thread?.height ?? 0) - waiting.y)).toBeLessThan(1);

  await storyAt(page, 1);
  expect(new Set(await opacities(page, ADDED))).toEqual(new Set([1]));
  expect((await quotes())[1].y).toBeGreaterThan(waiting.y);
});

for (const [width, height] of [
  [1280, 800],
  [1024, 640],
  [1920, 1080],
  [768, 1024],
  [390, 844],
] as const) {
  test(`the sentence hangs exactly above its place at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await storyAt(page, 1);

    const box = async (selector: string) => {
      const found = await page.locator(".story").locator(selector).boundingBox();
      if (!found) throw new Error(`${selector} is not on the page`);
      return { x: found.x + found.width / 2, top: found.y, bottom: found.y + found.height };
    };
    const place = await box("[data-part=candidate] .mark");
    const name = await box("[data-part=candidate] .name");
    const thread = await box("[data-part=thread]");
    const sentence = await box("[data-part=copy]");
    const plumb = await box("[data-part=plumb]");
    expect(Math.abs(thread.x - place.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(plumb.x - place.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(thread.bottom - sentence.top)).toBeLessThanOrEqual(1);
    // Down to the place or, on a small line, to the name above it.
    expect(plumb.bottom).toBeGreaterThan(name.top - 8);
    expect(plumb.bottom).toBeLessThanOrEqual(place.top + 1);
  });
}

test("the yellow of the first screen ends under the header, and its marks follow the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  const header = page.locator("header");
  await expect(header).toHaveCSS("background-color", "rgb(255, 214, 10)");
  const [marks, left] = await page.evaluate(() => {
    const hero = document.querySelector(".hero") as HTMLElement;
    return [
      Number.parseFloat(getComputedStyle(hero, "::after").paddingLeft),
      hero.querySelector(".page")?.getBoundingClientRect().left ?? 0,
    ];
  });
  expect(Math.abs(marks - left)).toBeLessThan(1);

  await storyAt(page, 0.1);
  await expect(header).toHaveCSS("background-color", "rgb(255, 255, 255)");
});

test("the drawing never slides under the line when the story ends", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  for (const after of [0, 100, 300]) {
    await storyAt(page, 1);
    await page.evaluate((y) => scrollBy({ top: y, behavior: "instant" }), after);

    const [stage, dock] = await page
      .locator(".story-stage, .story-dock")
      .evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().toJSON()));
    expect(Math.abs(stage.bottom - dock.top)).toBeLessThanOrEqual(1);
  }
});

test("with reduced motion nothing moves and the picture is complete", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await storyAt(page, 0);

  expect(new Set(await opacities(page, ADDED))).toEqual(new Set([1]));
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

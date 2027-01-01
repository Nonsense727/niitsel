import { expect, type Page, test } from "@playwright/test";
import { answer, answerAll, EXAMPLE, openQuestionnaire, questions, ready } from "./visitor";

/** What axe cannot see: focus, announcements, short screens, print and high contrast. */

const HEADER = 64;

/** Puts answers into the tab as if the visitor had given them. */
async function withAnswers(page: Page, path: string, values: Record<string, unknown> = EXAMPLE) {
  await page.goto("/robots.txt");
  await page.evaluate(
    (answers) =>
      sessionStorage.setItem(
        "niitsel.answers.v1",
        JSON.stringify({ version: 1, answers, importance: {} }),
      ),
    values,
  );
  await page.goto(path);
}

/**
 * Everything that sticks out of the window. The width of the page alone does not tell: the first
 * screen and the story cut off what is too wide.
 */
const tooWide = (page: Page) =>
  page.evaluate(() => {
    const drawn = (element: Element) =>
      element.closest("[aria-hidden=true], [class*=overflow-x-auto], .sr-only, header > a") !==
      null;
    return [...document.querySelectorAll("h1, h2, h3, p, li, label, a, button, summary, dt, dd")]
      .filter((element) => {
        const { width, left, right } = element.getBoundingClientRect();
        return width > 0 && !drawn(element) && (left < -0.5 || right > innerWidth + 0.5);
      })
      .map((element) => element.textContent?.slice(0, 60))
      .concat(document.documentElement.scrollWidth > innerWidth ? ["the page"] : []);
  });

test("a double click acts only once", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openQuestionnaire(page);
  await answer(page, 1);
  await page.getByRole("button", { name: "Алгасах" }).dblclick();
  await expect(page.getByText("Асуулт 3 / 12")).toBeVisible();

  const last = questions.at(-1)?.code ?? "";
  await withAnswers(page, "/asuulga", { ...EXAMPLE, [last]: undefined });
  await ready(page);
  await page.getByLabel("Санал нийлнэ", { exact: true }).check();
  await page.getByRole("button", { name: "Дараах" }).dblclick();

  await expect(page.getByText("Аль сэдэв танд илүү чухал вэ?")).toBeVisible();
  const stored = await page.evaluate(() => sessionStorage.getItem("niitsel.answers.v1"));
  expect(JSON.parse(stored ?? "{}").importance).toEqual({});
});

for (const [width, height] of [
  [390, 664],
  [375, 553],
  [640, 400],
] as const) {
  test(`the statement is on the screen after every step at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await withAnswers(page, "/asuulga");
    await page.getByText("Хариултаа шалгах, засах").click();
    await page.locator("details li button").nth(5).click();

    const top = (selector: string) =>
      page.locator(selector).evaluate((element) => element.getBoundingClientRect().top);
    await expect(page.locator("fieldset")).toBeFocused();
    expect(await top("legend > span:last-child")).toBeGreaterThanOrEqual(HEADER);
    expect(await top("legend > span:last-child")).toBeLessThan(height);

    await page.getByRole("button", { name: "Болсон" }).click();
    await expect(page.getByRole("heading", { level: 2 })).toBeFocused();
    expect(await top("h2")).toBeGreaterThanOrEqual(HEADER);
    await expect(page.locator("details")).toHaveAttribute("open");
  });
}

test("nothing with the focus hides under the header", async ({ page }) => {
  await withAnswers(page, "/ur-dun");
  await expect(page.getByRole("article")).toHaveCount(6);
  await page.locator("summary").first().click();
  await page.getByRole("link", { name: "Эх код" }).focus();

  for (let step = 0; step < 24; step++) {
    await page.keyboard.press("Shift+Tab");
    const covered = await page.evaluate((header) => {
      const focused = document.activeElement;
      if (!focused || focused.closest("header")) return null;
      return focused.getBoundingClientRect().top < header ? focused.outerHTML.slice(0, 80) : null;
    }, HEADER);
    expect(covered).toBeNull();
  }
});

test("a screen reader hears that the result has arrived, and the focus is never lost", async ({
  page,
}) => {
  await page.route("**/api/v1/match", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });
  await withAnswers(page, "/ur-dun");
  const status = page.locator("main").getByRole("status");
  await expect(status).toHaveText("Нийцлийг тооцож байна");
  await status.evaluate((element) => element.setAttribute("data-same", "yes"));
  await expect(status).toHaveText("Үр дүн бэлэн боллоо. 6 нэр дэвшигчтэй харьцуулсан.");
  await expect(status).toHaveAttribute("data-same", "yes");

  await page.getByRole("button", { name: "Хариултаа устгах" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(status).toHaveText("Үр дүн харахын тулд эхлээд асуулгад хариулна уу.");

  await withAnswers(page, "/nuutslal");
  await page.getByRole("button", { name: "Хариултаа устгах" }).click();
  await expect(page.locator("main").getByRole("status")).toBeFocused();
});

test("trying again keeps the focus on the page", async ({ page }) => {
  await page.route("**/api/v1/match", (route) => route.abort());
  await withAnswers(page, "/ur-dun");
  await page.getByRole("button", { name: "Дахин оролдох" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

for (const path of ["/", "/asuulga", "/ur-dun", "/argachlal", "/nuutslal"]) {
  test(`${path} fits 320 px, which is 1280 px at 400 % zoom`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await withAnswers(page, path);
    await page.waitForLoadState("networkidle");

    expect(await tooWide(page)).toEqual([]);
  });
}

for (const path of ["/", "/asuulga", "/ur-dun", "/argachlal", "/nuutslal"]) {
  test(`${path} fits a 360 px phone with letters one and a half times as large`, async ({
    page,
  }) => {
    // The setting of the browser, not a zoom: rem and the media queries follow it.
    const devtools = await page.context().newCDPSession(page);
    await devtools.send("Page.enable");
    await devtools.send("Page.setFontSizes", { fontSizes: { standard: 24, fixed: 20 } });
    // Ten pixels less than the phone has: Linux and Android draw the same letters a little wider.
    await page.setViewportSize({ width: 350, height: 740 });
    // After one answer the next question has three buttons, after three the way on appears.
    for (const answers of [1, 3, 12]) {
      await withAnswers(page, path, Object.fromEntries(Object.entries(EXAMPLE).slice(0, answers)));
      await page.waitForLoadState("networkidle");
      expect(await tooWide(page)).toEqual([]);
    }
  });
}

test("every number of the worked example has its own column header", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/argachlal");

  // A cell that only some rows hide moves every header one column on for a screen reader.
  const cells = await page
    .locator(".example tr")
    .evaluateAll((rows) =>
      rows.map(
        (row) => [...row.children].filter((cell) => !cell.matches("[aria-hidden=true]")).length,
      ),
    );
  expect(new Set(cells)).toEqual(new Set([4]));
});

test("on a narrow screen the gaps of the worked example can be reached", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/argachlal");
  const region = page.getByRole("region", { name: /Нэр дэвшигч Д-тэй/ });
  await region.focus();

  await region.evaluate((element) => element.scrollTo({ left: 1000, behavior: "instant" }));

  await expect(region.getByRole("cell", { name: "2", exact: true })).toBeInViewport({
    ratio: 0.99,
  });
});

test("print shows the finished story, in landscape too", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.emulateMedia({ media: "print" });

  const parts = page.locator(".story [data-part]");
  const opacities = await parts.evaluateAll((all) => all.map((e) => getComputedStyle(e).opacity));
  expect(new Set(opacities)).toEqual(new Set(["1"]));
  const colours = page.locator(".graphic").first();
  await expect(colours).toHaveCSS("print-color-adjust", "exact");
});

test("the line and its points exist in high contrast mode", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  await withAnswers(page, "/ur-dun");
  await expect(page.getByRole("article")).toHaveCount(6);

  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const fills = await page
    .locator(".graphic .fill")
    .evaluateAll((all) => all.map((element) => getComputedStyle(element).backgroundColor));
  expect(fills.length).toBeGreaterThanOrEqual(5);
  expect(fills).not.toContain(background);
  // The candidate is filled, the visitor has a thick edge: neither needs the yellow.
  await page.locator("article summary").first().click();
  const card = page.getByRole("article").first();
  await expect(card.locator("li .mark-candidate").first()).not.toHaveCSS(
    "background-color",
    background,
  );
  const you = card.locator("li .mark-you").first();
  await expect(you).toHaveCSS("border-top-width", "4px");
  await expect(you).not.toHaveCSS("border-top-color", background);
});

test("an unknown address has its own title", async ({ page }) => {
  await page.goto("/baihgui-huudas");

  await expect(page).toHaveTitle(/^Ийм хуудас алга/);
});

test("the last step says when answers are missing and shows where to add them", async ({
  page,
}) => {
  await openQuestionnaire(page);
  await answerAll(page, Object.fromEntries(Object.entries(EXAMPLE).slice(0, 5)));

  await expect(page.getByText(/дор хаяж 6 асуултын хариулт хэрэгтэй.*5 асуултад/)).toBeVisible();
  await expect(page.locator("details")).toHaveAttribute("open");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the privacy page does not claim that nothing is stored", async ({ page }) => {
    await page.goto("/nuutslal");

    await expect(page.getByText("Энэ табд хадгалагдсан хариулт алга.")).toHaveCount(0);
  });

  for (const path of ["/asuulga", "/ur-dun"]) {
    test(`${path} says why nothing happens`, async ({ page }) => {
      await page.goto(path);

      await expect(page.getByText(/Асуулга ажиллахад JavaScript хэрэгтэй/)).toBeVisible();
      await expect(page.getByText("Нийцлийг тооцож байна")).toHaveCount(0);
    });
  }
});

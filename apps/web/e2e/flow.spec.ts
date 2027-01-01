import { expect, type Page, test } from "@playwright/test";
import { answer, answerAll, EXAMPLE, openQuestionnaire, questions, ready } from "./visitor";

const cards = (page: Page) => page.getByRole("article");
const names = (page: Page) => cards(page).getByRole("heading").allInnerTexts();
const submit = (page: Page) => page.getByRole("button", { name: "Үр дүн харах" }).click();

test("a visitor answers, sees the match with its sources and can change an answer", async ({
  page,
}) => {
  await openQuestionnaire(page);
  await answerAll(page);
  await submit(page);

  await expect(cards(page)).toHaveCount(6, { timeout: 2_000 });
  expect(await names(page)).toEqual(["А", "Г", "В", "Д", "Б", "Е"].map((n) => `Нэр дэвшигч ${n}`));
  const percents = ["90", "81", "65", "40", "35"];
  for (const [index, percent] of percents.entries()) {
    await expect(cards(page).nth(index).getByLabel(`Нийцэл ${percent} хувь`)).toBeVisible();
  }
  await expect(cards(page).last()).toContainText("Мэдээлэл хангалтгүй");

  const first = cards(page).first();
  await first.getByText("Асуулт бүрээр харах").click();
  await expect(first.getByRole("blockquote")).toHaveCount(12);
  for (const link of await first.getByRole("blockquote").getByRole("link").all()) {
    expect(await link.getAttribute("href")).toMatch(/^https:\/\/example\.org\//);
    await expect(link).toHaveText(/, \d{4}\.\d{2}\.\d{2}$/);
  }

  await page.getByLabel("Нэрээр").check();
  expect(await names(page)).toEqual(["А", "Б", "В", "Г", "Д", "Е"].map((n) => `Нэр дэвшигч ${n}`));

  await page.getByRole("link", { name: "Хариултаа засах" }).click();
  await page.getByText("Хариултаа шалгах, засах").click();
  await page.getByRole("button", { name: /Өндөр орлоготой иргэн/ }).click();
  await expect(page.getByLabel("Бүрэн санал нийлнэ")).toBeChecked();
  await answer(page, -2);
  await submit(page);
  await expect(cards(page).nth(0).getByLabel("Нийцэл 81 хувь")).toBeVisible();
  await expect(cards(page).nth(1).getByLabel("Нийцэл 75 хувь")).toBeVisible();
});

test("the card names every equally close topic and blames nobody for a skipped one", async ({
  page,
}) => {
  const explanation = (name: string) =>
    page.getByRole("article", { name }).locator("p", { hasText: "Хамгийн ойр сэдэв" });
  await openQuestionnaire(page);
  await answerAll(page);
  await submit(page);
  await expect(explanation("Нэр дэвшигч Д")).toHaveText(
    "Хамгийн ойр сэдэв: «Эдийн засаг, татвар». Хамгийн зөрүүтэй сэдэв: " +
      "«Боловсрол, эрүүл мэнд, нийгмийн хамгаалал», «Байгаль орчин, эрчим хүч, уул уурхай», " +
      "«Төрийн засаглал».",
  );

  const skipped = ["elect-governors", "dual-mandate", "district-seats"];
  await page.evaluate((codes) => {
    const stored = JSON.parse(sessionStorage.getItem("niitsel.answers.v1") ?? "{}");
    for (const code of codes) stored.answers[code] = "skipped";
    sessionStorage.setItem("niitsel.answers.v1", JSON.stringify(stored));
  }, skipped);
  await page.reload();
  const governance = cards(page).locator("dl > div", { hasText: "Төрийн засаглал" });
  await expect(governance).toHaveText(Array(6).fill("Төрийн засаглалХарьцуулаагүй"));
});

test("the importance of a topic changes the result", async ({ page }) => {
  await openQuestionnaire(page);
  await answerAll(page);
  const topic = (name: string) => page.getByRole("group", { name });
  await topic("Эдийн засаг, татвар").getByLabel("Их").check();
  await topic("Байгаль орчин, эрчим хүч, уул уурхай").getByLabel("Их").check();
  await topic("Төрийн засаглал").getByLabel("Бага").check();
  await submit(page);

  for (const percent of ["90", "80", "63", "45", "26"]) {
    await expect(page.getByLabel(`Нийцэл ${percent} хувь`)).toBeVisible();
  }
});

test("every candidate gets the same card", async ({ page }) => {
  await openQuestionnaire(page);
  await answerAll(page);
  await submit(page);
  await expect(cards(page)).toHaveCount(6);

  const looks = await cards(page).evaluateAll((elements) =>
    elements.map((element) => {
      const card = element.parentElement as HTMLElement;
      const { backgroundColor, boxShadow, padding } = getComputedStyle(card);
      return JSON.stringify({
        backgroundColor,
        boxShadow,
        padding,
        width: card.offsetWidth,
        heading: getComputedStyle(element.querySelector("h2") as HTMLElement).font,
        topics: [...element.querySelectorAll("dt")].map((topic) => topic.textContent),
        questions: element.querySelectorAll("ol > li").length,
      });
    }),
  );
  expect(new Set(looks).size).toBe(1);
});

test("answers stay in this tab and never reach an address, a cookie or localStorage", async ({
  page,
  context,
}) => {
  const requests: { url: string; method: string; body: string | null }[] = [];
  page.on("request", (request) =>
    requests.push({ url: request.url(), method: request.method(), body: request.postData() }),
  );
  await openQuestionnaire(page);
  await answerAll(page);
  await submit(page);
  await expect(cards(page)).toHaveCount(6);

  expect(new URL(page.url()).search + new URL(page.url()).hash).toBe("");
  const origin = new URL(page.url()).origin;
  expect(requests.filter(({ url }) => !url.startsWith(origin) && !url.startsWith("data:"))).toEqual(
    [],
  );
  const codes = new RegExp(questions.map(({ code }) => code).join("|"));
  expect(requests.filter(({ url }) => codes.test(url))).toEqual([]);
  const withAnswers = requests.filter(({ body }) => body !== null && codes.test(body));
  expect(withAnswers.map(({ url, method }) => [method, new URL(url).pathname])).toEqual([
    ["POST", "/api/v1/match"],
  ]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual(["niitsel.answers.v1"]);

  await page.reload();
  await expect(cards(page)).toHaveCount(6);
  const otherTab = await context.newPage();
  await otherTab.goto("/ur-dun");
  await expect(
    otherTab.getByText("Үр дүн харахын тулд эхлээд асуулгад хариулна уу."),
  ).toBeVisible();

  await page.getByRole("button", { name: "Хариултаа устгах" }).click();
  await expect(page.getByRole("link", { name: "Асуулга эхлүүлэх" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});

test("too few answers give no result, and one more answer from the list is enough", async ({
  page,
}) => {
  await openQuestionnaire(page);
  const some = Object.fromEntries(Object.entries(EXAMPLE).slice(0, 5));
  await answerAll(page, some);
  await submit(page);

  await expect(page.getByText(/дор хаяж 6 асуултын хариулт хэрэгтэй.*5 асуултад/)).toBeVisible();
  await expect(cards(page)).toHaveCount(0);

  await page.getByRole("link", { name: "Асуулга руу очих" }).click();
  await page
    .getByRole("button", { name: /Алгассан$/ })
    .first()
    .click();
  await answer(page, 1);
  await submit(page);

  await expect(cards(page)).toHaveCount(6);
});

test("when the API is down the answers stay and the visitor can try again", async ({ page }) => {
  await page.route("**/api/v1/match", (route) => route.abort());
  await openQuestionnaire(page);
  await answerAll(page);
  await submit(page);
  await expect(page.getByText(/Үр дүнг одоогоор тооцож чадсангүй/)).toBeVisible();

  await page.unroute("**/api/v1/match");
  await page.getByRole("button", { name: "Дахин оролдох" }).click();

  await expect(cards(page)).toHaveCount(6);
});

test("the questionnaire works with the keyboard alone", async ({ page }) => {
  await openQuestionnaire(page);
  await page.getByRole("radio").first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByLabel("Санал нийлэхгүй", { exact: true })).toBeChecked();
  await page.keyboard.press("Enter");

  await expect(page.getByText("Асуулт 2 / 12")).toBeVisible();
  await expect(page.locator("fieldset")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio").first()).toBeFocused();
});

test("an answer chosen before the scripts have arrived is kept", async ({ page }) => {
  let release = () => {};
  const arrived = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/static/**/*.js", async (route) => {
    await arrived;
    await route.continue();
  });
  await page.goto("/asuulga", { waitUntil: "commit" });
  await page.getByLabel("Бүрэн санал нийлнэ").check();
  release();
  await ready(page);

  await page.getByRole("button", { name: "Дараах" }).click();

  await expect(page.getByText("Асуулт 2 / 12")).toBeVisible();
});

const stored = (page: Page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("niitsel.answers.v1") ?? "{}").answers);

test("a page that the browser builds again keeps every answer in its place", async ({ page }) => {
  await openQuestionnaire(page);
  await answer(page, 2);
  await answer(page, 1);
  await page.getByLabel("Огт санал нийлэхгүй").check();
  const before = await stored(page);

  // A page of another address and Back: the browser rebuilds the page and may restore its forms.
  await page.goto("/robots.txt");
  await page.goBack();
  await ready(page);

  await expect(page.getByText("Асуулт 4 / 12")).toBeVisible();
  expect(await stored(page)).toEqual(before);
});

test("a page from the back-forward cache does not bring deleted answers back", async ({ page }) => {
  await openQuestionnaire(page);
  await answer(page, 2);
  await answer(page, 1);

  // The answers are deleted on another page of this tab, then the visitor presses Back.
  await page.evaluate(() => {
    sessionStorage.clear();
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });

  await expect(page.getByText("Асуулт 1 / 12")).toBeVisible();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await answer(page, -1);
  expect(await stored(page)).toEqual({ [questions[0]?.code ?? ""]: -1 });
});

test("Back from a source link finds the result as it was left", async ({ page }) => {
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/v1/match")) requests += 1;
  });
  await openQuestionnaire(page);
  await answerAll(page);
  await submit(page);
  await page.getByLabel("Нэрээр").check();
  await cards(page).nth(2).locator("summary").click();

  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );

  await expect(cards(page).nth(2).locator("details")).toHaveAttribute("open");
  await expect(page.getByLabel("Нэрээр")).toBeChecked();
  expect(requests).toBe(1);
});

test("the result page works in a browser without AbortSignal.any", async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(AbortSignal, "any"));
  await openQuestionnaire(page);
  await answerAll(page);
  await submit(page);

  await expect(cards(page)).toHaveCount(6);
});

test("the answers can be deleted on the privacy page", async ({ page }) => {
  await openQuestionnaire(page);
  await answer(page, 2);
  await page.goto("/nuutslal");

  await page.getByRole("button", { name: "Хариултаа устгах" }).click();

  await expect(page.getByText("Энэ табд хадгалагдсан хариулт алга.")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("a submitted answer does not appear in the address", async ({ page }) => {
    await page.goto("/asuulga");
    await page.getByLabel("Бүрэн санал нийлнэ").check();
    await page.getByRole("button", { name: "Дараах" }).click();

    expect(new URL(page.url()).search).toBe("");
    await expect(page.getByText(questions[0]?.text ?? "")).toBeVisible();
  });
});

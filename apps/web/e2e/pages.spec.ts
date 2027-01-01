import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { answerAll, openQuestionnaire } from "./visitor";

const PAGES = ["/", "/asuulga", "/ur-dun", "/argachlal", "/nuutslal", "/baihgui-huudas"];

for (const path of PAGES) {
  test(`${path} is accessible, closed to search engines and fits a 360 px phone`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (event) => {
        document.documentElement.dataset.blocked = event.blockedURI;
      });
    });
    const response = await page.goto(path);
    expect(response?.headers()["content-security-policy"]).toContain("default-src 'self'");
    await expect(page.locator("html")).not.toHaveAttribute("data-blocked");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByText("Жишээ өгөгдөл", { exact: true })).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.setViewportSize({ width: 360, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  });
}

test("another site cannot show the pages in a frame", async ({ request }) => {
  const headers = (await request.get("/asuulga")).headers();

  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toContain("form-action 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
});

test("the browser refuses to send anything to another site", async ({ page }) => {
  await page.goto("/asuulga");

  const directive = await page.evaluate(
    () =>
      new Promise((resolve) => {
        document.addEventListener("securitypolicyviolation", (event) =>
          resolve(event.effectiveDirective),
        );
        navigator.sendBeacon("https://example.org/", "answers");
      }),
  );

  expect(directive).toBe("connect-src");
});

test("the result page is accessible with all details open", async ({ page }) => {
  await openQuestionnaire(page);
  await answerAll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Үр дүн харах" }).click();
  await expect(page.getByRole("article")).toHaveCount(6);
  await page.evaluate(() => {
    for (const details of document.querySelectorAll("details")) details.open = true;
  });

  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("Mongolian letters and the tugrik sign come from the page's own fonts", async ({ page }) => {
  await page.goto("/argachlal");
  await page.evaluate(() => {
    for (const tag of ["h1", "p"]) {
      const element = document.createElement(tag);
      element.id = `letters-${tag}`;
      element.textContent = "Өө Үү Ёё Йй ₮";
      document.querySelector("main")?.prepend(element);
    }
  });
  await page.evaluate(() => document.fonts.ready);

  const devtools = await page.context().newCDPSession(page);
  await devtools.send("DOM.enable");
  await devtools.send("CSS.enable");
  const { root } = await devtools.send("DOM.getDocument");
  for (const [selector, family] of [
    ["#letters-h1", "Manrope"],
    ["#letters-p", "Inter"],
  ] as const) {
    const { nodeId } = await devtools.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await devtools.send("CSS.getPlatformFontsForNode", { nodeId });
    // A variable font reports the name of its first instance, such as "Manrope ExtraLight".
    expect(fonts.map((font) => [font.familyName.split(" ")[0], font.isCustomFont])).toEqual([
      [family, true],
    ]);
  }
});

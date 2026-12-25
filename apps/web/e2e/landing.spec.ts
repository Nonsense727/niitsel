import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("landing opens, is accessible and is not indexed", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Таны үзэл бодол хэнийхтэй ойр вэ?",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("the web app reaches the API on the same address", async ({ request }) => {
  const response = await request.get("/api/health");

  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: "ok" });
});

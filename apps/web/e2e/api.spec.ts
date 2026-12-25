import { expect, test } from "@playwright/test";

test("the web app reaches the API on the same address", async ({ request }) => {
  const response = await request.get("/api/health");

  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: "ok" });
});

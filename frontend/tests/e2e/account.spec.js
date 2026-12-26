// @ts-check
import { expect, test } from "@playwright/test";

const CHILD = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Sam",
  latest_assessment_completed_at: null,
  domain_scores: [],
};

/** Signs in through the magic-link URL against a stubbed API. Returns the requests it received. */
async function signIn(page, { children }) {
  const calls = [];
  // Match any host: VITE_API_URL differs between machines, and tests must never reach a real API
  await page.route((url) => url.port !== "4173", async (route) => {
    const request = route.request();
    if (request.resourceType() !== "fetch") return route.abort();
    const path = new URL(request.url()).pathname;
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    calls.push(`${request.method()} ${path}`);
    const reply = (json, status = 200) => route.fulfill({ status, headers, json });
    if (path === "/auth/verify") return reply({ access_token: "a", refresh_token: "r" });
    if (path === "/auth/account") return route.fulfill({ status: 204, headers });
    if (path === "/children" && request.method() === "POST") return reply(CHILD, 201);
    if (path === "/children") return reply(children);
    if (path === `/children/${CHILD.id}`) return reply(CHILD);
    if (path.endsWith("/journal")) return reply({ entries: [] });
    if (path.endsWith("/resource-interactions")) return reply({ interactions: [] });
    return reply({ detail: "not stubbed" }, 404);
  });
  await page.goto("/auth/verify?token=test");
  return calls;
}

test("a new account can add a child", async ({ page }) => {
  const calls = await signIn(page, { children: [] });
  await page.getByLabel(/name or nickname/i).fill("Sam");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("button", { name: "Get started" })).toBeVisible();
  expect(calls).toContain("POST /children");
});

test("deleting an account asks first, then clears this browser", async ({ page }) => {
  const calls = await signIn(page, { children: [CHILD] });
  await page.getByRole("button", { name: "Delete account" }).click();
  expect(calls).not.toContain("DELETE /auth/account");
  await page.getByRole("button", { name: "Yes, delete everything" }).click();
  await expect(page.getByRole("button", { name: "Get started" })).toBeVisible();
  expect(calls).toContain("DELETE /auth/account");
  const tokens = await page.evaluate(() => localStorage.getItem("polaris_access_token"));
  expect(tokens).toBeNull();
});

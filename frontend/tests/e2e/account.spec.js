// @ts-check
import { expect, test } from "@playwright/test";

const CHILD = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Sam",
  latest_assessment_completed_at: null,
  domain_scores: [],
};

const suggestBodies = [];
const saved = [];
const deepDives = [];
const interactionStates = [];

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
    if (path === "/journal/suggest") {
      suggestBodies.push(request.postDataJSON());
      return reply({ domain_tag: "Sensory Processing", intensity: 4, summary: "Ran from a loud hand dryer." });
    }
    if (path.endsWith("/journal") && request.method() === "POST") {
      saved.push(request.postDataJSON());
      return reply({ id: "e1", created_at: new Date(), occurred_at: new Date(), ...request.postDataJSON() }, 201);
    }
    if (path.endsWith("/journal")) return reply({ entries: [] });
    if (path.endsWith("/complete-domain")) {
      deepDives.push(request.postDataJSON());
      return reply({ id: "a1" });
    }
    if (path.endsWith("/interaction")) {
      interactionStates.push(request.postDataJSON().state);
      return reply({});
    }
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

/** Signs in and jumps to a finished assessment instead of answering every question again. */
async function openSupportPlan(page) {
  await signIn(page, { children: [CHILD] });
  await expect(page.getByRole("heading", { name: "Sam" })).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem("polaris_consent", JSON.stringify({ version: 1, analytics: false }));
    localStorage.setItem("polaris_phase", JSON.stringify("adaptive"));
    localStorage.setItem("polaris_currentIndex", "99");
    localStorage.setItem("polaris_universalAnswers", JSON.stringify({ responds_to_name: "Never" }));
    localStorage.setItem("polaris_activeAssessmentId", JSON.stringify("a1"));
  });
  await page.goto("/");
}

test("a deep dive saves the parent's answers to their account", async ({ page }) => {
  await openSupportPlan(page);
  await page.getByRole("button", { name: "Deep dive" }).first().click();
  const heading = page.getByRole("heading", { level: 1 });
  while (await page.getByText("Deep assessment").isVisible()) {
    const before = (await heading.textContent()) ?? "";
    await page.getByRole("button", { name: "Rarely", exact: true }).click();
    await expect(heading.filter({ hasText: before })).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: "Redo assessment" })).toBeVisible();
  expect(deepDives).toHaveLength(1);
  expect(Object.keys(deepDives[0]).length).toBeGreaterThan(5);
  expect(new Set(Object.values(deepDives[0]))).toEqual(new Set(["Rarely"]));
});

test("a saved next step can be un-saved", async ({ page }) => {
  await openSupportPlan(page);
  const card = page.locator(".startHereCard").first();
  await card.getByRole("button", { name: "+ Save" }).click();
  await card.getByRole("button", { name: "✓ Saved" }).click();
  await expect(card.getByRole("button", { name: "+ Save" })).toBeVisible();
  await expect.poll(() => interactionStates).toEqual(["saved", "viewed"]);
});

test("journal suggestions are reviewed and edited before saving", async ({ page }) => {
  await openSupportPlan(page);
  await page.getByRole("button", { name: /Journal/ }).click();
  await page.getByRole("button", { name: /Challenging moment/ }).click();

  const text = "The hand dryer was so loud she ran out.";
  await page.getByLabel(/Describe it/).fill(text);
  expect(suggestBodies).toEqual([]); // nothing is sent until the parent asks
  await page.getByRole("button", { name: "Suggest" }).click();

  await expect(page.getByText(/AI suggestions and can be wrong/)).toBeVisible();
  expect(suggestBodies).toEqual([{ text }]);
  expect(saved).toEqual([]);
  await page.getByRole("button", { name: /^Intensity 2/ }).click();
  await page.getByRole("button", { name: "Save entry" }).click();
  await expect(page.getByText("Ran from a loud hand dryer.")).toBeVisible();
  expect(saved[0]).toMatchObject({
    domain_tag: "Sensory Processing",
    intensity: 2,
    free_text: text,
    structured_fields: { summary: "Ran from a loud hand dryer." },
  });
});

// @ts-check
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { completeAssessment, startAssessment } from "./helpers.js";

async function expectAccessible(page) {
  // Let entrance animations finish, since a half-faded element fails contrast
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target} ${n.any[0]?.message ?? ""}`))
  ).toEqual([]);
}

test("welcome, consent and sign-in screens are accessible", async ({ page }) => {
  await page.goto("/");
  await expectAccessible(page);
  await page.getByRole("button", { name: "Get started" }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expectAccessible(page);
});

test("question screens are accessible", async ({ page }) => {
  await startAssessment(page);
  await expectAccessible(page);
  await page.locator(".optionButton").first().click();
  await expect(page.locator(".questionCount")).toHaveText(/^2 /);
  await page.locator(".optionButton").first().click();
  await expectAccessible(page);
});

test("support plan, resource, journal and progress are accessible", async ({ page }) => {
  await startAssessment(page);
  await completeAssessment(page);
  await expectAccessible(page);

  await page.locator(".recommendationCard__main").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: /Journal/ }).click();
  await page.getByRole("button", { name: /Challenging moment/ }).click();
  await page.getByRole("button", { name: "Sensory Processing" }).click();
  await page.getByRole("button", { name: /^Intensity 3/ }).click();
  await page.getByLabel(/What happened/).fill("The hand dryer was too loud.");
  await expectAccessible(page);
  await page.getByRole("button", { name: "Save entry" }).click();
  await expect(page.getByText("The hand dryer was too loud.")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: /Support Plan|Back/ }).first().click();
  await page.getByRole("button", { name: /Progress/ }).click();
  await expectAccessible(page);
});

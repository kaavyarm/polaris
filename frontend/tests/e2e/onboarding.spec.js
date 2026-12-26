// @ts-check
import { test, expect } from "@playwright/test";
import { completeAssessment, startAssessment } from "./helpers.js";

// ── Onboarding flow ───────────────────────────────────────────────────────────

test.beforeEach(async ({ page }) => {
  await startAssessment(page);
});

test("shows first assessment question after the welcome screen", async ({ page }) => {
  await expect(page.locator(".optionButton").first()).toBeVisible();
  await expect(page.locator(".questionCount")).toHaveText(/^1 \/ \d+$/);
});

test("progress bar advances with each answer", async ({ page }) => {
  const fill = page.locator(".progressFill");
  await expect(fill).toHaveAttribute("style", /width: 0%/);
  await page.locator(".optionButton").first().click();
  await expect(fill).not.toHaveAttribute("style", /width: 0%/);
});

test("question count increments after answering", async ({ page }) => {
  await page.locator(".optionButton").first().click();
  await expect(page.locator(".questionCount")).toHaveText(/^2 \/ \d+$/);
});

test("completes full assessment and reaches recommendations", async ({ page }) => {
  await completeAssessment(page);
  await expect(page.getByText("Your Support Plan")).toBeVisible({ timeout: 5000 });
});

test("recommendations page shows resource sections", async ({ page }) => {
  await completeAssessment(page);
  await expect(page.locator(".recommendationSection").first()).toBeVisible();
});

test("restart confirmation clears assessment", async ({ page }) => {
  await completeAssessment(page);

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /start over/i }).click();

  await expect(page.getByRole("button", { name: "Get started" })).toBeVisible();
  await page.getByRole("button", { name: "Get started" }).click();
  await expect(page.locator(".questionCount")).toHaveText(/^1 \/ \d+$/);
});

test("multi-select question accepts multiple selections before continuing", async ({ page }) => {
  await page.locator(".optionButton").first().click(); // question 1 is single-choice

  const continueBtn = page.getByRole("button", { name: "Continue" });
  await expect(continueBtn).toBeDisabled();

  const options = page.locator(".optionButton");
  await options.nth(0).click();
  await options.nth(1).click();
  await expect(options.nth(0)).toHaveClass(/selected/);
  await expect(options.nth(1)).toHaveClass(/selected/);

  await continueBtn.click();
  await expect(page.locator(".questionCount")).toHaveText(/^3 \/ \d+$/);
});

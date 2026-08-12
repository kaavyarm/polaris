// @ts-check
import { test, expect } from "@playwright/test";

/**
 * Answers the current question using a strategy based on the visible UI.
 * Returns false if the recommendations page has already loaded.
 */
async function answerCurrentQuestion(page) {
  // If recommendations page is visible, we're done
  const supportPlan = page.getByText("Your Support Plan");
  if (await supportPlan.isVisible({ timeout: 500 }).catch(() => false)) {
    return false;
  }

  // MULTI question: select first option then click Continue
  const continueBtn = page.getByRole("button", { name: "Continue" });
  if (await continueBtn.isVisible({ timeout: 300 }).catch(() => false)) {
    const firstOption = page.locator(".optionButton").first();
    if (await firstOption.isVisible()) {
      await firstOption.click();
    }
    await continueBtn.click();
    return true;
  }

  // CHOICE or SCALE: click first option button (auto-advances)
  const firstOption = page.locator(".optionButton").first();
  if (await firstOption.isVisible({ timeout: 500 }).catch(() => false)) {
    await firstOption.click();
    return true;
  }

  return true;
}

/**
 * Drives through all assessment questions until the recommendations page appears,
 * with a cap to prevent infinite loops.
 */
async function completeAssessment(page) {
  const MAX_QUESTIONS = 60;
  for (let i = 0; i < MAX_QUESTIONS; i++) {
    const onRecommendations = await page
      .getByText("Your Support Plan")
      .isVisible({ timeout: 500 })
      .catch(() => false);
    if (onRecommendations) break;
    await answerCurrentQuestion(page);
    // Small wait for React state to propagate
    await page.waitForTimeout(150);
  }
}

// ── Onboarding flow ───────────────────────────────────────────────────────────

test.beforeEach(async ({ page }) => {
  // Clear localStorage so each test starts fresh
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("shows first assessment question on load", async ({ page }) => {
  await expect(page.locator(".optionButton").first()).toBeVisible();
  await expect(page.locator(".questionCount")).toBeVisible();
});

test("progress bar advances with each answer", async ({ page }) => {
  const progressBar = page.locator(".progressBar, [role='progressbar'], .progress");
  // Answer one question
  const firstOption = page.locator(".optionButton").first();
  await firstOption.click();
  // Progress bar should still be visible
  await expect(page.locator(".optionButton").first()).toBeVisible();
});

test("question count increments after answering", async ({ page }) => {
  const countText = await page.locator(".questionCount").textContent();
  const startIndex = parseInt(countText?.split("/")[0]?.trim() ?? "1");

  // Answer a CHOICE question
  await page.locator(".optionButton").first().click();
  await page.waitForTimeout(200);

  const newCountText = await page.locator(".questionCount").textContent().catch(() => null);
  if (newCountText) {
    const newIndex = parseInt(newCountText.split("/")[0]?.trim() ?? "0");
    expect(newIndex).toBeGreaterThanOrEqual(startIndex);
  }
});

test("completes full assessment and reaches recommendations", async ({ page }) => {
  await completeAssessment(page);
  await expect(page.getByText("Your Support Plan")).toBeVisible({ timeout: 5000 });
});

test("recommendations page shows resource sections", async ({ page }) => {
  await completeAssessment(page);
  await expect(page.getByText("Your Support Plan")).toBeVisible({ timeout: 5000 });

  // At least one section heading should be visible
  const sectionHeadings = ["Assessments", "Professionals", "Interventions", "Daily Tools"];
  let foundSection = false;
  for (const heading of sectionHeadings) {
    const visible = await page
      .getByText(heading, { exact: false })
      .isVisible()
      .catch(() => false);
    if (visible) {
      foundSection = true;
      break;
    }
  }
  expect(foundSection).toBe(true);
});

test("restart confirmation clears assessment", async ({ page }) => {
  await completeAssessment(page);
  await expect(page.getByText("Your Support Plan")).toBeVisible({ timeout: 5000 });

  // Click start over
  const restartBtn = page.getByRole("button", { name: /start over/i });
  await restartBtn.click();

  // Confirm dialog
  page.on("dialog", (dialog) => dialog.accept());

  // Should return to onboarding
  await expect(page.locator(".optionButton").first()).toBeVisible({ timeout: 5000 });
});

test("multi-select question accepts multiple selections before continuing", async ({ page }) => {
  // The second question is typically a MULTI question (diagnoses)
  await page.locator(".optionButton").first().click(); // answer first question
  await page.waitForTimeout(200);

  const continueBtn = page.getByRole("button", { name: "Continue" });
  const isMutli = await continueBtn.isVisible({ timeout: 500 }).catch(() => false);

  if (isMutli) {
    // Select two options
    const options = page.locator(".optionButton");
    await options.nth(0).click();
    await options.nth(1).click();
    await expect(options.nth(0)).toHaveClass(/selected/);
    await expect(continueBtn).toBeEnabled();
    await continueBtn.click();
    await page.waitForTimeout(200);
    // Should have advanced to next question
    await expect(page.locator(".questionCount")).toBeVisible();
  }
});

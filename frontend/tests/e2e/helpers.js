import { expect } from "@playwright/test";

const planHeading = (page) => page.getByRole("heading", { name: "Your Support Plan" });

/** Opens the app with empty storage and clicks through the welcome and consent screens. */
export async function startAssessment(page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByRole("checkbox", { name: /parent or legal guardian/ }).check();
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await expect(page.locator(".questionCount")).toBeVisible();
}

/** Answers every question with its first option until the support plan appears. */
export async function completeAssessment(page) {
  const MAX_QUESTIONS = 60;
  const question = page.locator(".questionWrap h1");

  for (let i = 0; i < MAX_QUESTIONS; i++) {
    await expect(planHeading(page).or(question)).toBeVisible();
    if (await planHeading(page).isVisible()) return;

    const before = await question.textContent();
    // Multi-select questions need Continue; the rest advance on click, so check first
    const continueBtn = page.getByRole("button", { name: "Continue" });
    const isMulti = await continueBtn.isVisible();
    await page.locator(".optionButton").first().click();
    if (isMulti) await continueBtn.click();
    // Wait for the next question (or the plan) before answering again
    await expect(question.filter({ hasText: before })).toHaveCount(0);
  }
  await expect(planHeading(page)).toBeVisible();
}

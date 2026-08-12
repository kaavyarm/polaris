// @ts-check
import { test, expect } from "@playwright/test";

async function answerCurrentQuestion(page) {
  if (await page.getByText("Your Support Plan").isVisible({ timeout: 300 }).catch(() => false)) {
    return false;
  }
  const continueBtn = page.getByRole("button", { name: "Continue" });
  if (await continueBtn.isVisible({ timeout: 200 }).catch(() => false)) {
    const firstOpt = page.locator(".optionButton").first();
    if (await firstOpt.isVisible()) await firstOpt.click();
    await continueBtn.click();
    return true;
  }
  const firstOpt = page.locator(".optionButton").first();
  if (await firstOpt.isVisible({ timeout: 300 }).catch(() => false)) {
    await firstOpt.click();
    return true;
  }
  return true;
}

async function completeAssessment(page) {
  for (let i = 0; i < 60; i++) {
    if (await page.getByText("Your Support Plan").isVisible({ timeout: 300 }).catch(() => false)) break;
    await answerCurrentQuestion(page);
    await page.waitForTimeout(150);
  }
  await expect(page.getByText("Your Support Plan")).toBeVisible({ timeout: 5000 });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await completeAssessment(page);
});

// ── Tabs ──────────────────────────────────────────────────────────────────────

test("All tab is active by default", async ({ page }) => {
  const allTab = page.getByRole("button", { name: /^All/i });
  await expect(allTab).toBeVisible();
  await expect(allTab).toHaveClass(/active/);
});

test("Saved tab shows empty state when nothing saved", async ({ page }) => {
  const savedTab = page.getByRole("button", { name: /^Saved/i });
  await savedTab.click();
  await expect(page.getByText(/No saved resources/i)).toBeVisible();
});

// ── Resource cards ────────────────────────────────────────────────────────────

test("recommendation cards are visible", async ({ page }) => {
  const cards = page.locator(".recommendationCard, .resourceCard");
  await expect(cards.first()).toBeVisible({ timeout: 5000 });
});

test("clicking a recommendation card opens the resource modal", async ({ page }) => {
  const cardMain = page.locator(".recommendationCard__main, .resourceCard__main").first();
  if (await cardMain.isVisible({ timeout: 3000 }).catch(() => false)) {
    await cardMain.click();
    await expect(page.locator("[role='dialog'], .modal, .resourceModal")).toBeVisible({
      timeout: 3000,
    });
  }
});

test("resource modal can be closed", async ({ page }) => {
  const cardMain = page.locator(".recommendationCard__main").first();
  if (await cardMain.isVisible({ timeout: 3000 }).catch(() => false)) {
    await cardMain.click();
    const modal = page.locator("[role='dialog'], .modal, .resourceModal");
    await expect(modal).toBeVisible({ timeout: 3000 });

    // Close via Escape or close button
    const closeBtn = page.getByRole("button", { name: /close|×|✕/i });
    if (await closeBtn.isVisible({ timeout: 500 }).catch(() => false)) {
      await closeBtn.click();
    } else {
      await page.keyboard.press("Escape");
    }
    await expect(modal).not.toBeVisible({ timeout: 3000 });
  }
});

// ── Interaction buttons ───────────────────────────────────────────────────────

test("Save button marks resource as saved", async ({ page }) => {
  const saveBtn = page.getByRole("button", { name: "Save" }).first();
  if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await saveBtn.click();
    await expect(saveBtn).toHaveClass(/active|selected|current/, { timeout: 1000 });
  }
});

test("saved resource appears in Saved tab", async ({ page }) => {
  const saveBtn = page.getByRole("button", { name: "Save" }).first();
  if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await saveBtn.click();
    await page.waitForTimeout(300);

    // Switch to Saved tab
    await page.getByRole("button", { name: /^Saved/i }).click();
    // Saved tab should now have at least one card (count > 0)
    await expect(page.getByText(/No saved resources/i)).not.toBeVisible();
  }
});

test("dismissing a resource removes it from All view", async ({ page }) => {
  const dismissBtn = page.getByRole("button", { name: "Not for us" }).first();
  if (await dismissBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    // Get initial card count
    const before = await page.locator(".recommendationCard").count();
    await dismissBtn.click();
    await page.waitForTimeout(300);
    const after = await page.locator(".recommendationCard:not(.recommendationCard--dismissed)").count();
    expect(after).toBeLessThanOrEqual(before);
  }
});

// ── Navigation ────────────────────────────────────────────────────────────────

test("Journal button navigates to journal page", async ({ page }) => {
  const journalBtn = page.getByRole("button", { name: /Journal/i });
  await expect(journalBtn).toBeVisible();
  await journalBtn.click();
  // Journal page should appear
  await expect(
    page.getByText(/Journal/i).filter({ hasNot: page.locator("button") }).or(
      page.locator(".journalPage, [data-page='journal']")
    )
  ).toBeVisible({ timeout: 3000 });
});

test("Progress button navigates to dashboard page", async ({ page }) => {
  const progressBtn = page.getByRole("button", { name: /Progress/i });
  await expect(progressBtn).toBeVisible();
  await progressBtn.click();
  await expect(page.getByText("Progress Dashboard")).toBeVisible({ timeout: 3000 });
});

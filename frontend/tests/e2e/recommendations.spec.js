// @ts-check
import { test, expect } from "@playwright/test";
import { completeAssessment, startAssessment } from "./helpers.js";

test.beforeEach(async ({ page }) => {
  await startAssessment(page);
  await completeAssessment(page);
});

const firstCard = (page) => page.locator(".recommendationCard").first();
const savedTab = (page) => page.locator(".recommendationsTab", { hasText: "Saved" });

// ── Tabs ──────────────────────────────────────────────────────────────────────

test("All tab is active by default", async ({ page }) => {
  await expect(page.getByRole("button", { name: "All resources" })).toHaveClass(/--active/);
});

test("Saved tab shows empty state when nothing saved", async ({ page }) => {
  await savedTab(page).click();
  await expect(page.getByText(/Nothing saved yet/i)).toBeVisible();
});

// ── Resource cards ────────────────────────────────────────────────────────────

test("recommendation cards are visible", async ({ page }) => {
  await expect(firstCard(page)).toBeVisible();
});

test("clicking a recommendation card opens the resource modal", async ({ page }) => {
  const title = await firstCard(page).locator(".recommendationCard__title").textContent();
  await firstCard(page).locator(".recommendationCard__main").click();
  await expect(page.locator(".modal__title")).toHaveText(title ?? "");
});

test("resource modal can be closed", async ({ page }) => {
  await firstCard(page).locator(".recommendationCard__main").click();
  await expect(page.locator(".modal")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".modal")).toHaveCount(0);
});

// ── Interaction buttons ───────────────────────────────────────────────────────

test("Save button marks resource as saved", async ({ page }) => {
  const saveBtn = firstCard(page).getByRole("button", { name: "Save", exact: true });
  await saveBtn.click();
  await expect(saveBtn).toHaveAttribute("aria-pressed", "true");
});

test("saved resource appears in Saved tab", async ({ page }) => {
  const title = await firstCard(page).locator(".recommendationCard__title").textContent();
  await firstCard(page).getByRole("button", { name: "Save", exact: true }).click();
  await savedTab(page).click();
  await expect(page.locator(".recommendationCard__title")).toHaveText([title ?? ""]);
});

test("dismissing a resource removes it from All view", async ({ page }) => {
  const title = await firstCard(page).locator(".recommendationCard__title").textContent();
  const titles = page.locator(".recommendationCard__title");
  await expect(titles.getByText(title ?? "", { exact: true })).toHaveCount(1);
  await firstCard(page).getByRole("button", { name: "Not for us" }).click();
  await expect(titles.getByText(title ?? "", { exact: true })).toHaveCount(0);
});

// ── Navigation ────────────────────────────────────────────────────────────────

test("Journal button navigates to journal page", async ({ page }) => {
  await page.getByRole("button", { name: /Journal/ }).click();
  await expect(page.getByRole("heading", { name: "Journal", exact: true })).toBeVisible();
});

test("Progress button navigates to dashboard page", async ({ page }) => {
  await page.getByRole("button", { name: /Progress/ }).click();
  await expect(page.getByRole("heading", { name: "Progress", exact: true })).toBeVisible();
});

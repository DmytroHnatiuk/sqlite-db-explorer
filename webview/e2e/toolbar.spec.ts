import { test, expect } from '@playwright/test';
import { loadApp, loadAppWithSchema, injectMessage } from './setup/testHelpers';
import { sakilaSchema } from './fixtures/sampleData';

test.describe('Toolbar - View Mode Switching', () => {
  test.beforeEach(async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
  });

  test('displays database filename', async ({ page }) => {
    await expect(page.locator('.toolbar__title')).toContainText('sakila.db');
  });

  test('shows 4 view mode buttons', async ({ page }) => {
    const buttons = page.locator('.toolbar__btn');
    await expect(buttons).toHaveCount(4);
    await expect(buttons.nth(0)).toContainText('Data');
    await expect(buttons.nth(1)).toContainText('SQL');
    await expect(buttons.nth(2)).toContainText('Schema');
    await expect(buttons.nth(3)).toContainText('ER Diagram');
  });

  test('Data tab is active by default', async ({ page }) => {
    await expect(page.locator('.toolbar__btn--active')).toContainText('Data');
  });

  test('clicking SQL switches view', async ({ page }) => {
    await page.click('button:has-text("SQL")');
    await expect(page.locator('.sql-editor')).toBeVisible();
  });

  test('clicking Schema switches view', async ({ page }) => {
    await page.click('button:has-text("Schema")');
    await expect(page.locator('.schema')).toBeVisible();
  });

  test('clicking ER Diagram switches view', async ({ page }) => {
    await page.click('button:has-text("ER Diagram")');
    await expect(page.locator('.react-flow')).toBeVisible();
  });

  test('clicking Data switches back', async ({ page }) => {
    await page.click('button:has-text("SQL")');
    await page.click('button:has-text("Data")');
    await expect(page.locator('.toolbar__btn--active')).toContainText('Data');
  });

  test('active button has aria-pressed=true', async ({ page }) => {
    await expect(page.locator('.toolbar__btn--active')).toHaveAttribute('aria-pressed', 'true');
  });

  test('shows "No database" when no DB loaded', async ({ page }) => {
    const freshPage = page;
    await loadApp(freshPage);
    await expect(freshPage.locator('.toolbar__title')).toContainText('No database');
  });
});

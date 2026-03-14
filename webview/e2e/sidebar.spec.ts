import { test, expect } from '@playwright/test';
import { loadAppWithSchema, getMessagesByType, clearMessages } from './setup/testHelpers';
import { sakilaSchema } from './fixtures/sampleData';

test.describe('Sidebar Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
  });

  test('displays Tables section with count', async ({ page }) => {
    await expect(page.locator('.sidebar__header').first()).toContainText('Tables (4)');
  });

  test('displays Views section with count', async ({ page }) => {
    await expect(page.locator('.sidebar__header').nth(1)).toContainText('Views (2)');
  });

  test('displays Indexes section with count', async ({ page }) => {
    await expect(page.locator('.sidebar__header').nth(2)).toContainText('Indexes (2)');
  });

  test('lists all table names', async ({ page }) => {
    const tablesSection = page.locator('.sidebar__section').first();
    await expect(tablesSection.locator('.sidebar__item:has-text("actor")')).toBeVisible();
    await expect(tablesSection.locator('.sidebar__item:has-text("film")')).toBeVisible();
    await expect(tablesSection.locator('.sidebar__item:has-text("category")')).toBeVisible();
  });

  test('lists all view names', async ({ page }) => {
    await expect(page.locator('.sidebar__item:has-text("customer_list")')).toBeVisible();
    await expect(page.locator('.sidebar__item:has-text("film_list")')).toBeVisible();
  });

  test('lists all index names', async ({ page }) => {
    await expect(page.locator('.sidebar__item:has-text("idx_actor_last_name")')).toBeVisible();
    await expect(page.locator('.sidebar__item:has-text("idx_film_title")')).toBeVisible();
  });

  test('shows row count next to tables', async ({ page }) => {
    const actorItem = page.locator('.sidebar__item[role="treeitem"]:has-text("actor")');
    await expect(actorItem).toContainText('200');
  });

  test('clicking a table selects it', async ({ page }) => {
    await page.click('.sidebar__item[role="treeitem"]:has-text("actor")');
    await expect(page.locator('.sidebar__item--active')).toContainText('actor');
  });

  test('clicking a table loads its data', async ({ page }) => {
    await clearMessages(page);
    await page.click('.sidebar__item[role="treeitem"]:has-text("actor")');
    await page.waitForTimeout(300);
    const msgs = await getMessagesByType(page, 'getTableData');
    expect(msgs.length).toBeGreaterThanOrEqual(1);
    expect(msgs[0].table).toBe('actor');
  });

  test('clicking a table switches to Data view', async ({ page }) => {
    await page.click('button:has-text("SQL")');
    await expect(page.locator('.sql-editor')).toBeVisible();
    await page.click('.sidebar__item[role="treeitem"]:has-text("actor")');
    await expect(page.locator('.toolbar__btn--active')).toContainText('Data');
  });

  test('clicking a view selects it', async ({ page }) => {
    await page.click('.sidebar__item:has-text("customer_list")');
    await expect(page.locator('.sidebar__item--active')).toContainText('customer_list');
  });

  test('collapsing Tables section hides items', async ({ page }) => {
    await expect(page.locator('.sidebar__item[role="treeitem"]:has-text("actor")')).toBeVisible();
    await page.click('.sidebar__header:has-text("Tables")');
    await expect(page.locator('.sidebar__item[role="treeitem"]:has-text("actor")')).not.toBeVisible();
  });

  test('collapsing Views section hides items', async ({ page }) => {
    await expect(page.locator('.sidebar__item:has-text("customer_list")')).toBeVisible();
    await page.click('.sidebar__header:has-text("Views")');
    await expect(page.locator('.sidebar__item:has-text("customer_list")')).not.toBeVisible();
  });

  test('collapsing Indexes section hides items', async ({ page }) => {
    await expect(page.locator('.sidebar__item:has-text("idx_actor_last_name")')).toBeVisible();
    await page.click('.sidebar__header:has-text("Indexes")');
    await expect(page.locator('.sidebar__item:has-text("idx_actor_last_name")')).not.toBeVisible();
  });

  test('all sections expanded by default', async ({ page }) => {
    const headers = page.locator('.sidebar__header');
    for (let i = 0; i < await headers.count(); i++) {
      await expect(headers.nth(i)).toHaveAttribute('aria-expanded', 'true');
    }
  });

  test('sidebar has navigation role', async ({ page }) => {
    await expect(page.locator('.sidebar')).toHaveAttribute('role', 'navigation');
  });

  test('items have treeitem role', async ({ page }) => {
    const items = page.locator('.sidebar__item[role="treeitem"]');
    expect(await items.count()).toBeGreaterThan(0);
  });

  test('keyboard navigation works', async ({ page }) => {
    const actorItem = page.locator('.sidebar__item[role="treeitem"]:has-text("actor")');
    await actorItem.focus();
    await actorItem.press('Enter');
    await expect(page.locator('.sidebar__item--active')).toContainText('actor');
  });
});

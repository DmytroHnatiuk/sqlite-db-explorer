import { test, expect } from '@playwright/test';
import { loadAppWithSchema, injectMessage, getMessagesByType, clearMessages } from './setup/testHelpers';
import { sakilaSchema, actorTableData, viewTableData, noPkTableData } from './fixtures/sampleData';

test.describe('DataGrid Display', () => {
  test.beforeEach(async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('.sidebar__item:has-text("actor")');
    await page.waitForTimeout(200);
    await injectMessage(page, actorTableData);
  });

  test('shows table name in toolbar', async ({ page }) => {
    await expect(page.locator('.datagrid__toolbar')).toContainText('actor');
  });

  test('shows row count', async ({ page }) => {
    await expect(page.locator('.datagrid__toolbar')).toContainText('200 rows');
  });

  test('shows execution time', async ({ page }) => {
    await expect(page.locator('.datagrid__toolbar')).toContainText('1.5ms');
  });

  test('renders column headers', async ({ page }) => {
    for (const col of ['actor_id', 'first_name', 'last_name', 'last_update']) {
      await expect(page.locator(`th:has-text("${col}")`)).toBeVisible();
    }
  });

  test('renders data rows', async ({ page }) => {
    const rows = page.locator('.datagrid__table tbody tr');
    expect(await rows.count()).toBe(5);
  });

  test('displays NULL values with special styling', async ({ page }) => {
    const nullCells = page.locator('.datagrid__null');
    expect(await nullCells.count()).toBeGreaterThanOrEqual(1);
    await expect(nullCells.first()).toContainText('NULL');
  });

  test('clicking column header sorts ascending', async ({ page }) => {
    await clearMessages(page);
    await page.click('th:has-text("first_name")');
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'getTableData');
    const lastMsg = msgs[msgs.length - 1];
    expect(lastMsg.sort).toEqual({ column: 'first_name', direction: 'asc' });
  });

  test('clicking again sorts descending', async ({ page }) => {
    await page.click('th:has-text("first_name")');
    await clearMessages(page);
    await page.click('th:has-text("first_name")');
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'getTableData');
    const lastMsg = msgs[msgs.length - 1];
    expect(lastMsg.sort).toEqual({ column: 'first_name', direction: 'desc' });
  });

  test('third click removes sorting', async ({ page }) => {
    await page.click('th:has-text("first_name")');
    await page.click('th:has-text("first_name")');
    await clearMessages(page);
    await page.click('th:has-text("first_name")');
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'getTableData');
    const lastMsg = msgs[msgs.length - 1];
    expect(lastMsg.sort).toBeUndefined();
  });

  test('column headers have aria-sort', async ({ page }) => {
    const header = page.locator('th:has-text("first_name")');
    await expect(header).toHaveAttribute('aria-sort', 'none');
    await page.click('th:has-text("first_name")');
    await expect(header).toHaveAttribute('aria-sort', 'ascending');
  });

  test('column headers have columnheader role', async ({ page }) => {
    const headers = page.locator('th[role="columnheader"]');
    expect(await headers.count()).toBeGreaterThanOrEqual(4);
  });

  test('table has aria-label', async ({ page }) => {
    await expect(page.locator('.datagrid__table')).toHaveAttribute('aria-label', 'actor');
  });

  test('"Select a table" shown when no table selected', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await expect(page.locator('.content__empty')).toContainText('Select a table');
  });

  test('"Loading..." shown during fetch', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('.sidebar__item:has-text("film")');
    await expect(page.locator('.content__empty')).toContainText('Loading');
  });

  test('view-only mode for views', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('.sidebar__item:has-text("customer_list")');
    await page.waitForTimeout(200);
    await injectMessage(page, viewTableData);
    const checkboxes = page.locator('.datagrid__checkbox-col');
    expect(await checkboxes.count()).toBe(0);
  });

  test('No-PK warning shown', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('.sidebar__item:has-text("no_pk_table")');
    await page.waitForTimeout(200);
    await injectMessage(page, noPkTableData);
    await expect(page.locator('.datagrid__warning')).toContainText('No primary key');
  });
});

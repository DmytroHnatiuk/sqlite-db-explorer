import { test, expect } from '@playwright/test';
import { loadAppWithSchema, injectMessage, clearMessages, getMessagesByType } from './setup/testHelpers';
import { sakilaSchema, actorTableData } from './fixtures/sampleData';

test.describe('Pagination', () => {
  test.beforeEach(async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('.sidebar__item:has-text("actor")');
    await page.waitForTimeout(200);
    await injectMessage(page, actorTableData);
  });

  test('shows "Page 1 of N"', async ({ page }) => {
    await expect(page.locator('.datagrid__footer')).toContainText('Page 1 of');
  });

  test('Prev button disabled on page 1', async ({ page }) => {
    const prevBtn = page.locator('.datagrid__page-btn:has-text("Prev")');
    await expect(prevBtn).toBeDisabled();
  });

  test('Next button navigates to page 2', async ({ page }) => {
    await clearMessages(page);
    const nextBtn = page.locator('.datagrid__page-btn:has-text("Next")');
    await nextBtn.click();
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'getTableData');
    expect(msgs[msgs.length - 1].page).toBe(2);
  });

  test('page size selector shows options', async ({ page }) => {
    const select = page.locator('.datagrid__page-size');
    const options = select.locator('option');
    const values = await options.allTextContents();
    expect(values).toContain('50');
    expect(values).toContain('100');
    expect(values).toContain('500');
    expect(values).toContain('1000');
  });

  test('changing page size resets to page 1', async ({ page }) => {
    await clearMessages(page);
    await page.selectOption('.datagrid__page-size', '500');
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'getTableData');
    const lastMsg = msgs[msgs.length - 1];
    expect(lastMsg.page).toBe(1);
    expect(lastMsg.pageSize).toBe(500);
  });

  test('default page size is 100', async ({ page }) => {
    const select = page.locator('.datagrid__page-size');
    await expect(select).toHaveValue('100');
  });
});

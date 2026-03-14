import { test, expect } from '@playwright/test';
import { loadApp, loadAppWithSchema, injectMessage, clearMessages, getMessagesByType } from './setup/testHelpers';
import { sakilaSchema, errorPayload, rowsUpdatedPayload, actorTableData } from './fixtures/sampleData';

test.describe('Error States & Edge Cases', () => {
  test('error banner shown before DB opens', async ({ page }) => {
    await loadApp(page);
    await injectMessage(page, errorPayload);
    await expect(page.locator('.app__error')).toContainText('Something went wrong');
  });

  test('error banner shown after DB opens', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await injectMessage(page, errorPayload);
    await expect(page.locator('.content__error')).toContainText('Something went wrong');
  });

  test('error clears on rowsUpdated', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await injectMessage(page, errorPayload);
    await expect(page.locator('.content__error')).toBeVisible();
    await injectMessage(page, rowsUpdatedPayload);
    await expect(page.locator('.content__error')).not.toBeVisible();
  });

  test('app renders without data', async ({ page }) => {
    await loadApp(page);
    await expect(page.locator('.app')).toBeVisible();
    await expect(page.locator('.toolbar')).toBeVisible();
  });

  test('handles rapid view mode switching', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('button:has-text("SQL")');
    await page.click('button:has-text("Schema")');
    await page.click('button:has-text("ER Diagram")');
    await page.click('button:has-text("Data")');
    await page.click('button:has-text("SQL")');
    await expect(page.locator('.sql-editor')).toBeVisible();
  });

  test('multiple databaseOpened messages update state', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    const updatedSchema = {
      ...sakilaSchema,
      tables: [sakilaSchema.tables[0]],
      indexes: [],
      foreignKeys: [],
    };
    await injectMessage(page, updatedSchema);
    const tableItems = page.locator('.sidebar__item[role="treeitem"]:has-text("actor")');
    await expect(tableItems).toBeVisible();
    // The updated schema only has 1 table, so film/category should no longer exist
    await expect(page.locator('.sidebar__item[role="treeitem"]:has-text("film")')).not.toBeVisible();
  });

  test('rowsUpdated triggers data refetch', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('.sidebar__item:has-text("actor")');
    await page.waitForTimeout(200);
    await injectMessage(page, actorTableData);
    await clearMessages(page);
    await injectMessage(page, rowsUpdatedPayload);
    await page.waitForTimeout(300);
    const msgs = await getMessagesByType(page, 'getTableData');
    expect(msgs.length).toBeGreaterThanOrEqual(1);
  });
});

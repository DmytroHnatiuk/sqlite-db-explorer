import { test, expect } from '@playwright/test';
import { loadAppWithSchema, injectMessage, clearMessages, getMessagesByType } from './setup/testHelpers';
import { sakilaSchema, queryResultPayload, errorPayload } from './fixtures/sampleData';

test.describe('SQL Editor', () => {
  test.beforeEach(async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('button:has-text("SQL")');
    await page.waitForTimeout(200);
  });

  test('CodeMirror editor renders', async ({ page }) => {
    await expect(page.locator('.sql-editor__cm .cm-editor')).toBeVisible();
  });

  test('placeholder text shown', async ({ page }) => {
    await expect(page.locator('.cm-placeholder')).toContainText('Enter SQL query');
  });

  test('Execute button visible', async ({ page }) => {
    await expect(page.locator('button:has-text("Execute")')).toBeVisible();
  });

  test('clicking Execute sends query', async ({ page }) => {
    await page.click('.cm-content');
    await page.keyboard.type('SELECT * FROM actor');
    await clearMessages(page);
    await page.click('button:has-text("Execute")');
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'executeQuery');
    expect(msgs.length).toBe(1);
    expect(msgs[0].sql).toBe('SELECT * FROM actor');
  });

  test('empty query does not execute', async ({ page }) => {
    await clearMessages(page);
    await page.click('button:has-text("Execute")');
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'executeQuery');
    expect(msgs.length).toBe(0);
  });

  test('results table renders', async ({ page }) => {
    await page.click('.cm-content');
    await page.keyboard.type('SELECT 1');
    await page.click('button:has-text("Execute")');
    await injectMessage(page, queryResultPayload);
    await expect(page.locator('.sql-editor__results')).toBeVisible();
  });

  test('results show column headers', async ({ page }) => {
    await page.click('.cm-content');
    await page.keyboard.type('SELECT 1');
    await page.click('button:has-text("Execute")');
    await injectMessage(page, queryResultPayload);
    await expect(page.locator('.sql-editor__results th:has-text("first_name")')).toBeVisible();
    await expect(page.locator('.sql-editor__results th:has-text("last_name")')).toBeVisible();
  });

  test('results show row count', async ({ page }) => {
    await page.click('.cm-content');
    await page.keyboard.type('SELECT 1');
    await page.click('button:has-text("Execute")');
    await injectMessage(page, queryResultPayload);
    await expect(page.locator('.sql-editor__results')).toContainText('2 rows');
  });

  test('results show execution time', async ({ page }) => {
    await page.click('.cm-content');
    await page.keyboard.type('SELECT 1');
    await page.click('button:has-text("Execute")');
    await injectMessage(page, queryResultPayload);
    await expect(page.locator('.sql-editor__results')).toContainText('2.3ms');
  });

  test('error message displayed', async ({ page }) => {
    await page.click('.cm-content');
    await page.keyboard.type('INVALID SQL');
    await page.click('button:has-text("Execute")');
    await injectMessage(page, errorPayload);
    await expect(page.locator('.sql-editor__error')).toContainText('Something went wrong');
  });

  test('loading state shown', async ({ page }) => {
    await page.click('.cm-content');
    await page.keyboard.type('SELECT 1');
    await page.click('button:has-text("Execute")');
    await expect(page.locator('button:has-text("Running...")')).toBeVisible();
  });

  test('button disabled while loading', async ({ page }) => {
    await page.click('.cm-content');
    await page.keyboard.type('SELECT 1');
    await page.click('button:has-text("Execute")');
    const btn = page.locator('button:has-text("Running...")');
    await expect(btn).toBeDisabled();
  });

  test('query history dropdown appears', async ({ page }) => {
    await page.click('.cm-content');
    await page.keyboard.type('SELECT 1');
    await page.click('button:has-text("Execute")');
    await injectMessage(page, queryResultPayload);
    await expect(page.locator('.sql-editor__actions select.datagrid__page-size')).toBeVisible();
  });
});

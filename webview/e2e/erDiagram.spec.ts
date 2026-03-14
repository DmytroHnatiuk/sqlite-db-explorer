import { test, expect } from '@playwright/test';
import { loadAppWithSchema, loadApp, injectMessage } from './setup/testHelpers';
import { sakilaSchema } from './fixtures/sampleData';

test.describe('ER Diagram', () => {
  test.beforeEach(async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('button:has-text("ER Diagram")');
    await page.waitForTimeout(500);
  });

  test('React Flow canvas renders', async ({ page }) => {
    await expect(page.locator('.react-flow')).toBeVisible();
  });

  test('table nodes are rendered', async ({ page }) => {
    const nodes = page.locator('.react-flow__node');
    expect(await nodes.count()).toBeGreaterThan(0);
  });

  test('edge connections visible', async ({ page }) => {
    const edges = page.locator('.react-flow__edge');
    expect(await edges.count()).toBeGreaterThan(0);
  });

  test('node shows table name', async ({ page }) => {
    await expect(page.locator('.react-flow__node:has-text("actor")')).toBeVisible();
  });

  test('empty DB shows no nodes', async ({ page }) => {
    const emptySchema = {
      ...sakilaSchema,
      tables: [],
      indexes: [],
      foreignKeys: [],
    } as any;
    await loadApp(page);
    await injectMessage(page, emptySchema);
    await page.click('button:has-text("ER Diagram")');
    await page.waitForTimeout(300);
    const nodes = page.locator('.react-flow__node');
    expect(await nodes.count()).toBe(0);
  });
});

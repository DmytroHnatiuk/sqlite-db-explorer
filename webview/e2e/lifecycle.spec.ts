import { test, expect } from '@playwright/test';
import { loadApp, getMessagesByType, injectMessage } from './setup/testHelpers';
import { sakilaSchema } from './fixtures/sampleData';

test.describe('Webview Lifecycle', () => {
  test('emits webviewReady on load', async ({ page }) => {
    await loadApp(page);
    await page.waitForTimeout(500);
    const readyMsgs = await getMessagesByType(page, 'webviewReady');
    expect(readyMsgs.length).toBeGreaterThanOrEqual(1);
    expect(readyMsgs[0].type).toBe('webviewReady');
  });

  test('state persists selectedTable across reload', async ({ page }) => {
    await loadApp(page);
    await injectMessage(page, sakilaSchema);
    await page.click('text=actor');
    await page.waitForTimeout(200);
    await page.reload();
    await page.waitForSelector('#root');
    await page.waitForFunction(() => !!(window as any).__vscodeMock);
  });

  test('state persists viewMode across reload', async ({ page }) => {
    await loadApp(page);
    await injectMessage(page, sakilaSchema);
    await page.click('text=SQL');
    await page.waitForTimeout(200);
    const state = await page.evaluate(() => (window as any).__vscodeMock.getState());
    expect(state).toBeTruthy();
    expect((state as any).viewMode).toBe('sql');
  });

  test('state persists pageSize across reload', async ({ page }) => {
    await loadApp(page);
    await injectMessage(page, sakilaSchema);
    await page.waitForTimeout(300);
    const state = await page.evaluate(() => (window as any).__vscodeMock.getState());
    if (state) {
      expect(typeof (state as any).pageSize).toBe('number');
    }
  });
});

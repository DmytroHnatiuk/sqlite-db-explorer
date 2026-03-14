// webview/e2e/setup/testHelpers.ts
import { type Page, expect } from '@playwright/test';
import type { ExtensionMessage } from '../../src/shared/messages';

export async function loadApp(page: Page): Promise<void> {
  await page.goto('/e2e-entry.html');
  await page.waitForSelector('#root');
  await page.waitForFunction(() => !!(window as any).__vscodeMock);
}

export async function injectMessage(page: Page, message: ExtensionMessage): Promise<void> {
  await page.evaluate((msg) => {
    (window as any).__vscodeMock.injectMessage(msg);
  }, message);
  await page.waitForTimeout(100);
}

export async function getPostedMessages(page: Page): Promise<any[]> {
  return page.evaluate(() => (window as any).__vscodeMock.getMessages());
}

export async function getMessagesByType(page: Page, type: string): Promise<any[]> {
  return page.evaluate((t) => (window as any).__vscodeMock.getMessagesByType(t), type);
}

export async function clearMessages(page: Page): Promise<void> {
  await page.evaluate(() => (window as any).__vscodeMock.clearMessages());
}

export async function waitForMessage(page: Page, type: string, timeoutMs = 3000): Promise<any> {
  return page.evaluate(
    ({ t, timeout }) => (window as any).__vscodeMock.waitForMessage(t, timeout),
    { t: type, timeout: timeoutMs }
  );
}

export async function loadAppWithSchema(
  page: Page,
  schema: ExtensionMessage
): Promise<void> {
  await loadApp(page);
  await page.waitForTimeout(200);
  await injectMessage(page, schema);
}

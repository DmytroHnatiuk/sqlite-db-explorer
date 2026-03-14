import { test, expect } from '@playwright/test';
import { loadAppWithSchema, injectMessage, clearMessages, getMessagesByType } from './setup/testHelpers';
import { sakilaSchema, tableDataWithBlob, blobDataPayload, blobDataText, blobDataJson, blobDataUnknownMime, errorPayload } from './fixtures/sampleData';

test.describe('BLOB Viewer Modal', () => {
  test.beforeEach(async ({ page }) => {
    const schemaWithBlob = {
      ...sakilaSchema,
      tables: [
        ...sakilaSchema.tables,
        {
          name: 'photos',
          type: 'table' as const,
          columns: [
            { name: 'id', type: 'INTEGER', notnull: true, defaultValue: null, pk: true },
            { name: 'name', type: 'TEXT', notnull: false, defaultValue: null, pk: false },
            { name: 'photo', type: 'BLOB', notnull: false, defaultValue: null, pk: false },
          ],
          rowCount: 2,
        },
      ],
    };
    await loadAppWithSchema(page, schemaWithBlob);
    await page.click('.sidebar__item:has-text("photos")');
    await page.waitForTimeout(200);
    await injectMessage(page, tableDataWithBlob);
  });

  test('clickable BLOB cell opens modal', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    await page.waitForTimeout(100);
    await injectMessage(page, blobDataPayload);
    await expect(page.locator('.blob-viewer__overlay')).toBeVisible();
  });

  test('modal shows column name in title', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    await injectMessage(page, blobDataPayload);
    await expect(page.locator('.blob-viewer__title')).toContainText('BLOB: photo');
  });

  test('three tabs visible', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    await injectMessage(page, blobDataPayload);
    await expect(page.locator('.blob-viewer__tab')).toHaveCount(3);
  });

  test('loading state shown', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    await expect(page.locator('.blob-viewer__loading')).toContainText('Loading');
  });

  test('image preview for image MIME type', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    const requestId = await page.evaluate(() => {
      const msgs = (window as any).__vscodeMock.getMessagesByType('getBlobData');
      return msgs[msgs.length - 1]?.requestId;
    });
    await injectMessage(page, { ...blobDataPayload, requestId });
    await expect(page.locator('.blob-viewer__image')).toBeVisible();
  });

  test('"No preview available" for unknown MIME', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    const requestId = await page.evaluate(() => {
      const msgs = (window as any).__vscodeMock.getMessagesByType('getBlobData');
      return msgs[msgs.length - 1]?.requestId;
    });
    await injectMessage(page, { ...blobDataUnknownMime, requestId });
    await expect(page.locator('.blob-viewer__no-preview')).toContainText('No preview available');
  });

  test('text preview for text MIME type', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    const requestId = await page.evaluate(() => {
      const msgs = (window as any).__vscodeMock.getMessagesByType('getBlobData');
      return msgs[msgs.length - 1]?.requestId;
    });
    await injectMessage(page, { ...blobDataText, requestId });
    await expect(page.locator('.blob-viewer__text')).toBeVisible();
  });

  test('Hex tab shows hex dump', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    const requestId = await page.evaluate(() => {
      const msgs = (window as any).__vscodeMock.getMessagesByType('getBlobData');
      return msgs[msgs.length - 1]?.requestId;
    });
    await injectMessage(page, { ...blobDataPayload, requestId });
    await page.click('.blob-viewer__tab:has-text("Hex")');
    await expect(page.locator('.blob-viewer__hex')).toBeVisible();
  });

  test('Info tab shows metadata', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    const requestId = await page.evaluate(() => {
      const msgs = (window as any).__vscodeMock.getMessagesByType('getBlobData');
      return msgs[msgs.length - 1]?.requestId;
    });
    await injectMessage(page, { ...blobDataPayload, requestId });
    await page.click('.blob-viewer__tab:has-text("Info")');
    await expect(page.locator('.blob-viewer__info')).toBeVisible();
    await expect(page.locator('.blob-viewer__info')).toContainText('image/png');
    await expect(page.locator('.blob-viewer__info')).toContainText('photo');
  });

  test('Save to file button sends message', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    const requestId = await page.evaluate(() => {
      const msgs = (window as any).__vscodeMock.getMessagesByType('getBlobData');
      return msgs[msgs.length - 1]?.requestId;
    });
    await injectMessage(page, { ...blobDataPayload, requestId });
    await clearMessages(page);
    await page.click('.blob-viewer__save');
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'saveBlobToFile');
    expect(msgs.length).toBe(1);
  });

  test('Save button disabled while loading', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    await expect(page.locator('.blob-viewer__save')).toBeDisabled();
  });

  test('close button closes modal', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    await injectMessage(page, blobDataPayload);
    await page.click('.blob-viewer__close');
    await expect(page.locator('.blob-viewer__overlay')).not.toBeVisible();
  });

  test('backdrop click closes modal', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    await injectMessage(page, blobDataPayload);
    await page.click('.blob-viewer__overlay', { position: { x: 10, y: 10 } });
    await expect(page.locator('.blob-viewer__overlay')).not.toBeVisible();
  });

  test('Escape key closes modal', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    await injectMessage(page, blobDataPayload);
    await page.keyboard.press('Escape');
    await expect(page.locator('.blob-viewer__overlay')).not.toBeVisible();
  });

  test('error state displayed', async ({ page }) => {
    await page.click('.datagrid__blob--clickable');
    await injectMessage(page, {
      ...errorPayload,
      requestId: await page.evaluate(() => {
        const msgs = (window as any).__vscodeMock.getMessagesByType('getBlobData');
        return msgs[msgs.length - 1]?.requestId;
      }),
    });
    await expect(page.locator('.blob-viewer__error')).toBeVisible();
  });
});

import { test, expect } from '@playwright/test';
import { loadAppWithSchema, injectMessage, clearMessages, getMessagesByType } from './setup/testHelpers';
import { sakilaSchema } from './fixtures/sampleData';

test.describe('Schema Manager', () => {
  test.beforeEach(async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('button:has-text("Schema")');
    await page.waitForTimeout(200);
  });

  test('shows Tables header with count', async ({ page }) => {
    await expect(page.locator('.schema__title:has-text("Tables")')).toBeVisible();
    await expect(page.locator('.schema__count').first()).toContainText('4');
  });

  test('renders table cards', async ({ page }) => {
    const cards = page.locator('.schema__card');
    expect(await cards.count()).toBeGreaterThanOrEqual(3);
  });

  test('table card shows columns', async ({ page }) => {
    const actorCard = page.locator('.schema__card:has(.schema__card-body):has-text("actor")');
    await expect(actorCard.locator('.schema__cell--name:has-text("actor_id")')).toBeVisible();
    await expect(actorCard.locator('.schema__cell--name:has-text("first_name")')).toBeVisible();
  });

  test('PK badge shown on PK columns', async ({ page }) => {
    const actorCard = page.locator('.schema__card:has(.schema__card-body):has-text("actor")');
    await expect(actorCard.locator('.schema__badge--pk')).toBeVisible();
  });

  test('NOT NULL badge shown', async ({ page }) => {
    const actorCard = page.locator('.schema__card:has(.schema__card-body):has-text("actor")');
    await expect(actorCard.locator('.schema__badge--nn').first()).toBeVisible();
  });

  test('UNIQUE badge shown on unique indexes', async ({ page }) => {
    const filmCard = page.locator('.schema__card:has(.schema__card-body):has-text("film")');
    await expect(filmCard.locator('.schema__badge--uq').first()).toBeVisible();
  });

  test('Views section renders', async ({ page }) => {
    await expect(page.locator('.schema__title:has-text("Views")')).toBeVisible();
  });

  test('Indexes section renders', async ({ page }) => {
    await expect(page.locator('.schema__title:has-text("Indexes")')).toBeVisible();
  });

  test('Drop table requires confirmation', async ({ page }) => {
    await page.evaluate(() => { (window as any).__confirmResult = false; window.confirm = () => (window as any).__confirmResult; });
    await page.locator('.schema__card:has(.schema__card-body):has-text("actor") .schema__btn--danger').click();
    const msgs = await getMessagesByType(page, 'dropTable');
    expect(msgs.length).toBe(0);
  });

  test('Drop table sends message on confirm', async ({ page }) => {
    await page.evaluate(() => { window.confirm = () => true; });
    await clearMessages(page);
    await page.locator('.schema__card:has(.schema__card-body):has-text("actor") .schema__btn--danger').click();
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'dropTable');
    expect(msgs.length).toBe(1);
    expect(msgs[0].table).toBe('actor');
  });

  test('+ New Table opens create dialog', async ({ page }) => {
    await page.click('.schema__btn:has-text("New Table")');
    await expect(page.locator('.schema__dialog')).toBeVisible();
  });

  test('create dialog has table name input', async ({ page }) => {
    await page.click('.schema__btn:has-text("New Table")');
    await expect(page.locator('.schema__input--wide')).toBeVisible();
  });

  test('type dropdown has all SQL types', async ({ page }) => {
    await page.click('.schema__btn:has-text("New Table")');
    const select = page.locator('.schema__select').first();
    const options = await select.locator('option').allTextContents();
    expect(options).toContain('INTEGER');
    expect(options).toContain('TEXT');
    expect(options).toContain('REAL');
    expect(options).toContain('BLOB');
    expect(options).toContain('NUMERIC');
  });

  test('+ Add Column adds another row', async ({ page }) => {
    await page.click('.schema__btn:has-text("New Table")');
    const initialCount = await page.locator('.schema__dialog .schema__form-row').count();
    await page.click('.schema__btn:has-text("Add Column")');
    const newCount = await page.locator('.schema__dialog .schema__form-row').count();
    expect(newCount).toBe(initialCount + 1);
  });

  test('Cancel closes dialog', async ({ page }) => {
    await page.click('.schema__btn:has-text("New Table")');
    await page.click('.schema__dialog-actions button:has-text("Cancel")');
    await expect(page.locator('.schema__dialog')).not.toBeVisible();
  });

  test('Create with empty name does nothing', async ({ page }) => {
    await page.click('.schema__btn:has-text("New Table")');
    await clearMessages(page);
    await page.click('.schema__dialog-actions button:has-text("Create Table")');
    const msgs = await getMessagesByType(page, 'createTable');
    expect(msgs.length).toBe(0);
  });

  test('Create button sends createTable', async ({ page }) => {
    await page.click('.schema__btn:has-text("New Table")');
    await page.fill('.schema__input--wide', 'test_table');
    await page.locator('.schema__form-row .schema__input:not(.schema__input--wide)').first().fill('id');
    await clearMessages(page);
    await page.click('.schema__dialog-actions button:has-text("Create Table")');
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'createTable');
    expect(msgs.length).toBe(1);
    expect(msgs[0].definition.name).toBe('test_table');
  });
});

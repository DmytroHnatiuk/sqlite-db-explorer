import { test, expect } from '@playwright/test';
import { loadAppWithSchema, injectMessage, clearMessages, getMessagesByType } from './setup/testHelpers';
import { sakilaSchema, actorTableData, viewTableData, noPkTableData } from './fixtures/sampleData';

test.describe('Inline Editing', () => {
  test.beforeEach(async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('.sidebar__item:has-text("actor")');
    await page.waitForTimeout(200);
    await injectMessage(page, actorTableData);
  });

  test('double-click opens cell editor', async ({ page }) => {
    const cell = page.locator('.datagrid__table tbody td.datagrid__cell--editable').first();
    await cell.dblclick();
    await expect(page.locator('.datagrid__cell-input')).toBeVisible();
  });

  test('editor is auto-focused', async ({ page }) => {
    const cell = page.locator('.datagrid__table tbody td.datagrid__cell--editable').first();
    await cell.dblclick();
    const input = page.locator('.datagrid__cell-input');
    await expect(input).toBeFocused();
  });

  test('Enter commits edit', async ({ page }) => {
    const cell = page.locator('.datagrid__table tbody td.datagrid__cell--editable').nth(1);
    await cell.dblclick();
    const input = page.locator('.datagrid__cell-input');
    await input.fill('CHANGED');
    await input.press('Enter');
    await expect(page.locator('.datagrid__cell-input')).not.toBeVisible();
  });

  test('Escape cancels edit', async ({ page }) => {
    const cell = page.locator('.datagrid__table tbody td.datagrid__cell--editable').nth(1);
    await cell.dblclick();
    const input = page.locator('.datagrid__cell-input');
    await input.press('Escape');
    await expect(page.locator('.datagrid__cell-input')).not.toBeVisible();
  });

  test('edited cell has visual indicator', async ({ page }) => {
    const cell = page.locator('.datagrid__table tbody td.datagrid__cell--editable').nth(1);
    await cell.dblclick();
    const input = page.locator('.datagrid__cell-input');
    await input.fill('CHANGED');
    await input.press('Enter');
    await expect(page.locator('.datagrid__cell--edited')).toBeVisible();
  });

  test('checkbox selects row', async ({ page }) => {
    const checkbox = page.locator('.datagrid__checkbox-col input[type="checkbox"]').nth(1);
    await checkbox.click();
    expect(await checkbox.isChecked()).toBe(true);
  });

  test('select-all checkbox selects all rows', async ({ page }) => {
    const selectAll = page.locator('th.datagrid__checkbox-col input[type="checkbox"]');
    await selectAll.click();
    const checkboxes = page.locator('td.datagrid__checkbox-col input[type="checkbox"]');
    const count = await checkboxes.count();
    for (let i = 0; i < count; i++) {
      expect(await checkboxes.nth(i).isChecked()).toBe(true);
    }
  });

  test('Delete button appears when rows selected', async ({ page }) => {
    const checkbox = page.locator('.datagrid__checkbox-col input[type="checkbox"]').nth(1);
    await checkbox.click();
    await expect(page.locator('.datagrid__action-btn--danger')).toContainText('Delete');
  });

  test('Delete marks rows for deletion', async ({ page }) => {
    const checkbox = page.locator('.datagrid__checkbox-col input[type="checkbox"]').nth(1);
    await checkbox.click();
    await page.click('.datagrid__action-btn--danger');
    await expect(page.locator('.datagrid__row--deleted')).toBeVisible();
  });

  test('Add Row appends empty row', async ({ page }) => {
    await page.click('.datagrid__action-btn:has-text("Add Row")');
    await expect(page.locator('.datagrid__row--new')).toBeVisible();
  });

  test('new row cells have editable inputs', async ({ page }) => {
    await page.click('.datagrid__action-btn:has-text("Add Row")');
    const newRowInputs = page.locator('.datagrid__row--new .datagrid__cell-input');
    expect(await newRowInputs.count()).toBeGreaterThan(0);
  });

  test('remove button on new rows', async ({ page }) => {
    await page.click('.datagrid__action-btn:has-text("Add Row")');
    await expect(page.locator('.datagrid__remove-btn')).toBeVisible();
    await page.click('.datagrid__remove-btn');
    await expect(page.locator('.datagrid__row--new')).not.toBeVisible();
  });

  test('Save button appears with pending changes', async ({ page }) => {
    const cell = page.locator('.datagrid__table tbody td.datagrid__cell--editable').nth(1);
    await cell.dblclick();
    const input = page.locator('.datagrid__cell-input');
    await input.fill('CHANGED');
    await input.press('Enter');
    await expect(page.locator('.datagrid__action-btn--save')).toBeVisible();
    await expect(page.locator('.datagrid__action-btn:has-text("Discard")')).toBeVisible();
  });

  test('Save sends updateRows message', async ({ page }) => {
    const cell = page.locator('.datagrid__table tbody td.datagrid__cell--editable').nth(1);
    await cell.dblclick();
    const input = page.locator('.datagrid__cell-input');
    await input.fill('CHANGED');
    await input.press('Enter');
    await clearMessages(page);
    await page.click('.datagrid__action-btn--save');
    await page.waitForTimeout(200);
    const msgs = await getMessagesByType(page, 'updateRows');
    expect(msgs.length).toBe(1);
    expect(msgs[0].changes.length).toBeGreaterThan(0);
  });

  test('Discard clears all pending changes', async ({ page }) => {
    const cell = page.locator('.datagrid__table tbody td.datagrid__cell--editable').nth(1);
    await cell.dblclick();
    const input = page.locator('.datagrid__cell-input');
    await input.fill('CHANGED');
    await input.press('Enter');
    await page.click('.datagrid__action-btn:has-text("Discard")');
    await expect(page.locator('.datagrid__cell--edited')).not.toBeVisible();
    await expect(page.locator('.datagrid__action-btn--save')).not.toBeVisible();
  });

  test('no editing on views', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('.sidebar__item:has-text("customer_list")');
    await page.waitForTimeout(200);
    await injectMessage(page, viewTableData);
    const editableCells = page.locator('.datagrid__cell--editable');
    expect(await editableCells.count()).toBe(0);
  });

  test('no editing without PK', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('.sidebar__item:has-text("no_pk_table")');
    await page.waitForTimeout(200);
    await injectMessage(page, noPkTableData);
    const checkboxes = page.locator('.datagrid__checkbox-col');
    expect(await checkboxes.count()).toBe(0);
  });

  test('no Add Row on views', async ({ page }) => {
    await loadAppWithSchema(page, sakilaSchema);
    await page.click('.sidebar__item:has-text("customer_list")');
    await page.waitForTimeout(200);
    await injectMessage(page, viewTableData);
    await expect(page.locator('.datagrid__action-btn:has-text("Add Row")')).not.toBeVisible();
  });
});

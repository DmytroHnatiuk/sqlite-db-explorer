import * as assert from 'assert';
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { getFixturePath, copyFixtureToTemp, openDatabaseEditor, closeAllEditors, cleanupTempFile, sleep } from './helpers';

suite('Open Database', () => {
  let tempDb: string;

  setup(async () => { await closeAllEditors(); });
  teardown(async () => { await closeAllEditors(); if (tempDb) cleanupTempFile(tempDb); });

  test('Opens .db file with custom editor', async () => {
    tempDb = copyFixtureToTemp('sakila.db');
    await openDatabaseEditor(tempDb);
    const tab = vscode.window.tabGroups.activeTabGroup.activeTab;
    assert.ok(tab, 'Editor tab should be open');
    assert.ok(tab!.input instanceof vscode.TabInputCustom);
  });

  for (const ext of ['.sqlite', '.sqlite3', '.s3db']) {
    test(`Opens ${ext} file extension`, async () => {
      const source = getFixturePath('sakila.db');
      tempDb = path.join(os.tmpdir(), `sqlite-e2e-test${ext}`);
      fs.copyFileSync(source, tempDb);
      await openDatabaseEditor(tempDb);
      const tab = vscode.window.tabGroups.activeTabGroup.activeTab;
      assert.ok(tab, `Editor should open for ${ext}`);
      assert.ok(tab!.input instanceof vscode.TabInputCustom);
    });
  }

  test('Custom editor stays open (schema loads successfully)', async () => {
    tempDb = copyFixtureToTemp('sakila.db');
    await openDatabaseEditor(tempDb);
    await sleep(3000);
    const tab = vscode.window.tabGroups.activeTabGroup.activeTab;
    assert.ok(tab, 'Editor should still be open after schema load');
    assert.ok(!tab!.label.includes('error'), 'Tab should not show error');
  });
});

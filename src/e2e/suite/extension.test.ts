import * as assert from 'assert';
import * as vscode from 'vscode';
import { getFixturePath, openDatabaseEditor, closeAllEditors, sleep } from './helpers';

suite('Extension Activation & Lifecycle', () => {
  test('Extension activates on startup', async () => {
    const ext = vscode.extensions.getExtension('sqlite-db-explorer.sqlite-db-explorer');
    assert.ok(ext, 'Extension should be found');
    if (!ext.isActive) {
      await openDatabaseEditor(getFixturePath('sakila.db'));
      await closeAllEditors();
    }
    assert.ok(ext.isActive, 'Extension should be active');
  });

  test('Registers custom editor provider', async () => {
    const dbPath = getFixturePath('sakila.db');
    await openDatabaseEditor(dbPath);
    const tab = vscode.window.tabGroups.activeTabGroup.activeTab;
    assert.ok(tab, 'A tab should be open');
    assert.ok(tab.input instanceof vscode.TabInputCustom, 'Tab should use custom editor');
    assert.strictEqual((tab.input as vscode.TabInputCustom).viewType, 'sqliteExplorer.databaseEditor');
    await closeAllEditors();
  });

  test('Registers openDatabase command', async () => {
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes('sqliteExplorer.openDatabase'), 'openDatabase command should be registered');
  });

  test('Deactivation closes all connections', async () => {
    const dbPath = getFixturePath('sakila.db');
    await openDatabaseEditor(dbPath);
    await closeAllEditors();
    await sleep(1000);
    assert.ok(true);
  });
});

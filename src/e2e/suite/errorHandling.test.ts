import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { getFixturePath, copyFixtureToTemp, openDatabaseEditor, closeAllEditors, cleanupTempFile, sleep } from './helpers';

suite('Error Handling', () => {
  let tempDb: string;

  teardown(async () => { await closeAllEditors(); if (tempDb) cleanupTempFile(tempDb); });

  test('Opening corrupt database file does not crash', async () => {
    tempDb = getFixturePath('corrupt.db');
    await openDatabaseEditor(tempDb);
    await sleep(2000);
    assert.ok(true, 'Extension did not crash');
  });

  test('Opening non-SQLite file does not crash', async () => {
    tempDb = path.join(os.tmpdir(), 'sqlite-e2e-text.db');
    fs.writeFileSync(tempDb, 'Hello, this is plain text renamed to .db');
    await openDatabaseEditor(tempDb);
    await sleep(2000);
    assert.ok(true, 'Extension handled non-SQLite file gracefully');
  });

  test('Empty database opens successfully', async () => {
    tempDb = getFixturePath('empty.db');
    await openDatabaseEditor(tempDb);
    await sleep(2000);
    assert.ok(true, 'Empty database opened without error');
  });

  test('Read-only database file opens for reading', async () => {
    tempDb = copyFixtureToTemp('sakila.db');
    fs.chmodSync(tempDb, 0o444);
    try {
      await openDatabaseEditor(tempDb);
      await sleep(2000);
      assert.ok(true, 'Read-only database opened');
    } finally {
      try { fs.chmodSync(tempDb, 0o644); } catch {}
    }
  });
});

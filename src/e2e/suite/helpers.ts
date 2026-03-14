// src/e2e/suite/helpers.ts
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

export function getFixturePath(filename: string): string {
  const fixturesDir = process.env.SQLITE_E2E_FIXTURES
    ?? path.join(os.tmpdir(), 'sqlite-explorer-e2e-fixtures');
  return path.join(fixturesDir, filename);
}

export function copyFixtureToTemp(filename: string): string {
  const source = getFixturePath(filename);
  const tempPath = path.join(
    os.tmpdir(),
    `sqlite-e2e-${Date.now()}-${filename}`
  );
  fs.copyFileSync(source, tempPath);
  return tempPath;
}

export async function openDatabaseEditor(dbPath: string): Promise<void> {
  const uri = vscode.Uri.file(dbPath);
  await vscode.commands.executeCommand(
    'vscode.openWith',
    uri,
    'sqliteExplorer.databaseEditor'
  );
  await sleep(2000);
}

export async function closeAllEditors(): Promise<void> {
  await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  await sleep(500);
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function cleanupTempFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // Ignore — file may still be locked
  }
}

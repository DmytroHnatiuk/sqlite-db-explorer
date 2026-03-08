import * as vscode from 'vscode';
import { SQLiteEditorProvider } from './providers/webviewProvider';

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(SQLiteEditorProvider.register(context));

  context.subscriptions.push(
    vscode.commands.registerCommand('sqliteExplorer.openDatabase', async () => {
      const fileUri = await vscode.window.showOpenDialog({
        canSelectFiles: true,
        canSelectFolders: false,
        canSelectMany: false,
        filters: { 'SQLite Databases': ['db', 'sqlite', 'sqlite3', 's3db'] },
      });
      if (fileUri && fileUri[0]) {
        await vscode.commands.executeCommand('vscode.openWith', fileUri[0], SQLiteEditorProvider.viewType);
      }
    })
  );
}

export function deactivate() {
  const { DatabaseConnection } = require('./database/connection');
  DatabaseConnection.closeAll();
}

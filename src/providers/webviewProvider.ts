import * as vscode from 'vscode';
import * as crypto from 'crypto';
import * as path from 'path';
import { DatabaseConnection } from '../database/connection';
import { SchemaInspector } from '../database/schema';
import { QueryExecutor } from '../database/query';
import { DataMutator } from '../database/mutations';
import { SchemaModifier } from '../database/schemaModifier';
import { exportToCsv, exportToJson, exportToSql } from '../utils/export';
import { parseCsv, parseJson } from '../utils/import';
import type { WebviewMessage, ExtensionMessage } from '../shared/messages';

export class SQLiteEditorProvider implements vscode.CustomReadonlyEditorProvider {
  public static readonly viewType = 'sqliteExplorer.databaseEditor';

  constructor(private readonly context: vscode.ExtensionContext) {}

  static register(context: vscode.ExtensionContext): vscode.Disposable {
    const provider = new SQLiteEditorProvider(context);
    return vscode.window.registerCustomEditorProvider(
      SQLiteEditorProvider.viewType,
      provider,
      { webviewOptions: { retainContextWhenHidden: true } }
    );
  }

  async openCustomDocument(uri: vscode.Uri): Promise<vscode.CustomDocument> {
    return { uri, dispose: () => {} };
  }

  async resolveCustomEditor(
    document: vscode.CustomDocument,
    webviewPanel: vscode.WebviewPanel
  ): Promise<void> {
    const dbPath = document.uri.fsPath;

    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this.context.extensionUri, 'webview', 'dist'),
      ],
    };

    let conn: DatabaseConnection;
    try {
      conn = DatabaseConnection.open(dbPath);
    } catch (err) {
      webviewPanel.webview.onDidReceiveMessage(
        (message: WebviewMessage) => {
          if (message.type === 'webviewReady') {
            this.postMessage(webviewPanel.webview, {
              type: 'error',
              message: `Failed to open database: ${err}`,
            });
          }
        },
        undefined,
        []
      );
      webviewPanel.webview.html = this.getHtml(webviewPanel.webview);
      return;
    }

    const inspector = new SchemaInspector(conn);
    const executor = new QueryExecutor(conn);
    const mutator = new DataMutator(conn);
    const modifier = new SchemaModifier(conn);

    webviewPanel.webview.onDidReceiveMessage(
      (message: WebviewMessage) => {
        if (message.type === 'webviewReady') {
          try {
            this.sendSchema(webviewPanel.webview, inspector, dbPath);
          } catch (err) {
            conn.close();
            this.postMessage(webviewPanel.webview, {
              type: 'error',
              message: `Failed to load schema: ${err instanceof Error ? err.message : String(err)}`,
            });
          }
          return;
        }
        this.handleMessage(message, webviewPanel.webview, executor, mutator, modifier, inspector, dbPath);
      },
      undefined,
      []
    );

    webviewPanel.webview.html = this.getHtml(webviewPanel.webview);

    webviewPanel.onDidDispose(() => {
      conn.close();
    });
  }

  private async handleMessage(
    message: WebviewMessage,
    webview: vscode.Webview,
    executor: QueryExecutor,
    mutator: DataMutator,
    modifier: SchemaModifier,
    inspector: SchemaInspector,
    dbPath: string
  ): Promise<void> {
    try {
      switch (message.type) {
        case 'getTableData': {
          const result = executor.getTableData(message.table, {
            page: message.page,
            pageSize: message.pageSize,
            sort: message.sort,
            filters: message.filters,
          });
          this.postMessage(webview, {
            type: 'tableData',
            requestId: message.requestId,
            data: result,
            page: message.page,
            pageSize: message.pageSize,
          });
          break;
        }
        case 'executeQuery': {
          const result = executor.executeQuery(message.sql);
          this.postMessage(webview, {
            type: 'queryResult',
            requestId: message.requestId,
            data: result,
          });
          break;
        }
        case 'updateRows': {
          mutator.applyChanges(message.changes);
          this.postMessage(webview, {
            type: 'rowsUpdated',
            requestId: message.requestId,
            count: message.changes.length,
          });
          this.sendSchema(webview, inspector, dbPath);
          break;
        }
        case 'createTable': {
          modifier.createTable(message.definition);
          this.sendSchema(webview, inspector, dbPath);
          break;
        }
        case 'alterTable': {
          modifier.alterTable(message.table, message.changes);
          this.sendSchema(webview, inspector, dbPath);
          break;
        }
        case 'dropTable': {
          modifier.dropTable(message.table);
          this.sendSchema(webview, inspector, dbPath);
          break;
        }
        case 'dropView': {
          modifier.dropView(message.name);
          this.sendSchema(webview, inspector, dbPath);
          break;
        }
        case 'createIndex': {
          modifier.createIndex(message.name, message.table, message.columns, message.unique);
          this.sendSchema(webview, inspector, dbPath);
          break;
        }
        case 'dropIndex': {
          modifier.dropIndex(message.name);
          this.sendSchema(webview, inspector, dbPath);
          break;
        }
        case 'exportData': {
          const result = message.sql
            ? executor.executeQuery(message.sql)
            : executor.getTableData(message.table!, { page: 1, pageSize: 999999, });
          let content: string;
          switch (message.format) {
            case 'csv': content = exportToCsv(result); break;
            case 'json': content = exportToJson(result); break;
            case 'sql': content = exportToSql(result, message.table ?? 'exported'); break;
            default: content = exportToJson(result);
          }
          this.postMessage(webview, {
            type: 'exportReady',
            requestId: message.requestId,
            content,
            format: message.format,
          });
          break;
        }
        case 'importData': {
          const parsed = message.format === 'csv' ? parseCsv(message.data) : parseJson(message.data);
          const changes = parsed.rows.map(row => ({
            type: 'insert' as const,
            table: message.table,
            primaryKey: {} as Record<string, unknown>,
            row: row as Record<string, unknown>,
          }));
          mutator.applyChanges(changes);
          this.postMessage(webview, {
            type: 'rowsUpdated',
            requestId: message.requestId,
            count: changes.length,
          });
          this.sendSchema(webview, inspector, dbPath);
          break;
        }
        case 'getBlobData': {
          const result = executor.getBlobData(message.table, message.primaryKey, message.column);
          this.postMessage(webview, {
            type: 'blobData',
            requestId: message.requestId,
            data: result.data.toString('base64'),
            size: result.data.length,
            mimeType: result.mimeType,
            column: message.column,
          });
          break;
        }
        case 'saveBlobToFile': {
          const blobResult = executor.getBlobData(message.table, message.primaryKey, message.column);
          const ext = mimeToExtension(blobResult.mimeType);
          const dbDir = vscode.Uri.file(path.dirname(dbPath));
          const defaultUri = vscode.Uri.joinPath(dbDir, message.suggestedName + ext);
          const uri = await vscode.window.showSaveDialog({
            defaultUri,
            filters: { 'All Files': ['*'] },
          });
          if (uri) {
            await vscode.workspace.fs.writeFile(uri, blobResult.data);
            this.postMessage(webview, { type: 'blobSaved', requestId: message.requestId });
          }
          break;
        }
        case 'refreshSchema': {
          this.sendSchema(webview, inspector, dbPath);
          break;
        }
      }
    } catch (err) {
      this.postMessage(webview, {
        type: 'error',
        requestId: (message as any).requestId,
        message: `${message.type} failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  private sendSchema(webview: vscode.Webview, inspector: SchemaInspector, dbPath: string): void {
    this.postMessage(webview, {
      type: 'databaseOpened',
      dbPath,
      tables: [...inspector.getTables(), ...inspector.getViews()],
      indexes: inspector.getIndexes(),
      foreignKeys: inspector.getForeignKeys(),
    });
  }

  private postMessage(webview: vscode.Webview, message: ExtensionMessage): void {
    webview.postMessage(message);
  }

  private getHtml(webview: vscode.Webview): string {
    const distUri = vscode.Uri.joinPath(this.context.extensionUri, 'webview', 'dist');
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(distUri, 'assets', 'index.js'));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(distUri, 'assets', 'index.css'));
    const nonce = getNonce();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; font-src ${webview.cspSource}; img-src ${webview.cspSource} data:;">
  <link rel="stylesheet" href="${styleUri}">
  <title>SQLite DB Explorer</title>
</head>
<body>
  <div id="root"></div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function getNonce(): string {
  return crypto.randomBytes(16).toString('hex');
}

function mimeToExtension(mimeType: string): string {
  const map: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
    'application/pdf': '.pdf',
    'application/json': '.json',
    'application/xml': '.xml',
    'text/plain': '.txt',
  };
  return map[mimeType] || '.bin';
}

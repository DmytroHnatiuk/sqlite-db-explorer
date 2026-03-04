import Database from 'better-sqlite3';

export class DatabaseConnection {
  private static connections = new Map<string, DatabaseConnection>();
  private db: Database.Database;
  private _isOpen = true;

  private constructor(private dbPath: string) {
    this.db = new Database(dbPath, { readonly: false, fileMustExist: true });
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
  }

  static open(dbPath: string): DatabaseConnection {
    const existing = this.connections.get(dbPath);
    if (existing && existing.isOpen()) return existing;

    const conn = new DatabaseConnection(dbPath);
    this.connections.set(dbPath, conn);
    return conn;
  }

  static closeAll(): void {
    for (const conn of this.connections.values()) {
      if (conn.isOpen()) conn.close();
    }
    this.connections.clear();
  }

  isOpen(): boolean {
    return this._isOpen;
  }

  close(): void {
    if (this._isOpen) {
      this.db.close();
      this._isOpen = false;
      DatabaseConnection.connections.delete(this.dbPath);
    }
  }

  getDb(): Database.Database {
    if (!this._isOpen) throw new Error('Database connection is closed');
    return this.db;
  }
}

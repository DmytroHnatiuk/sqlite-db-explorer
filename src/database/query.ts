import { DatabaseConnection } from './connection';
import { quoteId } from './utils';
import type { SortConfig, FilterConfig, QueryResult } from '../shared/messages';

interface GetTableDataOptions {
  page: number;
  pageSize: number;
  sort?: SortConfig;
  filters?: FilterConfig[];
}

export class QueryExecutor {
  constructor(private conn: DatabaseConnection) {}

  getTableData(table: string, options: GetTableDataOptions): QueryResult {
    const db = this.conn.getDb();
    const { page, pageSize, sort, filters } = options;
    const offset = (page - 1) * pageSize;

    let whereClause = '';
    const params: unknown[] = [];

    if (filters && filters.length > 0) {
      const conditions = filters.map(f => {
        switch (f.operator) {
          case 'eq': params.push(f.value); return `${quoteId(f.column)} = ?`;
          case 'neq': params.push(f.value); return `${quoteId(f.column)} != ?`;
          case 'gt': params.push(f.value); return `${quoteId(f.column)} > ?`;
          case 'lt': params.push(f.value); return `${quoteId(f.column)} < ?`;
          case 'gte': params.push(f.value); return `${quoteId(f.column)} >= ?`;
          case 'lte': params.push(f.value); return `${quoteId(f.column)} <= ?`;
          case 'like': params.push(`%${f.value}%`); return `${quoteId(f.column)} LIKE ?`;
          case 'is_null': return `${quoteId(f.column)} IS NULL`;
          case 'is_not_null': return `${quoteId(f.column)} IS NOT NULL`;
          default: return '1=1';
        }
      });
      whereClause = `WHERE ${conditions.join(' AND ')}`;
    }

    const orderClause = sort ? `ORDER BY ${quoteId(sort.column)} ${sort.direction === 'desc' ? 'DESC' : 'ASC'}` : '';

    const start = performance.now();

    const countSql = `SELECT COUNT(*) as count FROM ${quoteId(table)} ${whereClause}`;
    const totalRows = (db.prepare(countSql).get(...params) as { count: number }).count;

    const dataSql = `SELECT * FROM ${quoteId(table)} ${whereClause} ${orderClause} LIMIT ? OFFSET ?`;
    const rows = db.prepare(dataSql).all(...params, pageSize, offset) as Record<string, unknown>[];

    const columns = rows.length > 0 ? Object.keys(rows[0]) : this.getColumnNames(table);

    return {
      columns,
      rows,
      totalRows,
      executionTime: performance.now() - start,
    };
  }

  executeQuery(sql: string): QueryResult {
    const db = this.conn.getDb();
    const start = performance.now();
    const trimmed = sql.trim();

    if (trimmed.toUpperCase().startsWith('SELECT') || trimmed.toUpperCase().startsWith('WITH') || trimmed.toUpperCase().startsWith('PRAGMA')) {
      const rows = db.prepare(trimmed).all() as Record<string, unknown>[];
      const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
      return {
        columns,
        rows,
        totalRows: rows.length,
        executionTime: performance.now() - start,
      };
    } else {
      const result = db.prepare(trimmed).run();
      return {
        columns: ['changes', 'lastInsertRowid'],
        rows: [{ changes: result.changes, lastInsertRowid: Number(result.lastInsertRowid) }],
        totalRows: 1,
        executionTime: performance.now() - start,
      };
    }
  }

  getBlobData(table: string, primaryKey: Record<string, unknown>, column: string): { data: Buffer; mimeType: string } {
    const db = this.conn.getDb();

    const pkEntries = Object.entries(primaryKey);
    const whereClause = pkEntries.map(([col]) => `${quoteId(col)} = ?`).join(' AND ');
    const params = pkEntries.map(([, val]) => val);

    const sqlStr = `SELECT ${quoteId(column)} FROM ${quoteId(table)} WHERE ${whereClause} LIMIT 1`;
    const row = db.prepare(sqlStr).get(...params) as Record<string, unknown> | undefined;

    if (!row) throw new Error('Row not found');
    const blob = row[column];
    if (!(blob instanceof Buffer)) throw new Error('Column is not a BLOB');

    return { data: blob, mimeType: detectMimeType(blob) };
  }

  private getColumnNames(table: string): string[] {
    const db = this.conn.getDb();
    const cols = db.prepare(`PRAGMA table_info(${quoteId(table)})`).all() as { name: string }[];
    return cols.map(c => c.name);
  }
}

function detectMimeType(buffer: Buffer): string {
  if (buffer.length < 4) return 'application/octet-stream';

  // PNG
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
    return 'image/png';
  }
  // JPEG
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return 'image/jpeg';
  }
  // GIF
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) {
    return 'image/gif';
  }
  // WebP (RIFF....WEBP)
  if (buffer.length >= 12 && buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
      buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) {
    return 'image/webp';
  }
  // SVG (starts with < and contains <svg)
  const textStart = buffer.subarray(0, Math.min(buffer.length, 256)).toString('utf-8');
  if (textStart.trim().startsWith('<') && textStart.includes('<svg')) {
    return 'image/svg+xml';
  }
  // PDF
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return 'application/pdf';
  }

  // Try to detect text content
  try {
    const text = buffer.toString('utf-8');
    if (!text.includes('\uFFFD')) {
      const trimmed = text.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'application/json';
      if (trimmed.startsWith('<?xml') || trimmed.startsWith('<!DOCTYPE')) return 'application/xml';
      return 'text/plain';
    }
  } catch { /* not text */ }

  return 'application/octet-stream';
}

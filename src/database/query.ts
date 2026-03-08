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

  private getColumnNames(table: string): string[] {
    const db = this.conn.getDb();
    const cols = db.prepare(`PRAGMA table_info(${quoteId(table)})`).all() as { name: string }[];
    return cols.map(c => c.name);
  }
}

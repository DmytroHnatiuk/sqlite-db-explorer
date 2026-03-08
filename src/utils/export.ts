import type { QueryResult } from '../shared/messages';
import { quoteId } from '../database/utils';

export function exportToCsv(result: QueryResult): string {
  const header = result.columns.map(escCsv).join(',');
  const rows = result.rows.map(row =>
    result.columns.map(col => escCsv(String((row as Record<string, unknown>)[col] ?? ''))).join(',')
  );
  return [header, ...rows].join('\n');
}

function escCsv(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportToJson(result: QueryResult): string {
  return JSON.stringify(result.rows, null, 2);
}

export function exportToSql(result: QueryResult, tableName: string): string {
  if (result.rows.length === 0) return '';

  return result.rows.map(row => {
    const r = row as Record<string, unknown>;
    const cols = result.columns.map(c => quoteId(c)).join(', ');
    const vals = result.columns.map(col => {
      const v = r[col];
      if (v === null) return 'NULL';
      if (typeof v === 'number') return String(v);
      return `'${String(v).replace(/'/g, "''")}'`;
    }).join(', ');
    return `INSERT INTO ${quoteId(tableName)} (${cols}) VALUES (${vals});`;
  }).join('\n');
}

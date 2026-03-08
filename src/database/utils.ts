/**
 * Safely quotes a SQLite identifier (table name, column name, etc.)
 * by doubling any embedded double-quotes and wrapping in double-quotes.
 */
export function quoteId(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

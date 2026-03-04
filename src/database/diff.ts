import { SchemaInspector } from './schema';
import { DatabaseConnection } from './connection';
import type { TableInfo, ColumnInfo } from '../shared/messages';

export interface SchemaDiff {
  addedTables: string[];
  removedTables: string[];
  modifiedTables: TableDiff[];
}

export interface TableDiff {
  name: string;
  addedColumns: ColumnInfo[];
  removedColumns: ColumnInfo[];
  modifiedColumns: { name: string; from: ColumnInfo; to: ColumnInfo }[];
}

export function diffSchemas(conn1: DatabaseConnection, conn2: DatabaseConnection): SchemaDiff {
  const inspector1 = new SchemaInspector(conn1);
  const inspector2 = new SchemaInspector(conn2);

  const tables1 = inspector1.getTables();
  const tables2 = inspector2.getTables();

  const names1 = new Set(tables1.map(t => t.name));
  const names2 = new Set(tables2.map(t => t.name));

  const addedTables = [...names2].filter(n => !names1.has(n));
  const removedTables = [...names1].filter(n => !names2.has(n));

  const modifiedTables: TableDiff[] = [];

  for (const name of names1) {
    if (!names2.has(name)) continue;
    const t1 = tables1.find(t => t.name === name)!;
    const t2 = tables2.find(t => t.name === name)!;

    const cols1 = new Map(t1.columns.map(c => [c.name, c]));
    const cols2 = new Map(t2.columns.map(c => [c.name, c]));

    const addedColumns = t2.columns.filter(c => !cols1.has(c.name));
    const removedColumns = t1.columns.filter(c => !cols2.has(c.name));
    const modifiedColumns: TableDiff['modifiedColumns'] = [];

    for (const [name, col1] of cols1) {
      const col2 = cols2.get(name);
      if (!col2) continue;
      if (col1.type !== col2.type || col1.notnull !== col2.notnull || col1.pk !== col2.pk || col1.defaultValue !== col2.defaultValue) {
        modifiedColumns.push({ name, from: col1, to: col2 });
      }
    }

    if (addedColumns.length > 0 || removedColumns.length > 0 || modifiedColumns.length > 0) {
      modifiedTables.push({ name, addedColumns, removedColumns, modifiedColumns });
    }
  }

  return { addedTables, removedTables, modifiedTables };
}

export function generateMigrationSql(diff: SchemaDiff, sourceConn: DatabaseConnection): string {
  const lines: string[] = [];
  const inspector = new SchemaInspector(sourceConn);

  for (const tableName of diff.addedTables) {
    // Get CREATE TABLE from source - we'd need the target DB for this
    lines.push(`-- TODO: CREATE TABLE "${tableName}" (copy DDL from target database)`);
  }

  for (const tableName of diff.removedTables) {
    lines.push(`DROP TABLE IF EXISTS "${tableName}";`);
  }

  for (const mod of diff.modifiedTables) {
    for (const col of mod.addedColumns) {
      const parts = [`"${col.name}"`, col.type];
      if (col.notnull) parts.push('NOT NULL');
      if (col.defaultValue !== null) parts.push(`DEFAULT ${col.defaultValue}`);
      lines.push(`ALTER TABLE "${mod.name}" ADD COLUMN ${parts.join(' ')};`);
    }
    for (const col of mod.removedColumns) {
      lines.push(`ALTER TABLE "${mod.name}" DROP COLUMN "${col.name}";`);
    }
    for (const col of mod.modifiedColumns) {
      lines.push(`-- Column "${col.name}" in "${mod.name}" changed: ${col.from.type} -> ${col.to.type} (manual migration needed)`);
    }
  }

  return lines.join('\n');
}

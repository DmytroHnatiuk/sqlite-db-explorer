import { describe, it, expect } from 'vitest';
import { exportToCsv, exportToJson, exportToSql } from './export';
import type { QueryResult } from '../shared/messages';

const sampleResult: QueryResult = {
  columns: ['id', 'name', 'email'],
  rows: [
    { id: 1, name: 'Alice', email: 'a@b.com' },
    { id: 2, name: 'Bob "B"', email: null },
  ],
  totalRows: 2,
  executionTime: 1,
};

describe('exportToCsv', () => {
  it('exports with header and rows', () => {
    const csv = exportToCsv(sampleResult);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('id,name,email');
    expect(lines[1]).toBe('1,Alice,a@b.com');
    expect(lines[2]).toBe('2,"Bob ""B""",');
  });
});

describe('exportToJson', () => {
  it('exports as JSON array', () => {
    const json = exportToJson(sampleResult);
    const parsed = JSON.parse(json);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].name).toBe('Alice');
  });
});

describe('exportToSql', () => {
  it('generates INSERT statements', () => {
    const sql = exportToSql(sampleResult, 'users');
    expect(sql).toContain('INSERT INTO "users"');
    expect(sql).toContain("'Alice'");
    expect(sql).toContain('NULL');
  });
});

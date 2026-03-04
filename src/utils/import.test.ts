import { describe, it, expect } from 'vitest';
import { parseCsv, parseJson } from './import';

describe('parseCsv', () => {
  it('parses simple CSV', () => {
    const result = parseCsv('name,age\nAlice,30\nBob,25');
    expect(result.columns).toEqual(['name', 'age']);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toEqual({ name: 'Alice', age: '30' });
  });

  it('handles quoted fields', () => {
    const result = parseCsv('name,bio\n"Alice ""A""","hello, world"');
    expect(result.rows[0].name).toBe('Alice "A"');
    expect(result.rows[0].bio).toBe('hello, world');
  });
});

describe('parseJson', () => {
  it('parses JSON array', () => {
    const result = parseJson('[{"name":"Alice","age":30}]');
    expect(result.columns).toEqual(['name', 'age']);
    expect(result.rows).toHaveLength(1);
  });
});

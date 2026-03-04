import { create } from 'zustand';
import type { RowChange } from '../shared/messages';

interface PendingEdit {
  rowIndex: number;
  column: string;
  originalValue: unknown;
  newValue: unknown;
}

interface EditState {
  pendingEdits: Map<string, PendingEdit>;
  pendingDeletes: Set<number>;
  pendingInserts: Record<string, unknown>[];

  setEdit: (rowIndex: number, column: string, originalValue: unknown, newValue: unknown) => void;
  removeEdit: (rowIndex: number, column: string) => void;
  toggleDelete: (rowIndex: number) => void;
  addInsert: (row: Record<string, unknown>) => void;
  removeInsert: (index: number) => void;
  clear: () => void;
  hasChanges: () => boolean;
  getChanges: (table: string, columns: string[], rows: Record<string, unknown>[], pkColumns: string[]) => RowChange[];
}

export const useEditStore = create<EditState>((set, get) => ({
  pendingEdits: new Map(),
  pendingDeletes: new Set(),
  pendingInserts: [],

  setEdit: (rowIndex, column, originalValue, newValue) => {
    set(state => {
      const key = `${rowIndex}:${column}`;
      const next = new Map(state.pendingEdits);
      if (newValue === originalValue) {
        next.delete(key);
      } else {
        next.set(key, { rowIndex, column, originalValue, newValue });
      }
      return { pendingEdits: next };
    });
  },

  removeEdit: (rowIndex, column) => {
    set(state => {
      const next = new Map(state.pendingEdits);
      next.delete(`${rowIndex}:${column}`);
      return { pendingEdits: next };
    });
  },

  toggleDelete: (rowIndex) => {
    set(state => {
      const next = new Set(state.pendingDeletes);
      if (next.has(rowIndex)) next.delete(rowIndex); else next.add(rowIndex);
      return { pendingDeletes: next };
    });
  },

  addInsert: (row) => set(state => ({ pendingInserts: [...state.pendingInserts, row] })),
  removeInsert: (index) => set(state => ({ pendingInserts: state.pendingInserts.filter((_, i) => i !== index) })),
  clear: () => set({ pendingEdits: new Map(), pendingDeletes: new Set(), pendingInserts: [] }),

  hasChanges: () => {
    const s = get();
    return s.pendingEdits.size > 0 || s.pendingDeletes.size > 0 || s.pendingInserts.length > 0;
  },

  getChanges: (table, columns, rows, pkColumns) => {
    const s = get();
    const changes: RowChange[] = [];

    const editsByRow = new Map<number, Record<string, unknown>>();
    for (const edit of s.pendingEdits.values()) {
      if (!editsByRow.has(edit.rowIndex)) editsByRow.set(edit.rowIndex, {});
      editsByRow.get(edit.rowIndex)![edit.column] = edit.newValue;
    }
    for (const [rowIndex, changedCols] of editsByRow) {
      const row = rows[rowIndex];
      const pk: Record<string, unknown> = {};
      for (const col of pkColumns) pk[col] = row[col];
      changes.push({ type: 'update', table, primaryKey: pk, changes: changedCols });
    }

    for (const rowIndex of s.pendingDeletes) {
      const row = rows[rowIndex];
      const pk: Record<string, unknown> = {};
      for (const col of pkColumns) pk[col] = row[col];
      changes.push({ type: 'delete', table, primaryKey: pk });
    }

    for (const row of s.pendingInserts) {
      changes.push({ type: 'insert', table, primaryKey: {}, row });
    }

    return changes;
  },
}));

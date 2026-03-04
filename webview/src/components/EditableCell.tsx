import { useState, useRef, useEffect } from 'react';

interface EditableCellProps {
  value: unknown;
  onSave: (newValue: unknown) => void;
  isDirty: boolean;
}

export function EditableCell({ value, onSave, isDirty }: EditableCellProps) {
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const handleDoubleClick = () => {
    setEditValue(value === null ? '' : String(value));
    setEditing(true);
  };

  const handleSave = () => {
    setEditing(false);
    const newVal = editValue === '' && value === null ? null : editValue;
    onSave(newVal);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSave();
    if (e.key === 'Escape') setEditing(false);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        className="datagrid__search"
        value={editValue}
        onChange={e => setEditValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        style={{ width: '100%', margin: '-2px 0' }}
      />
    );
  }

  const display = value === null
    ? <span className="datagrid__null">NULL</span>
    : String(value);

  return (
    <span
      onDoubleClick={handleDoubleClick}
      style={{
        cursor: 'text',
        background: isDirty ? 'var(--vscode-diffEditor-insertedTextBackground)' : undefined,
        padding: isDirty ? '0 2px' : undefined,
      }}
    >
      {display}
    </span>
  );
}

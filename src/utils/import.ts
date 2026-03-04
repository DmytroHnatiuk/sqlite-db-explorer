export function parseCsv(content: string): { columns: string[]; rows: Record<string, string>[] } {
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length === 0) return { columns: [], rows: [] };

  const columns = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map(line => {
    const values = parseCsvLine(line);
    const row: Record<string, string> = {};
    columns.forEach((col, i) => {
      row[col] = values[i] ?? '';
    });
    return row;
  });

  return { columns, rows };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

export function parseJson(content: string): { columns: string[]; rows: Record<string, unknown>[] } {
  const data = JSON.parse(content);
  if (!Array.isArray(data) || data.length === 0) return { columns: [], rows: [] };
  const columns = Object.keys(data[0]);
  return { columns, rows: data };
}

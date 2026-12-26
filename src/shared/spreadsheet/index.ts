export type SheetRow = Record<string, string>;

const headerName = (text: string): string => text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');

export async function readSheet(file: File): Promise<SheetRow[]> {
  const { read, utils } = await import('xlsx');
  const book = read(await file.arrayBuffer(), { raw: true });
  const sheet = book.SheetNames[0] ? book.Sheets[book.SheetNames[0]] : undefined;
  if (!sheet) return [];
  const rows = utils.sheet_to_json<Record<string, unknown>>(sheet, { raw: false, dateNF: 'yyyy-mm-dd', defval: '' });
  return rows.map((row) => Object.fromEntries(Object.entries(row).map(([head, value]) => [headerName(head), String(value).trim()])));
}

const formulaStart = /^[=@\t\r]|^[+-](?![\d\s-]+$)/;

const safeCell = (text: string): string => (formulaStart.test(text) ? `'${text}` : text);

export type SheetFormat = 'xlsx' | 'csv';

export async function writeSheet(name: string, columns: readonly string[], rows: readonly SheetRow[], format: SheetFormat): Promise<void> {
  const { utils, writeFile } = await import('xlsx');
  const cells = rows.map((row) => columns.map((column) => (format === 'csv' ? safeCell(row[column] ?? '') : (row[column] ?? ''))));
  const sheet = utils.aoa_to_sheet([[...columns], ...cells]);
  sheet['!cols'] = columns.map((column) => ({ wch: Math.max(12, column.length + 2) }));
  const book = utils.book_new();
  utils.book_append_sheet(book, sheet, 'Sheet1');
  writeFile(book, `${name}.${format}`, { bookType: format });
}

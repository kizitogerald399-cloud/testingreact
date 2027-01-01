const path = require('node:path');
const ExcelJS = require('exceljs');
const { parse } = require('csv-parse/sync');
const { stringify } = require('csv-stringify/sync');

function sanitizeSpreadsheetCell(value) {
  if (value === null || value === undefined) return '';
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

function buildCsvBuffer(columns, rows, { includeBom = true } = {}) {
  const headers = columns.map((column) => column.label);
  const records = rows.map((row) => columns.map((column) => (
    sanitizeSpreadsheetCell(row[column.key])
  )));
  const csv = stringify(records, { header: true, columns: headers });
  const content = Buffer.from(csv, 'utf8');
  return includeBom
    ? Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), content])
    : content;
}

async function buildXlsxBuffer(columns, rows, { sheetName = 'Stock' } = {}) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName);
  worksheet.columns = columns.map((column) => ({
    header: column.label,
    key: column.key,
    width: column.width || 18,
  }));
  worksheet.addRows(rows.map((row) => Object.fromEntries(
    columns.map((column) => [column.key, sanitizeSpreadsheetCell(row[column.key])])
  )));
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: Math.max(columns.length, 1) },
  };
  worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E3A8A' },
  };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function normalizeCell(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value !== 'object') return value;
  if (Array.isArray(value.richText)) {
    return value.richText.map((part) => part.text || '').join('');
  }
  if ('text' in value && typeof value.text === 'string') return value.text;
  if ('result' in value) return normalizeCell(value.result);
  return '';
}

function isBlankRow(values) {
  return values.every((value) => value === '' || value === null || value === undefined);
}

async function parseSpreadsheetFile(file) {
  const extension = path.extname(file.originalname || '').toLowerCase();
  if (extension === '.csv') {
    const records = parse(file.buffer, {
      bom: true,
      skip_empty_lines: false,
      relax_column_count: true,
    });
    const nonBlankRows = records
      .map((values, index) => ({ values, index }))
      .filter(({ values }) => !isBlankRow(values));
    if (nonBlankRows.length === 0) return { headers: [], rows: [] };
    const headers = nonBlankRows[0].values.map((value) => String(value ?? '').trim());
    const rows = nonBlankRows.slice(1)
      .map(({ values, index }) => {
        const row = headers.map((_, columnIndex) => normalizeCell(values[columnIndex]));
        Object.defineProperty(row, 'rowNumber', { value: index + 1 });
        return row;
      })
      .filter((row) => !isBlankRow(row));
    return { headers, rows };
  }

  if (extension !== '.xlsx') {
    throw new Error('Upload a .csv or .xlsx spreadsheet.');
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(file.buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return { headers: [], rows: [] };
  const firstRow = worksheet.getRow(1);
  const headers = [];
  for (let column = 1; column <= firstRow.cellCount; column += 1) {
    headers.push(String(normalizeCell(firstRow.getCell(column).value) ?? '').trim());
  }
  const rows = [];
  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const values = headers.map((_, index) => normalizeCell(row.getCell(index + 1).value));
    if (!isBlankRow(values)) {
      Object.defineProperty(values, 'rowNumber', { value: rowNumber });
      rows.push(values);
    }
  }
  return { headers, rows };
}

module.exports = {
  sanitizeSpreadsheetCell,
  buildCsvBuffer,
  buildXlsxBuffer,
  parseSpreadsheetFile,
};

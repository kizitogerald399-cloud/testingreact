const stockService = require('./stock.service');
const { validateStockItemInput, isValidStockItemId } = require('./stock.validator');
const {
  buildCsvBuffer,
  buildXlsxBuffer,
  parseSpreadsheetFile,
} = require('../../shared/spreadsheet');
const { stockColumns, stockColumnByKey } = require('./stock.columns');

function readStockFilters(req) {
  const searchValue = req.query.search ?? '';
  const categoryValue = req.query.category ?? '';
  if (typeof searchValue !== 'string' || typeof categoryValue !== 'string') {
    return { error: 'Search and category filters must be strings.' };
  }
  return { searchValue, categoryValue };
}

function normalizeHeader(value) {
  return String(value).toLocaleLowerCase().replace(/[^a-z0-9]/g, '');
}

function suggestStockMapping(headers) {
  const normalizedHeaders = headers.map(normalizeHeader);
  return Object.fromEntries(stockColumns
    .filter((column) => column.importable)
    .map((column) => {
      const candidates = [column.key, column.label, ...column.aliases]
        .map(normalizeHeader);
      const matchedIndex = normalizedHeaders.findIndex((header) => candidates.includes(header));
      return [column.key, matchedIndex < 0 ? '' : headers[matchedIndex]];
    }));
}

function validateSpreadsheetRow(values, headers, mapping) {
  const body = {};
  for (const column of stockColumns.filter((candidate) => candidate.importable)) {
    const sourceHeader = mapping[column.key];
    if (!sourceHeader) continue;
    const sourceIndex = headers.indexOf(sourceHeader);
    if (sourceIndex < 0) continue;
    const value = values[sourceIndex];
    if (column.key === 'quantity') {
      body.quantity = value === '' || value === null || value === undefined
        || (typeof value === 'string' && !value.trim())
        ? Number.NaN
        : Number(value);
    } else if (column.key === 'unit_price') {
      body.unit_price = value === '' || value === null || value === undefined
        || (typeof value === 'string' && !value.trim())
        ? null
        : Number(value);
    } else {
      body[column.key] = value === '' || value === null || value === undefined
        ? (column.required ? '' : null)
        : String(value);
    }
  }
  return validateStockItemInput(body);
}

async function listItems(req, res) {
  const filters = readStockFilters(req);
  if (filters.error) {
    return res.status(400).json({
      success: false,
      message: filters.error,
    });
  }
  try {
    const { rows } = await stockService.listStock(filters.searchValue, filters.categoryValue);
    return res.json({ items: rows });
  } catch (error) {
    console.error('Error loading stock items:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load stock items.',
    });
  }
}

async function exportItems(req, res) {
  const filters = readStockFilters(req);
  if (filters.error) {
    return res.status(400).json({ success: false, message: filters.error });
  }
  const format = req.query.format ?? 'csv';
  if (typeof format !== 'string' || !['csv', 'xlsx'].includes(format)) {
    return res.status(400).json({ success: false, message: 'Format must be csv or xlsx.' });
  }
  const requestedColumns = req.query.columns === undefined
    ? stockColumns.filter((column) => column.exportable).map((column) => column.key)
    : typeof req.query.columns === 'string'
      ? [...new Set(req.query.columns.split(',').filter((key) => (
        stockColumnByKey.get(key)?.exportable
      )))]
      : [];
  if (requestedColumns.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Select at least one valid stock column to export.',
    });
  }
  const columns = requestedColumns.map((key) => stockColumnByKey.get(key));
  try {
    const { rows } = await stockService.exportStock(
      filters.searchValue,
      filters.categoryValue,
      requestedColumns
    );
    const buffer = format === 'csv'
      ? buildCsvBuffer(columns, rows)
      : await buildXlsxBuffer(columns, rows, { sheetName: 'Stock' });
    const extension = format === 'csv' ? 'csv' : 'xlsx';
    res.set({
      'Content-Type': format === 'csv'
        ? 'text/csv; charset=utf-8'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="stock-export.${extension}"`,
      'Access-Control-Expose-Headers': 'Content-Disposition',
    });
    return res.send(buffer);
  } catch (error) {
    console.error('Error exporting stock items:', error);
    return res.status(500).json({ success: false, message: 'Unable to export stock items.' });
  }
}

async function previewImport(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Choose a .csv or .xlsx file.' });
  }
  try {
    const { headers, rows } = await parseSpreadsheetFile(req.file);
    return res.json({
      headers,
      sampleRows: rows.slice(0, 5),
      suggestedMapping: suggestStockMapping(headers),
      totalRows: rows.length,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Unable to read the spreadsheet.',
    });
  }
}

async function importItems(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Choose a .csv or .xlsx file.' });
  }
  let parsed;
  try {
    parsed = await parseSpreadsheetFile(req.file);
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Unable to read the spreadsheet.',
    });
  }

  let mapping;
  try {
    mapping = JSON.parse(req.body.mapping || '{}');
  } catch {
    return res.status(400).json({ success: false, message: 'Column mapping must be valid JSON.' });
  }
  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) {
    return res.status(400).json({ success: false, message: 'Column mapping must be an object.' });
  }
  for (const [field, sourceHeader] of Object.entries(mapping)) {
    if (!stockColumnByKey.get(field)?.importable) {
      return res.status(400).json({ success: false, message: 'Column mapping contains an unsupported field.' });
    }
    if (sourceHeader !== '' && (
      typeof sourceHeader !== 'string' || !parsed.headers.includes(sourceHeader)
    )) {
      return res.status(400).json({ success: false, message: 'Column mapping contains an unsupported header.' });
    }
  }
  const requiredColumns = stockColumns.filter((column) => column.importable && column.required);
  if (requiredColumns.some((column) => typeof mapping[column.key] !== 'string' || !mapping[column.key])) {
    return res.status(400).json({
      success: false,
      message: 'Map all required stock fields before importing.',
    });
  }
  const duplicateMode = req.body.duplicateMode || 'skip';
  if (!['skip', 'error'].includes(duplicateMode)) {
    return res.status(400).json({ success: false, message: 'Duplicate mode must be skip or error.' });
  }

  const validItems = [];
  const errors = [];
  parsed.rows.forEach((values, index) => {
    const rowNumber = values.rowNumber || index + 2;
    const result = validateSpreadsheetRow(values, parsed.headers, mapping);
    if (result.error) {
      errors.push({ row: rowNumber, reason: result.error });
      return;
    }
    validItems.push({ item: result.item, row: rowNumber });
  });

  try {
    const result = await stockService.importStock(
      validItems,
      req.authenticatedUser.id,
      duplicateMode
    );
    errors.push(...result.errors);
    errors.sort((left, right) => left.row - right.row);
    return res.json({
      totalRows: parsed.rows.length,
      inserted: result.inserted,
      skipped: parsed.rows.length - result.inserted,
      errors,
    });
  } catch (error) {
    console.error('Error importing stock items:', error);
    return res.status(500).json({ success: false, message: 'Unable to import stock items.' });
  }
}

async function createItem(req, res) {
  const { item, error } = validateStockItemInput(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const { rows } = await stockService.createStock(item, req.authenticatedUser.id);
    return res.status(201).json({ item: rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'An item with this serial number already exists.',
      });
    }
    console.error('Error creating stock item:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to create stock item.',
    });
  }
}

async function updateItem(req, res) {
  const itemId = req.params.id;
  if (!isValidStockItemId(itemId)) {
    return res.status(400).json({ success: false, message: 'Invalid stock item ID.' });
  }
  const { item, error } = validateStockItemInput(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const { rows } = await stockService.updateStock(itemId, item);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Stock item not found.' });
    }
    return res.json({ item: rows[0] });
  } catch (updateError) {
    if (updateError.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'An item with this serial number already exists.',
      });
    }
    console.error('Error updating stock item:', updateError);
    return res.status(500).json({
      success: false,
      message: 'Unable to update stock item.',
    });
  }
}

module.exports = {
  listItems,
  exportItems,
  previewImport,
  importItems,
  createItem,
  updateItem,
};

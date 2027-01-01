const { pool } = require('../../config/db');
const {
  stockColumns,
  stockColumnByKey,
  stockItemSqlColumns,
} = require('./stock.columns');

function buildStockWhere(searchValue, categoryValue) {
  const filters = [];
  const values = [];
  const search = searchValue.trim();
  const category = categoryValue.trim();
  if (search) {
    values.push(`%${search}%`);
    const parameter = `$${values.length}`;
    filters.push(`(
      name ILIKE ${parameter}
      OR serial_number ILIKE ${parameter}
      OR category ILIKE ${parameter}
      OR supplier ILIKE ${parameter}
      OR location ILIKE ${parameter}
    )`);
  }
  if (category) {
    values.push(category);
    filters.push(`category ILIKE $${values.length}`);
  }
  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  return { whereClause, values };
}

async function listStock(searchValue, categoryValue) {
  const { whereClause, values } = buildStockWhere(searchValue, categoryValue);
  return pool.query(
    `SELECT ${stockItemSqlColumns}
     FROM public.stock_items
     ${whereClause}
     ORDER BY created_at DESC`,
    values
  );
}

async function exportStock(searchValue, categoryValue, requestedColumns) {
  const columns = requestedColumns.filter((key) => (
    stockColumnByKey.get(key)?.exportable
  ));
  if (columns.length === 0) {
    throw new Error('At least one exportable stock column is required.');
  }
  const { whereClause, values } = buildStockWhere(searchValue, categoryValue);
  return pool.query(
    `SELECT ${columns.join(', ')}
     FROM public.stock_items
     ${whereClause}
     ORDER BY created_at DESC`,
    values
  );
}

function createStock(item, userId) {
  return pool.query(
    `INSERT INTO public.stock_items
       (name, serial_number, quantity, category, unit_price, supplier, location, notes, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING ${stockItemSqlColumns}`,
    [
      item.name,
      item.serial_number,
      item.quantity,
      item.category,
      item.unit_price,
      item.supplier,
      item.location,
      item.notes,
      userId,
    ]
  );
}

function updateStock(itemId, item) {
  return pool.query(
    `UPDATE public.stock_items
     SET name = $1,
         serial_number = $2,
         quantity = $3,
         category = $4,
         unit_price = $5,
         supplier = $6,
         location = $7,
         notes = $8,
         updated_at = NOW()
     WHERE id = $9
     RETURNING ${stockItemSqlColumns}`,
    [
      item.name,
      item.serial_number,
      item.quantity,
      item.category,
      item.unit_price,
      item.supplier,
      item.location,
      item.notes,
      itemId,
    ]
  );
}

async function importStock(items, userId, duplicateMode) {
  const client = await pool.connect();
  let inserted = 0;
  let skipped = 0;
  const errors = [];
  const serialNumbers = [...new Set(items.map(({ item }) => item.serial_number))];

  try {
    await client.query('BEGIN');
    const existing = await client.query(
      'SELECT serial_number FROM public.stock_items WHERE serial_number = ANY($1::text[])',
      [serialNumbers]
    );
    const seenSerialNumbers = new Set(existing.rows.map((row) => row.serial_number));

    for (const { item, row } of items) {
      if (seenSerialNumbers.has(item.serial_number)) {
        skipped += 1;
        if (duplicateMode === 'error') {
          errors.push({ row, reason: 'Serial number already exists.' });
        }
        continue;
      }

      await client.query('SAVEPOINT stock_import_row');
      try {
        await client.query(
          `INSERT INTO public.stock_items
             (name, serial_number, quantity, category, unit_price, supplier, location, notes, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            item.name,
            item.serial_number,
            item.quantity,
            item.category,
            item.unit_price,
            item.supplier,
            item.location,
            item.notes,
            userId,
          ]
        );
        await client.query('RELEASE SAVEPOINT stock_import_row');
        seenSerialNumbers.add(item.serial_number);
        inserted += 1;
      } catch (error) {
        if (error.code !== '23505') throw error;
        await client.query('ROLLBACK TO SAVEPOINT stock_import_row');
        await client.query('RELEASE SAVEPOINT stock_import_row');
        skipped += 1;
        if (duplicateMode === 'error') {
          errors.push({ row, reason: 'Serial number already exists.' });
        }
      }
    }

    await client.query('COMMIT');
    return { inserted, skipped, errors };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  listStock,
  exportStock,
  createStock,
  updateStock,
  importStock,
  stockColumns,
  stockColumnByKey,
};

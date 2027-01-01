function normalizeOptionalStockText(value) {
  if (value === undefined || value === null) return { valid: true, value: null };
  if (typeof value !== 'string') return { valid: false, value: null };
  return { valid: true, value: value.trim() || null };
}

function normalizeStockUnitPrice(value) {
  if (value === undefined || value === null || value === '') {
    return { valid: true, value: null };
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return { valid: false, value: null };
  }
  return { valid: true, value };
}

function validateStockItemInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Provide valid stock item details.' };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const serialNumber = typeof body.serial_number === 'string' ? body.serial_number.trim() : '';
  if (!name) return { error: 'Item name is required.' };
  if (!serialNumber) return { error: 'Serial number is required.' };
  if (!Number.isInteger(body.quantity) || body.quantity < 0) {
    return { error: 'Quantity must be a non-negative integer.' };
  }

  const category = normalizeOptionalStockText(body.category);
  const supplier = normalizeOptionalStockText(body.supplier);
  const location = normalizeOptionalStockText(body.location);
  const notes = normalizeOptionalStockText(body.notes);
  const unitPrice = normalizeStockUnitPrice(body.unit_price);
  if (![category, supplier, location, notes, unitPrice].every((field) => field.valid)) {
    return { error: 'Optional stock details must contain valid values.' };
  }

  return {
    item: {
      name,
      serial_number: serialNumber,
      quantity: body.quantity,
      category: category.value,
      unit_price: unitPrice.value,
      supplier: supplier.value,
      location: location.value,
      notes: notes.value,
    },
  };
}

function isValidStockItemId(id) {
  const numericId = /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
  const uuidId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
  return numericId || uuidId;
}

module.exports = { validateStockItemInput, isValidStockItemId };

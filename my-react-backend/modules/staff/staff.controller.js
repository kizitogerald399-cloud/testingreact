const staffService = require('./staff.service');
const { validateStaffInput, isValidStaffId } = require('./staff.validator');
const {
  buildCsvBuffer,
  buildXlsxBuffer,
  parseSpreadsheetFile,
} = require('../../shared/spreadsheet');
const { getResendClient } = require('../../config/mailer');
const { frontendUrl } = require('../../config/env');
const { staffColumns, staffColumnByKey } = require('./staff.columns');

function readStaffFilters(req) {
  const search = req.query.search ?? '';
  const role = req.query.role ?? '';
  const status = req.query.status ?? '';
  if ([search, role, status].some((value) => typeof value !== 'string')) {
    return { error: 'Search, role, and status filters must be strings.' };
  }
  if (status.trim()) {
    return { error: 'Status filtering is unavailable because staff records have no status field.' };
  }
  return { search, role };
}

function normalizeHeader(value) {
  return String(value).toLocaleLowerCase().replace(/[^a-z0-9]/g, '');
}

function suggestStaffMapping(headers) {
  const normalizedHeaders = headers.map(normalizeHeader);
  return Object.fromEntries(staffColumns
    .filter((column) => column.importable)
    .map((column) => {
      const candidates = [column.key, column.label, ...column.aliases]
        .map(normalizeHeader);
      const matchedIndex = normalizedHeaders.findIndex((header) => candidates.includes(header));
      return [column.key, matchedIndex < 0 ? '' : headers[matchedIndex]];
    }));
}

function validateImportedStaffRow(values, headers, mapping) {
  const body = {};
  const mappedValues = {};
  for (const column of staffColumns.filter((candidate) => candidate.importable)) {
    const sourceHeader = mapping[column.key];
    if (!sourceHeader) continue;
    const sourceIndex = headers.indexOf(sourceHeader);
    if (sourceIndex < 0) continue;
    const value = values[sourceIndex];
    mappedValues[column.key] = value;
    const field = {
      full_name: 'fullName',
      phone_number: 'phoneNumber',
      date_of_birth: 'dateOfBirth',
    }[column.key] || column.key;
    body[field] = value === '' || value === null || value === undefined
      ? ''
      : String(value).trim();
  }
  if (typeof body.email === 'string') body.email = body.email.toLowerCase();
  const result = validateStaffInput(body);
  if (result.error) return { error: result.error, mappedValues };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.staff.email)) {
    return { error: 'Enter a valid email address.', mappedValues };
  }
  if (result.staff.fullName.length > 30) {
    return { error: 'Full name must be 30 characters or fewer.', mappedValues };
  }
  return { staff: result.staff, mappedValues };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

async function sendStaffInvites(staffRows) {
  const inviteErrors = [];
  let invitesSent = 0;
  const emailFrom = process.env.EMAIL_FROM;
  const registerUrl = frontendUrl ? `${frontendUrl.replace(/\/+$/, '')}/register` : '';
  let resend = null;
  if (emailFrom && registerUrl) {
    try {
      resend = getResendClient();
    } catch (error) {
      console.error('Unable to initialize staff invite email service:', {
        code: error.code,
      });
    }
  }

  for (const staff of staffRows) {
    if (!resend) {
      inviteErrors.push({
        row: staff.row,
        email: staff.email,
        reason: 'Email service is not configured for staff invitations.',
      });
      continue;
    }
    try {
      const { error } = await resend.emails.send({
        from: emailFrom,
        to: staff.email,
        subject: 'You are invited to register',
        html: `<p>Hello ${escapeHtml(staff.fullName)},</p>
          <p>You have been added to the staff list. Register to access the application:</p>
          <p><a href="${escapeHtml(registerUrl)}">Register</a></p>`,
      });
      if (error) throw error;
      invitesSent += 1;
    } catch (error) {
      console.error('Unable to send staff invite:', {
        row: staff.row,
        code: error.code,
      });
      inviteErrors.push({
        row: staff.row,
        email: staff.email,
        reason: error.message || 'Unable to send invitation.',
      });
    }
  }
  return { invitesSent, inviteErrors };
}

async function listStaff(req, res) {
  const filters = readStaffFilters(req);
  if (filters.error) {
    return res.status(400).json({ success: false, message: filters.error });
  }
  try {
    const { rows: staff } = await staffService.listStaff(filters.search, filters.role);
    return res.json({
      success: true,
      staff: staff.map(staffService.toPublicStaff),
    });
  } catch (error) {
    console.error('Error loading staff:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
}

async function exportStaff(req, res) {
  const filters = readStaffFilters(req);
  if (filters.error) {
    return res.status(400).json({ success: false, message: filters.error });
  }
  const format = req.query.format ?? 'csv';
  if (typeof format !== 'string' || !['csv', 'xlsx'].includes(format)) {
    return res.status(400).json({ success: false, message: 'Format must be csv or xlsx.' });
  }
  const requestedColumns = req.query.columns === undefined
    ? staffColumns.filter((column) => column.exportable).map((column) => column.key)
    : typeof req.query.columns === 'string'
      ? [...new Set(req.query.columns.split(',').filter((key) => (
        staffColumnByKey.get(key)?.exportable
      )))]
      : [];
  if (requestedColumns.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Select at least one valid staff column to export.',
    });
  }
  const columns = requestedColumns.map((key) => staffColumnByKey.get(key));
  try {
    const { rows } = await staffService.exportStaff(
      filters.search,
      filters.role,
      requestedColumns
    );
    const buffer = format === 'csv'
      ? buildCsvBuffer(columns, rows)
      : await buildXlsxBuffer(columns, rows, { sheetName: 'Staff' });
    const extension = format === 'csv' ? 'csv' : 'xlsx';
    res.set({
      'Content-Type': format === 'csv'
        ? 'text/csv; charset=utf-8'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="staff-export.${extension}"`,
      'Access-Control-Expose-Headers': 'Content-Disposition',
    });
    return res.send(buffer);
  } catch (error) {
    console.error('Error exporting staff:', error);
    return res.status(500).json({ success: false, message: 'Unable to export staff.' });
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
      suggestedMapping: suggestStaffMapping(headers),
      totalRows: rows.length,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Unable to read the spreadsheet.',
    });
  }
}

async function importStaff(req, res) {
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
    if (!staffColumnByKey.get(field)?.importable) {
      return res.status(400).json({ success: false, message: 'Column mapping contains an unsupported field.' });
    }
    if (sourceHeader !== '' && (
      typeof sourceHeader !== 'string' || !parsed.headers.includes(sourceHeader)
    )) {
      return res.status(400).json({ success: false, message: 'Column mapping contains an unsupported header.' });
    }
  }
  const requiredColumns = staffColumns.filter((column) => column.importable && column.required);
  if (requiredColumns.some((column) => typeof mapping[column.key] !== 'string' || !mapping[column.key])) {
    return res.status(400).json({
      success: false,
      message: 'Map all required staff fields before importing.',
    });
  }
  const duplicateMode = req.body.duplicateMode || 'skip';
  if (!['skip', 'error'].includes(duplicateMode)) {
    return res.status(400).json({ success: false, message: 'Duplicate mode must be skip or error.' });
  }
  const sendInvites = req.body.sendInvites === undefined
    ? false
    : req.body.sendInvites === true || req.body.sendInvites === 'true';
  if (req.body.sendInvites !== undefined && ![
    true,
    false,
    'true',
    'false',
  ].includes(req.body.sendInvites)) {
    return res.status(400).json({ success: false, message: 'sendInvites must be a boolean.' });
  }

  const validStaff = [];
  const errors = [];
  parsed.rows.forEach((values, index) => {
    const row = values.rowNumber || index + 2;
    const result = validateImportedStaffRow(values, parsed.headers, mapping);
    if (result.error) {
      const sourceEmail = result.mappedValues.email;
      errors.push({
        row,
        email: sourceEmail === undefined || sourceEmail === null
          ? ''
          : String(sourceEmail).trim().toLowerCase(),
        reason: result.error,
      });
      return;
    }
    validStaff.push({ staff: result.staff, row });
  });

  try {
    const inserted = await staffService.importStaff(validStaff, duplicateMode);
    errors.push(...inserted.errors);
    errors.sort((left, right) => left.row - right.row);
    const invitations = sendInvites
      ? await sendStaffInvites(inserted.insertedStaff)
      : { invitesSent: 0, inviteErrors: [] };
    return res.json({
      totalRows: parsed.rows.length,
      inserted: inserted.inserted,
      skipped: parsed.rows.length - inserted.inserted,
      errors,
      invitesSent: invitations.invitesSent,
      inviteErrors: invitations.inviteErrors,
    });
  } catch (error) {
    console.error('Error importing staff:', error);
    return res.status(500).json({ success: false, message: 'Unable to import staff.' });
  }
}

async function createStaff(req, res) {
  try {
    const { staff, error } = validateStaffInput(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    const { rows } = await staffService.createStaff(staff);
    return res.status(201).json({
      success: true,
      message: 'Staff member created successfully!',
      staff: staffService.toPublicStaff(rows[0]),
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: 'A staff member with that email already exists.',
      });
    }
    console.error('Error creating staff member:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
}

async function updateStaff(req, res) {
  try {
    const staffId = req.params.id;
    if (!isValidStaffId(staffId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid staff ID.',
      });
    }
    const { staff, error } = validateStaffInput(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    const { rows } = await staffService.updateStaff(staffId, staff);
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found.',
      });
    }
    return res.json({
      success: true,
      message: 'Staff member updated successfully!',
      staff: staffService.toPublicStaff(rows[0]),
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: 'A staff member with that email already exists.',
      });
    }
    console.error('Error updating staff member:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
}

async function deleteStaff(req, res) {
  try {
    const staffId = req.params.id;
    if (!isValidStaffId(staffId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid staff ID.',
      });
    }
    const { rows } = await staffService.deleteStaff(staffId);
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found.',
      });
    }
    return res.json({
      success: true,
      message: 'Staff member deleted successfully!',
    });
  } catch (error) {
    console.error('Error deleting staff member:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
}

module.exports = {
  listStaff,
  exportStaff,
  previewImport,
  importStaff,
  createStaff,
  updateStaff,
  deleteStaff,
};

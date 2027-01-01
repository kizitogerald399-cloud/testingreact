const { pool } = require('../../config/db');
const { staffColumnByKey, staffSqlColumns } = require('./staff.columns');

function toPublicStaff(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phoneNumber: row.phone_number,
    role: row.role,
    address: row.address,
    gender: row.gender,
    dateOfBirth: row.date_of_birth,
  };
}

function buildStaffWhere(searchValue = '', roleValue = '') {
  const filters = [];
  const values = [];
  const search = searchValue.trim();
  const role = roleValue.trim();
  if (search) {
    values.push(`%${search}%`);
    const parameter = `$${values.length}`;
    filters.push(`(
      full_name ILIKE ${parameter}
      OR email ILIKE ${parameter}
      OR phone_number ILIKE ${parameter}
      OR role ILIKE ${parameter}
    )`);
  }
  if (role) {
    values.push(`%${role}%`);
    filters.push(`role ILIKE $${values.length}`);
  }
  return {
    whereClause: filters.length ? `WHERE ${filters.join(' AND ')}` : '',
    values,
  };
}

async function listStaff(searchValue = '', roleValue = '') {
  const { whereClause, values } = buildStaffWhere(searchValue, roleValue);
  return pool.query(
    `SELECT ${staffSqlColumns}
     FROM staff
     ${whereClause}
     ORDER BY full_name ASC`,
    values
  );
}

async function exportStaff(searchValue, roleValue, requestedColumns) {
  const columns = requestedColumns.filter((key) => (
    staffColumnByKey.get(key)?.exportable
  ));
  if (columns.length === 0) {
    throw new Error('At least one exportable staff column is required.');
  }
  const { whereClause, values } = buildStaffWhere(searchValue, roleValue);
  return pool.query(
    `SELECT ${columns.join(', ')}
     FROM staff
     ${whereClause}
     ORDER BY full_name ASC`,
    values
  );
}

function createStaff(staff) {
  return pool.query(
    `INSERT INTO staff (full_name, email, phone_number, role, address, gender, date_of_birth)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, full_name, email, phone_number, role, address, gender, date_of_birth, created_at`,
    [
      staff.fullName,
      staff.email,
      staff.phoneNumber,
      staff.role,
      staff.address,
      staff.gender,
      staff.dateOfBirth,
    ]
  );
}

function updateStaff(staffId, staff) {
  return pool.query(
    `UPDATE staff
     SET full_name = $1, email = $2, phone_number = $3, role = $4, address = $5, gender = $6, date_of_birth = $7
     WHERE id = $8
     RETURNING id, full_name, email, phone_number, role, address, gender, date_of_birth, created_at`,
    [
      staff.fullName,
      staff.email,
      staff.phoneNumber,
      staff.role,
      staff.address,
      staff.gender,
      staff.dateOfBirth,
      staffId,
    ]
  );
}

function deleteStaff(staffId) {
  return pool.query(
    'DELETE FROM staff WHERE id = $1 RETURNING id',
    [staffId]
  );
}

async function importStaff(staffRows, duplicateMode) {
  const client = await pool.connect();
  const insertedStaff = [];
  const errors = [];
  let inserted = 0;
  let skipped = 0;
  const emails = [...new Set(staffRows.map(({ staff }) => staff.email))];

  try {
    await client.query('BEGIN');
    const existing = await client.query(
      'SELECT lower(email) AS email FROM staff WHERE lower(email) = ANY($1::text[])',
      [emails]
    );
    const seenEmails = new Set(existing.rows.map((row) => row.email));

    for (const { staff, row } of staffRows) {
      if (seenEmails.has(staff.email)) {
        skipped += 1;
        if (duplicateMode === 'error') {
          errors.push({ row, email: staff.email, reason: 'Email already exists.' });
        }
        continue;
      }

      await client.query('SAVEPOINT staff_import_row');
      try {
        await client.query(
          `INSERT INTO staff
             (full_name, email, phone_number, role, address, gender, date_of_birth)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING email, full_name`,
          [
            staff.fullName,
            staff.email,
            staff.phoneNumber,
            staff.role,
            staff.address,
            staff.gender,
            staff.dateOfBirth,
          ]
        );
        await client.query('RELEASE SAVEPOINT staff_import_row');
        seenEmails.add(staff.email);
        inserted += 1;
        insertedStaff.push({ row, email: staff.email, fullName: staff.fullName });
      } catch (error) {
        if (error.code !== '23505') throw error;
        await client.query('ROLLBACK TO SAVEPOINT staff_import_row');
        await client.query('RELEASE SAVEPOINT staff_import_row');
        skipped += 1;
        if (duplicateMode === 'error') {
          errors.push({ row, email: staff.email, reason: 'Email already exists.' });
        }
      }
    }

    await client.query('COMMIT');
    return { inserted, skipped, errors, insertedStaff };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  toPublicStaff,
  listStaff,
  exportStaff,
  createStaff,
  updateStaff,
  deleteStaff,
  importStaff,
};

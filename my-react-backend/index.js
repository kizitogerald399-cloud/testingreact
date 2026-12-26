require('dotenv').config();
const crypto = require('node:crypto');
const argon2 = require('argon2');
const cors = require('cors');
const express = require('express');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { createClient } = require('@supabase/supabase-js');
const { Resend } = require('resend');
const { pool } = require('./db');

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  throw new Error('JWT_SECRET environment variable is not set.');
}
const jwtTokenVersion = process.env.JWT_TOKEN_VERSION || '2';




const app = express();
const port = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseAdmin = supabaseUrl && supabaseSecretKey
  ? createClient(supabaseUrl, supabaseSecretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  : null;
const avatarExtensions = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    if (typeof file.mimetype !== 'string' || !file.mimetype.startsWith('image/')) {
      const error = new Error('Upload an image file.');
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});



if (isProduction) {
  app.set('trust proxy', 1);
}

app.use(express.json());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
}));


// Shared session helpers.
function toPublicUser(user) {
  return {
    id: user.id,
    firstName: user.first_name,
    lastName: user.last_name,
    email: user.email,
    avatar_url: user.avatar_url ?? null,
  };
}

function toProfileUser(user) {
  return {
    id: user.id,
    email: user.email,
    first_name: user.first_name,
    last_name: user.last_name,
    avatar_url: user.avatar_url ?? null,
  };
}

function getAvatarObjectPath(avatarUrl) {
  if (typeof avatarUrl !== 'string' || !avatarUrl || !supabaseUrl) return null;

  try {
    const url = new URL(avatarUrl);
    if (url.origin !== new URL(supabaseUrl).origin) return null;

    const bucketPath = '/storage/v1/object/public/avatars/';
    const bucketPathIndex = url.pathname.indexOf(bucketPath);
    if (bucketPathIndex === -1) return null;

    const objectPath = decodeURIComponent(url.pathname.slice(bucketPathIndex + bucketPath.length));
    if (!objectPath || objectPath.split('/').some((part) => !part || part === '.' || part === '..')) {
      return null;
    }
    return objectPath;
  } catch {
    return null;
  }
}

async function removeAvatarObject(filePath, context) {
  if (!filePath || !supabaseAdmin) return;

  try {
    const { error } = await supabaseAdmin.storage.from('avatars').remove([filePath]);
    if (error) console.error(`Unable to remove ${context} avatar:`, error);
  } catch (error) {
    console.error(`Unable to remove ${context} avatar:`, error);
  }
}

function handleAvatarUpload(req, res, next) {
  uploadAvatar.single('avatar')(req, res, (error) => {
    if (!error) return next();
    return res.status(error.status || 400).json({
      success: false,
      message: error.code === 'LIMIT_FILE_SIZE'
        ? 'Avatar must be 4 MB or smaller.'
        : error.message || 'Unable to process avatar upload.',
    });
  });
}

const stockItemColumns = [
  'id',
  'name',
  'serial_number',
  'quantity',
  'category',
  'unit_price',
  'supplier',
  'location',
  'notes',
  'created_at',
].join(', ');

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



// Registration is separate from the authenticated session lifecycle.
app.post('/api/register', async (req, res) => {
  try {
    const { firstname: first_name, lastname: last_name, email, password } = req.body;
    const firstName = typeof first_name === 'string' ? first_name.trim() : '';
    const lastName = typeof last_name === 'string' ? last_name.trim() : '';
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (
      !firstName ||
      !lastName ||
      !normalizedEmail ||
      typeof password !== 'string' ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'First name, last name, email, and password are required.',
      });
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
   const { rows } = await pool.query(
      'INSERT INTO users (first_name, last_name, email, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, first_name, last_name, email',
      [firstName, lastName, normalizedEmail, passwordHash]
    );

   const createUser = rows[0];

    return res.status(201).json({
      success: true,
      message: 'Registration successful!',
      user: toPublicUser(createUser),
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: 'User already registered',
      });
    }

    console.error('Error during registration:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// Authentication and session lifecycle.
async function requireAuth(req, res, next) {
const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  const token = authHeader.slice(7).trim();

  try {
   const payload = jwt.verify(token, jwtSecret);
   if (payload.tokenVersion !== jwtTokenVersion) {
     return res.status(401).json({ message: 'Not authenticated' });
   }
   const { rows } = await pool.query(
      'SELECT id, first_name, last_name, email, avatar_url FROM users WHERE id = $1',
      [payload.userId]
    );
   const user = rows[0]
    ;

    if (!user) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    req.authenticatedUser = user;
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    return next(error);
  }
}

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
   
     const { rows } = await pool.query(
      'SELECT id, first_name, last_name, email, password_hash, avatar_url FROM users WHERE email = $1',
      [normalizedEmail]
    );
    const foundUser = rows[0];

    if (
      !foundUser ||
      typeof password !== 'string' ||
      !(await argon2.verify(foundUser.password_hash, password))
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const token = jwt.sign(
      { userId: foundUser.id, tokenVersion: jwtTokenVersion },
      jwtSecret,
      { expiresIn: '1h' }
    );

    return res.json({
      success: true,
      message: 'Login successful!',
      token,
      user: toPublicUser(foundUser),
    });
  } catch (error) {
    console.error('Error during login:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

const passwordResetResponse = {
  message: 'If an account with that email exists, a reset link has been sent.',
};

app.post('/api/auth/forgot-password', async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    const email = typeof req.body?.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(200).json(passwordResetResponse);
    }

    client = await pool.connect();
    await client.query('BEGIN');
    transactionStarted = true;
    const { rows } = await client.query(
      'SELECT id, email FROM public.users WHERE email = $1 FOR UPDATE',
      [email]
    );
    const user = rows[0];
    if (!user) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(200).json(passwordResetResponse);
    }

    const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, '');
    const emailFrom = process.env.EMAIL_FROM;
    if (!frontendUrl || !emailFrom || !process.env.RESEND_API_KEY) {
      throw new Error('Password reset email configuration is incomplete.');
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await client.query(
      'UPDATE public.password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL',
      [user.id]
    );
    await client.query(
      `INSERT INTO public.password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
      [user.id, tokenHash]
    );
    await client.query('COMMIT');
    transactionStarted = false;

    const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`;
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: emailFrom,
      to: user.email,
      subject: 'Reset your password',
      html: `<p>We received a request to reset your password.</p>
        <p><a href="${resetUrl}">Reset your password</a></p>
        <p>This link expires in 30 minutes. If you did not request this, you can ignore this email.</p>`,
    });
    if (error) throw error;

    return res.status(200).json(passwordResetResponse);
  } catch {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch {
        console.error('Unable to roll back forgot-password transaction.');
      }
    }
    console.error('Unable to process password reset request:', {
      name: error instanceof Error ? error.name : 'UnknownError',
      code: error?.code,
    });
    return res.status(200).json(passwordResetResponse);
  } finally {
    client?.release();
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { token, password } = req.body ?? {};
  if (
    typeof token !== 'string' ||
    !token.trim() ||
    typeof password !== 'string' ||
    password.length < 8
  ) {
    return res.status(400).json({ message: 'Token and a password of at least 8 characters are required.' });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  let client;
  let transactionStarted = false;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    transactionStarted = true;

    const { rows } = await client.query(
      `SELECT id, user_id
       FROM public.password_reset_tokens
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
       FOR UPDATE`,
      [tokenHash]
    );
    const resetToken = rows[0];
    if (!resetToken) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({ message: 'Invalid or expired reset link.' });
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const userUpdate = await client.query(
      'UPDATE public.users SET password_hash = $1 WHERE id = $2',
      [passwordHash, resetToken.user_id]
    );
    if (userUpdate.rowCount !== 1) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({ message: 'Invalid or expired reset link.' });
    }

    await client.query(
      'UPDATE public.password_reset_tokens SET used_at = NOW() WHERE id = $1',
      [resetToken.id]
    );
    await client.query('COMMIT');
    transactionStarted = false;

    return res.status(200).json({ message: 'Password updated. You can now sign in.' });
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Unable to roll back password reset transaction:', rollbackError);
      }
    }
    console.error('Unable to reset password:', error);
    return res.status(500).json({ message: 'Unable to reset password. Please try again.' });
  } finally {
    client?.release();
  }
});

// session endpoints for authenticated users.
app.get('/api/session', requireAuth, (req, res) => {
  res.json({ user: toPublicUser(req.authenticatedUser) });
});

app.put('/api/profile', requireAuth, async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({
      success: false,
      message: 'Provide profile details to update.',
    });
  }

  const readName = (field) => {
    if (!Object.hasOwn(body, field) || body[field] === null) return null;
    if (typeof body[field] !== 'string' || !body[field].trim()) return undefined;
    return body[field].trim();
  };
  const firstName = readName('first_name');
  const lastName = readName('last_name');

  if (firstName === undefined || lastName === undefined) {
    return res.status(400).json({
      success: false,
      message: 'First and last names must be non-empty strings.',
    });
  }
  if (firstName === null && lastName === null) {
    return res.status(400).json({
      success: false,
      message: 'Provide a first name or last name to update.',
    });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE users
       SET first_name = COALESCE($1, first_name),
           last_name = COALESCE($2, last_name)
       WHERE id = $3
       RETURNING id, email, first_name, last_name, avatar_url`,
      [firstName, lastName, req.authenticatedUser.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    return res.json({ user: toProfileUser(rows[0]) });
  } catch (error) {
    console.error('Error updating profile:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to update profile.',
    });
  }
});

app.post('/api/profile/avatar', requireAuth, handleAvatarUpload, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Choose an avatar image to upload.' });
  }
  if (!supabaseAdmin) {
    return res.status(500).json({
      success: false,
      message: 'Avatar storage is not configured.',
    });
  }

  const extension = avatarExtensions[req.file.mimetype];
  if (!extension) {
    return res.status(400).json({
      success: false,
      message: 'Upload a JPEG, PNG, WebP, or GIF image.',
    });
  }

  let uploadedFilePath;
  let avatarUpdated = false;
  try {
    const { rows: currentUsers } = await pool.query(
      'SELECT id, avatar_url FROM users WHERE id = $1',
      [req.authenticatedUser.id]
    );
    if (currentUsers.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const oldFilePath = getAvatarObjectPath(currentUsers[0].avatar_url);
    const safeUserId = String(req.authenticatedUser.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    uploadedFilePath = `user-${safeUserId}-${Date.now()}-${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from('avatars')
      .upload(uploadedFilePath, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: false,
      });
    if (uploadError) throw uploadError;

    const { data: publicUrlData } = supabaseAdmin.storage
      .from('avatars')
      .getPublicUrl(uploadedFilePath);
    const avatarUrl = publicUrlData.publicUrl;

    const { rows } = await pool.query(
      `UPDATE users
       SET avatar_url = $1
       WHERE id = $2
       RETURNING id, email, first_name, last_name, avatar_url`,
      [avatarUrl, req.authenticatedUser.id]
    );
    if (rows.length === 0) {
      await removeAvatarObject(uploadedFilePath, 'new');
      uploadedFilePath = null;
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    avatarUpdated = true;
    uploadedFilePath = null;

    if (oldFilePath) await removeAvatarObject(oldFilePath, 'previous');

    const user = toProfileUser(rows[0]);
    return res.json({ user, avatar_url: user.avatar_url });
  } catch (error) {
    if (uploadedFilePath && !avatarUpdated) {
      await removeAvatarObject(uploadedFilePath, 'unreferenced');
    }
    console.error('Error updating avatar:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to upload avatar.',
    });
  }
});

app.delete('/api/profile/avatar', requireAuth, async (req, res) => {
  const oldFilePath = getAvatarObjectPath(req.authenticatedUser.avatar_url);
  if (oldFilePath && !supabaseAdmin) {
    return res.status(500).json({
      success: false,
      message: 'Avatar storage is not configured.',
    });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE users
       SET avatar_url = NULL
       WHERE id = $1
       RETURNING id, email, first_name, last_name, avatar_url`,
      [req.authenticatedUser.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (oldFilePath) await removeAvatarObject(oldFilePath, 'removed');

    return res.json({ user: toProfileUser(rows[0]) });
  } catch (error) {
    console.error('Error removing avatar:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to remove avatar.',
    });
  }
});

app.get('/api/stock', requireAuth, async (req, res) => {
  const searchValue = req.query.search ?? '';
  const categoryValue = req.query.category ?? '';
  if (typeof searchValue !== 'string' || typeof categoryValue !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Search and category filters must be strings.',
    });
  }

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

  try {
    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT ${stockItemColumns}
       FROM public.stock_items
       ${whereClause}
       ORDER BY created_at DESC`,
      values
    );
    return res.json({ items: rows });
  } catch (error) {
    console.error('Error loading stock items:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load stock items.',
    });
  }
});

app.post('/api/stock', requireAuth, async (req, res) => {
  const { item, error } = validateStockItemInput(req.body);
  if (error) return res.status(400).json({ success: false, message: error });

  try {
    const { rows } = await pool.query(
      `INSERT INTO public.stock_items
         (name, serial_number, quantity, category, unit_price, supplier, location, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING ${stockItemColumns}`,
      [
        item.name,
        item.serial_number,
        item.quantity,
        item.category,
        item.unit_price,
        item.supplier,
        item.location,
        item.notes,
        req.authenticatedUser.id,
      ]
    );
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
});

app.put('/api/stock/:id', requireAuth, async (req, res) => {
  const itemId = req.params.id;
  if (!isValidStockItemId(itemId)) {
    return res.status(400).json({ success: false, message: 'Invalid stock item ID.' });
  }

  const { item, error } = validateStockItemInput(req.body);
  if (error) return res.status(400).json({ success: false, message: error });

  try {
    const { rows } = await pool.query(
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
       RETURNING ${stockItemColumns}`,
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
});

app.post('/api/logout', (req, res, next) => {
  return res.json({
    success: true,
    message: 'Logout successful!',
  });
} );

app.get('/api/users', requireAuth, async (req, res, next) => {
  try{
    const { rows: users } = await pool.query(
      'SELECT id, first_name, last_name, email, created_at FROM users ORDER BY id DESC'
    );
    return res.json({
      success: true,
      users: users.map(toPublicUser),
    });
  } catch (error) {
    console.error('Error loading users:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    })
  }
});
// Additional endpoints for staff management.
function toPublicStaff(row){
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
app.get('/api/staff', requireAuth, async (req, res, next) => {
  try {
    const {rows: staff} = await pool.query(
      `SELECT id, full_name, email, phone_number, role, address, gender, date_of_birth, created_at FROM staff ORDER BY full_name ASC`
    );
    return res.json({
      success: true,
      staff: staff.map(toPublicStaff),});
  } 
  catch (error) {
    console.error('Error loading staff:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
  }});
      

app.post('/api/staff', requireAuth, async (req, res, next) => {
  try {
    const { fullName, email, phoneNumber, role, address, gender, dateOfBirth } = req.body;
    const normalizedStaff = {
      fullName: typeof fullName === 'string' ? fullName.trim() : '',
      email: typeof email === 'string' ? email.trim().toLowerCase() : '',
      phoneNumber: typeof phoneNumber === 'string' ? phoneNumber.trim() : '',
      role: typeof role === 'string' ? role.trim() : '',
      address: typeof address === 'string' ? address.trim() : '',
      gender: typeof gender === 'string' ? gender.trim() : '',
      dateOfBirth: typeof dateOfBirth === 'string' ? dateOfBirth.trim() : '',
    };
    if (
      !normalizedStaff.fullName ||
      !normalizedStaff.email ||
      !normalizedStaff.phoneNumber ||
      !normalizedStaff.role ||
      !normalizedStaff.dateOfBirth
    ){
      return res.status(400).json({
        success: false,
        message: 'Enter valid values for all required staff fields.',
      });
    }
    const { rows } = await pool.query(
      `INSERT INTO staff (full_name, email, phone_number, role, address, gender, date_of_birth)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, full_name, email, phone_number, role, address, gender, date_of_birth, created_at`,
      [
        normalizedStaff.fullName,
        normalizedStaff.email,
        normalizedStaff.phoneNumber,
        normalizedStaff.role,
        normalizedStaff.address,
        normalizedStaff.gender,
        normalizedStaff.dateOfBirth,
      ]
    );
    return res.status(201).json({
      success: true,
      message: 'Staff member created successfully!',
      staff: toPublicStaff(rows[0]),
    });
  } 
  catch (error) {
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
});

app.put('/api/staff/:id', requireAuth, async (req, res ) => {
  try {
    const staffId = req.params.id;
    if (!Number.isInteger(Number(staffId)) || staffId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid staff ID.',
      });
    } 

    const { fullName, email, phoneNumber, role, address, gender, dateOfBirth } = req.body;
    const normalizedStaff = {
      fullName: typeof fullName === 'string' ? fullName.trim() : '',
      email: typeof email === 'string' ? email.trim().toLowerCase() : '',
      phoneNumber: typeof phoneNumber === 'string' ? phoneNumber.trim() : '',
      role: typeof role === 'string' ? role.trim() : '',
      address: typeof address === 'string' ? address.trim() : '',
      gender: typeof gender === 'string' ? gender.trim() : '',
      dateOfBirth: typeof dateOfBirth === 'string' ? dateOfBirth.trim() : '',
    };
    if (
      !normalizedStaff.fullName ||
      !normalizedStaff.email ||
      !normalizedStaff.phoneNumber ||
      !normalizedStaff.role ||
      !normalizedStaff.dateOfBirth
    ){
      return res.status(400).json({
        success: false,
        message: 'Enter valid values for all required staff fields.',
      });
    }
    const { rows } = await pool.query(
      `UPDATE staff
       SET full_name = $1, email = $2, phone_number = $3, role = $4, address = $5, gender = $6, date_of_birth = $7
       WHERE id = $8
       RETURNING id, full_name, email, phone_number, role, address, gender, date_of_birth, created_at`,
      [
        normalizedStaff.fullName,
        normalizedStaff.email,
        normalizedStaff.phoneNumber,
        normalizedStaff.role,
        normalizedStaff.address,
        normalizedStaff.gender,
        normalizedStaff.dateOfBirth,
        staffId,
      ]
    );
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found.',
      });
    }
  
    return res.json({
      success: true,
      message: 'Staff member updated successfully!',
      staff: toPublicStaff(rows[0]),
    });
  }
  catch (error) {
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
});
  app.delete('/api/staff/:id', requireAuth, async (req, res) => {
    try {
      const staffId = req.params.id;
      if (!Number.isInteger(Number(staffId)) || staffId <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid staff ID.',
        });
      }
      const { rows } = await pool.query(
        'DELETE FROM staff WHERE id = $1 RETURNING id',
        [staffId]
      );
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
  });

   app.use((error, req, res, next) => {
    console.error('Unhandled server error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  });
if (require.main === module) {
  app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
  });
}

module.exports = app;


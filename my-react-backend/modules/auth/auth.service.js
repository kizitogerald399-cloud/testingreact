const crypto = require('node:crypto');
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');
const { pool } = require('../../config/db');
const { supabaseAdmin } = require('../../config/supabase');
const { getResendClient } = require('../../config/mailer');
const { jwtSecret, jwtTokenVersion, frontendUrl } = require('../../config/env');
const { getAvatarObjectPath, removeAvatarObject } = require('../staff/avatar.storage');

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

async function register(firstName, lastName, normalizedEmail, password) {
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  return pool.query(
    'INSERT INTO users (first_name, last_name, email, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, first_name, last_name, email',
    [firstName, lastName, normalizedEmail, passwordHash]
  );
}

async function login(normalizedEmail, password) {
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
    return { foundUser: null };
  }
  const token = jwt.sign(
    { userId: foundUser.id, tokenVersion: jwtTokenVersion },
    jwtSecret,
    { expiresIn: '1h' }
  );
  return { foundUser, token };
}

async function forgotPassword(email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;

  let client;
  let transactionStarted = false;
  try {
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
      return;
    }

    const frontendResetUrl = frontendUrl?.replace(/\/+$/, '');
    const emailFrom = process.env.EMAIL_FROM;
    if (!frontendResetUrl || !emailFrom || !process.env.RESEND_API_KEY) {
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
       VALUES ($1, $2, NOW() + INTERVAL '5 minutes')`,
      [user.id, tokenHash]
    );
    await client.query('COMMIT');
    transactionStarted = false;

    const resetUrl = `${frontendResetUrl}/reset-password?token=${rawToken}`;
    const resend = getResendClient();
    const { error } = await resend.emails.send({
      from: emailFrom,
      to: user.email,
      subject: 'Reset your password',
      html: `<p>We received a request to reset your password.</p>
        <p><a href="${resetUrl}">Reset your password</a></p>
        <p>This link expires in 5 minutes. If you did not request this, you can ignore this email.</p>`,
    });
    if (error) throw error;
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
  } finally {
    client?.release();
  }
}

async function resetPassword(token, password) {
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
      return { status: 400, message: 'Invalid or expired reset link.' };
    }
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const userUpdate = await client.query(
      'UPDATE public.users SET password_hash = $1 WHERE id = $2',
      [passwordHash, resetToken.user_id]
    );
    if (userUpdate.rowCount !== 1) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return { status: 400, message: 'Invalid or expired reset link.' };
    }
    await client.query(
      'UPDATE public.password_reset_tokens SET used_at = NOW() WHERE id = $1',
      [resetToken.id]
    );
    await client.query('COMMIT');
    transactionStarted = false;
    return { status: 200, message: 'Password updated. You can now sign in.' };
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Unable to roll back password reset transaction:', rollbackError);
      }
    }
    console.error('Unable to reset password:', error);
    return { status: 500, message: 'Unable to reset password. Please try again.' };
  } finally {
    client?.release();
  }
}

function updateProfile(userId, firstName, lastName) {
  return pool.query(
    `UPDATE users
     SET first_name = COALESCE($1, first_name),
         last_name = COALESCE($2, last_name)
     WHERE id = $3
     RETURNING id, email, first_name, last_name, avatar_url`,
    [firstName, lastName, userId]
  );
}

async function uploadAvatar(userId, file) {
  const avatarExtensions = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };
  const extension = avatarExtensions[file.mimetype];
  if (!extension) return { status: 400, message: 'Upload a JPEG, PNG, WebP, or GIF image.' };
  let uploadedFilePath;
  let avatarUpdated = false;
  try {
    const { rows: currentUsers } = await pool.query(
      'SELECT id, avatar_url FROM users WHERE id = $1',
      [userId]
    );
    if (currentUsers.length === 0) return { status: 404, message: 'User not found.' };
    const oldFilePath = getAvatarObjectPath(currentUsers[0].avatar_url);
    const safeUserId = String(userId).replace(/[^a-zA-Z0-9_-]/g, '_');
    uploadedFilePath = `user-${safeUserId}-${Date.now()}-${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabaseAdmin.storage
      .from('avatars')
      .upload(uploadedFilePath, file.buffer, {
        contentType: file.mimetype,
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
      [avatarUrl, userId]
    );
    if (rows.length === 0) {
      await removeAvatarObject(uploadedFilePath, 'new');
      uploadedFilePath = null;
      return { status: 404, message: 'User not found.' };
    }
    avatarUpdated = true;
    uploadedFilePath = null;
    if (oldFilePath) await removeAvatarObject(oldFilePath, 'previous');
    const user = toProfileUser(rows[0]);
    return { status: 200, body: { user, avatar_url: user.avatar_url } };
  } catch (error) {
    if (uploadedFilePath && !avatarUpdated) await removeAvatarObject(uploadedFilePath, 'unreferenced');
    console.error('Error updating avatar:', error);
    return { status: 500, message: 'Unable to upload avatar.' };
  }
}

async function removeProfileAvatar(user) {
  const oldFilePath = getAvatarObjectPath(user.avatar_url);
  if (oldFilePath && !supabaseAdmin) return { status: 500, message: 'Avatar storage is not configured.' };
  try {
    const { rows } = await pool.query(
      `UPDATE users
       SET avatar_url = NULL
       WHERE id = $1
       RETURNING id, email, first_name, last_name, avatar_url`,
      [user.id]
    );
    if (rows.length === 0) return { status: 404, message: 'User not found.' };
    if (oldFilePath) await removeAvatarObject(oldFilePath, 'removed');
    return { status: 200, body: { user: toProfileUser(rows[0]) } };
  } catch (error) {
    console.error('Error removing avatar:', error);
    return { status: 500, message: 'Unable to remove avatar.' };
  }
}

module.exports = {
  toPublicUser,
  toProfileUser,
  register,
  login,
  forgotPassword,
  resetPassword,
  updateProfile,
  uploadAvatar,
  removeProfileAvatar,
};

const authService = require('./auth.service');
const { supabaseAdmin } = require('../../config/supabase');

async function register(req, res) {
  try {
    const { firstname: first_name, lastname: last_name, email, password } = req.body;
    const firstName = typeof first_name === 'string' ? first_name.trim() : '';
    const lastName = typeof last_name === 'string' ? last_name.trim() : '';
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!firstName || !lastName || !normalizedEmail || typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'First name, last name, email, and password are required.',
      });
    }
    const { rows } = await authService.register(firstName, lastName, normalizedEmail, password);
    return res.status(201).json({
      success: true,
      message: 'Registration successful!',
      user: authService.toPublicUser(rows[0]),
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ success: false, message: 'User already registered' });
    }
    console.error('Error during registration:', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const result = await authService.login(normalizedEmail, password);
    if (!result.foundUser) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    return res.json({
      success: true,
      message: 'Login successful!',
      token: result.token,
      user: authService.toPublicUser(result.foundUser),
    });
  } catch (error) {
    console.error('Error during login:', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function forgotPassword(req, res) {
  const passwordResetResponse = {
    message: 'If an account with that email exists, a reset link has been sent.',
  };
  const email = typeof req.body?.email === 'string'
    ? req.body.email.trim().toLowerCase()
    : '';
  await authService.forgotPassword(email);
  return res.status(200).json(passwordResetResponse);
}

async function resetPassword(req, res) {
  const { token, password } = req.body ?? {};
  if (
    typeof token !== 'string' ||
    !token.trim() ||
    typeof password !== 'string' ||
    password.length < 8
  ) {
    return res.status(400).json({ message: 'Token and a password of at least 8 characters are required.' });
  }
  const result = await authService.resetPassword(token, password);
  return res.status(result.status).json({ message: result.message });
}

function getSession(req, res) {
  res.json({ user: authService.toPublicUser(req.authenticatedUser) });
}

async function updateProfile(req, res) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ success: false, message: 'Provide profile details to update.' });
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
    const { rows } = await authService.updateProfile(req.authenticatedUser.id, firstName, lastName);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.json({ user: authService.toProfileUser(rows[0]) });
  } catch (error) {
    console.error('Error updating profile:', error);
    return res.status(500).json({ success: false, message: 'Unable to update profile.' });
  }
}

async function uploadAvatar(req, res) {
  if (!req.file) return res.status(400).json({ success: false, message: 'Choose an avatar image to upload.' });
  if (!supabaseAdmin) {
    return res.status(500).json({ success: false, message: 'Avatar storage is not configured.' });
  }
  const result = await authService.uploadAvatar(req.authenticatedUser.id, req.file);
  if (result.body) return res.status(result.status).json(result.body);
  return res.status(result.status).json({ success: false, message: result.message });
}

async function removeAvatar(req, res) {
  const result = await authService.removeProfileAvatar(req.authenticatedUser);
  if (result.body) return res.status(result.status).json(result.body);
  return res.status(result.status).json({ success: false, message: result.message });
}

function logout(req, res) {
  return res.json({ success: true, message: 'Logout successful!' });
}

module.exports = {
  register,
  login,
  forgotPassword,
  resetPassword,
  getSession,
  updateProfile,
  uploadAvatar,
  removeAvatar,
  logout,
};

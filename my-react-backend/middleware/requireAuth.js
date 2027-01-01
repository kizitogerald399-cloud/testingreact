const jwt = require('jsonwebtoken');
const { jwtSecret, jwtTokenVersion } = require('../config/env');
const { pool } = require('../config/db');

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
    const user = rows[0];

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

module.exports = requireAuth;

const { pool } = require('../../config/db');

function listUsers() {
  return pool.query(
    'SELECT id, first_name, last_name, email, created_at FROM users ORDER BY id DESC'
  );
}

module.exports = { listUsers };

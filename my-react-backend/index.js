require('dotenv').config();
const crypto = require('node:crypto');
const argon2 = require('argon2');
const cors = require('cors');
const express = require('express');
const jwt = require('jsonwebtoken');
const { pool } = require('./db');

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  throw new Error('JWT_SECRET environment variable is not set.');
}




const app = express();
const port = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';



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
  };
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
   const { rows } = await pool.query(
      'SELECT id, first_name, last_name, email FROM users WHERE id = $1',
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
      'SELECT id, first_name, last_name, email, password_hash FROM users WHERE email = $1',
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

    const token = jwt.sign({ userId: foundUser.id }, jwtSecret, { expiresIn: '24h' });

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
// session endpoints for authenticated users.
app.get('/api/session', requireAuth, (req, res) => {
  res.json({ user: toPublicUser(req.authenticatedUser) });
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
  app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
  });


const crypto = require('node:crypto');
const argon2 = require('argon2');
const express = require('express');
const session = require('express-session');
const sqlite3 = require('sqlite3').verbose();
const path = require('node:path');
const dbpath = path.join(__dirname, 'bluepearl.db');
const db = new sqlite3.Database(dbpath);

function dbRun(sql, parameters = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, parameters, function handleResult(error) {
      if (error) {
        reject(error);
        return;
      }

      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function dbGet(sql, parameters = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, parameters, (error, row) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(row);
    });
  });
}

function dbAll(sql, parameters = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, parameters, (error, rows) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(rows);
    });
  });
}

const databaseReady = Promise.all([
  dbRun(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      firstName TEXT NOT NULL,
      lastName TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    )
  `),
  dbRun(`
    CREATE TABLE IF NOT EXISTS staff (
      id TEXT PRIMARY KEY,
      fullName TEXT NOT NULL CHECK (length(fullName) <= 30),
      email TEXT NOT NULL,
      phoneNumber TEXT NOT NULL,
      role TEXT NOT NULL,
      address TEXT NOT NULL DEFAULT '',
      gender TEXT NOT NULL DEFAULT '',
      dateOfBirth TEXT NOT NULL
    )
  `),
]);

const app = express();
const port = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// Configure the session cookie and Express session middleware.
const sessionCookieName = 'bluepearl.sid';
const sessionSecret = process.env.SESSION_SECRET;
const sessionCookieOptions = {
  httpOnly:  true,
  secure: isProduction,
  sameSite: 'lax',
  maxAge: 24 * 60 * 60 * 1000,
  path: '/',
};
const sessionCookieClearOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/',
};

if (isProduction && !sessionSecret) {
  throw new Error('SESSION_SECRET must be set in production.');
}

if (isProduction) {
  app.set('trust proxy', 1);
}

app.use(express.json());
app.use(session({
  name: sessionCookieName,
  secret: sessionSecret || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: sessionCookieOptions,
}));

// Shared session helpers.
function toPublicUser(user) {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
  };
}

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

// Registration is separate from the authenticated session lifecycle.
app.post('/api/register', async (req, res) => {
  try {
    const { firstname, lastname, email, password } = req.body;
    const firstName = typeof firstname === 'string' ? firstname.trim() : '';
    const lastName = typeof lastname === 'string' ? lastname.trim() : '';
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
    const user = {
      id: crypto.randomUUID(),
      firstName,
      lastName,
      email: normalizedEmail,
    };

    await dbRun(
      `INSERT INTO users (id, firstName, lastName, email, password)
       VALUES (?, ?, ?, ?, ?)`,
      [user.id, user.firstName, user.lastName, user.email, passwordHash]
    );

    return res.status(201).json({
      success: true,
      message: 'Registration successful!',
      user: toPublicUser(user),
    });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT') {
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
  if (!req.session.userId) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  try {
    const user = await dbGet(
      'SELECT id, firstName, lastName, email FROM users WHERE id = ?',
      [req.session.userId]
    );

    if (!user) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    req.authenticatedUser = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const foundUser = await dbGet(
      'SELECT id, firstName, lastName, email, password FROM users WHERE email = ?',
      [normalizedEmail]
    );

    if (
      !foundUser ||
      typeof password !== 'string' ||
      !(await argon2.verify(foundUser.password, password))
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    await regenerateSession(req);
    req.session.userId = foundUser.id;
    await saveSession(req);

    return res.json({
      success: true,
      message: 'Login successful!',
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

app.get('/api/session', requireAuth, (req, res) => {
  res.json({ user: toPublicUser(req.authenticatedUser) });
});

app.post('/api/logout', (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      return next(error);
    }

    res.clearCookie(sessionCookieName, sessionCookieClearOptions);
    return res.sendStatus(204);
  });
});

app.get('/', async (req, res, next) => {
  const remoteAddress = req.socket.remoteAddress;
  const isLoopback =
    remoteAddress === '127.0.0.1' ||
    remoteAddress === '::1' ||
    remoteAddress?.startsWith('::ffff:127.');

  if (!isLoopback) {
    return res.sendStatus(404);
  }

  try {
    const users = await dbAll(
      'SELECT id, firstName, lastName, email FROM users ORDER BY rowid DESC'
    );
    return res.json(users.map(toPublicUser));
  } catch (error) {
    return next(error);
  }
});

app.get('/api/users', requireAuth, (req, res) => {
  dbAll('SELECT id, firstName, lastName, email FROM users')
    .then((users) => res.json(users.map(toPublicUser)))
    .catch((error) => {
      console.error('Error loading users:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    });
});

app.get('/api/staff', requireAuth, async (req, res, next) => {
  try {
    const staff = await dbAll(
      'SELECT id, fullName, email, phoneNumber, role, address, gender, dateOfBirth FROM staff ORDER BY rowid'
    );
    return res.json(staff);
  } catch (error) {
    return next(error);
  }
});

function normalizeStaffInput(input) {
  const {
    fullName,
    email,
    phoneNumber,
    role,
    address,
    gender,
    dateOfBirth,
  } = input || {};

  return {
    fullName: typeof fullName === 'string' ? fullName.trim() : '',
    email: typeof email === 'string' ? email.trim().toLowerCase() : '',
    phoneNumber: typeof phoneNumber === 'string' ? phoneNumber.trim() : '',
    role: typeof role === 'string' ? role.trim() : '',
    address: typeof address === 'string' ? address.trim() : '',
    gender: typeof gender === 'string' ? gender.trim() : '',
    dateOfBirth: typeof dateOfBirth === 'string' ? dateOfBirth.trim() : '',
  };
}

function isValidStaffInput(staff) {
  return Boolean(
    staff.fullName &&
    staff.fullName.length <= 30 &&
    staff.email &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(staff.email) &&
    staff.phoneNumber &&
    staff.role &&
    staff.dateOfBirth
  );
}

function invalidStaffResponse(res) {
  return res.status(400).json({
    success: false,
    message: 'Enter valid values for all required staff fields. Full name must be 30 characters or fewer.',
  });
}

app.post('/api/staff', requireAuth, async (req, res, next) => {
  const normalizedStaff = normalizeStaffInput(req.body);

  if (!isValidStaffInput(normalizedStaff)) {
    return invalidStaffResponse(res);
  }

  const staffMember = {
    id: crypto.randomUUID(),
    ...normalizedStaff,
  };

  try {
    await dbRun(
      `INSERT INTO staff
        (id, fullName, email, phoneNumber, role, address, gender, dateOfBirth)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        staffMember.id,
        staffMember.fullName,
        staffMember.email,
        staffMember.phoneNumber,
        staffMember.role,
        staffMember.address,
        staffMember.gender,
        staffMember.dateOfBirth,
      ]
    );
    return res.status(201).json(staffMember);
  } catch (error) {
    return next(error);
  }
});

app.put('/api/staff/:id', requireAuth, async (req, res, next) => {
  const normalizedStaff = normalizeStaffInput(req.body);

  if (!isValidStaffInput(normalizedStaff)) {
    return invalidStaffResponse(res);
  }

  try {
    const result = await dbRun(
      `UPDATE staff
       SET fullName = ?, email = ?, phoneNumber = ?, role = ?, address = ?, gender = ?, dateOfBirth = ?
       WHERE id = ?`,
      [
        normalizedStaff.fullName,
        normalizedStaff.email,
        normalizedStaff.phoneNumber,
        normalizedStaff.role,
        normalizedStaff.address,
        normalizedStaff.gender,
        normalizedStaff.dateOfBirth,
        req.params.id,
      ]
    );

    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found.',
      });
    }

    return res.json({
      id: req.params.id,
      ...normalizedStaff,
    });
  } catch (error) {
    return next(error);
  }
});

app.use((error, req, res, next) => {
  console.error('Unhandled server error:', error);
  if (res.headersSent) {
    return next(error);
  }

  return res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
});

databaseReady
  .then(() => {
    console.log('Connected to the bluepearl database.');
    app.listen(port, () => {
      console.log(`Server is running on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error('Error initializing the bluepearl database:', error);
    process.exitCode = 1;
  });
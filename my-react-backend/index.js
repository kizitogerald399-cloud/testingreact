const crypto = require('node:crypto');
const argon2 = require('argon2');
const express = require('express');
const session = require('express-session');

const app = express();
const port = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';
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

const users = [];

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

function requireAuth(req, res, next) {
  const user = users.find((candidate) => candidate.id === req.session.userId);

  if (!user) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  req.authenticatedUser = user;
  return next();
}

app.post('/api/users', async (req, res) => {
  try {
    const { firstname, lastname, email, password } = req.body;
    const userExists = users.find((user) => user.email === email);

    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'User already registered',
      });
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const newUser = {
      id: crypto.randomUUID(),
      firstName: firstname,
      lastName: lastname,
      email,
      password: passwordHash,
    };
    users.push(newUser);

    return res.status(201).json({
      success: true,
      message: 'Registration successful!',
      user: toPublicUser(newUser),
    });
  } catch (error) {
    console.error('Error during registration:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const foundUser = users.find((user) => user.email === email);

    if (!foundUser || !(await argon2.verify(foundUser.password, password))) {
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

app.get('/', (req, res) => {
  res.json({ message: 'Hello from the backend!' });
});

app.get('/api/users', requireAuth, (req, res) => {
  res.json(users.map(toPublicUser));
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

if (env.isProduction) {
  app.set('trust proxy', 1);
}

app.use(express.json());
app.use(cors({
  origin: env.frontendUrl || 'http://localhost:5173',
}));

app.use('/api', routes);
app.use(errorHandler);

module.exports = app;

const env = require('./config/env');
const app = require('./app');

const server = app.listen(env.port, () => {
  console.log(`Server is running on http://localhost:${env.port}`);
});

function shutdown(signal) {
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
node
// The ONLY server file that reads process.env (seed.js may read the connection string).
const required = ['MONGODB_URI'];

const missing = required.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  console.error(`PORT must be a valid port number, got "${process.env.PORT}"`);
  process.exit(1);
}

const config = Object.freeze({
  mongodbUri: process.env.MONGODB_URI,
  port,
  nodeEnv: process.env.NODE_ENV ?? 'development',
});

export default config;

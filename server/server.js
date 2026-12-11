import mongoose from 'mongoose';
import config from './config.js';
import app from './app.js';

const RETRY_DELAY_MS = 2000;
const MAX_ATTEMPTS = 30;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Retry so the API survives MongoDB starting later than it does.
async function connectWithRetry() {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 5000 });
      console.log('Connected to MongoDB');
      return;
    } catch (err) {
      console.error(`MongoDB connection attempt ${attempt}/${MAX_ATTEMPTS} failed: ${err.message}`);
      if (attempt === MAX_ATTEMPTS) throw err;
      await sleep(RETRY_DELAY_MS);
    }
  }
}

try {
  await connectWithRetry();
  await mongoose.syncIndexes(); // make sure the unique index on Course.code exists
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`API listening on 0.0.0.0:${config.port} (${config.nodeEnv})`);
  });
} catch (err) {
  console.error('Could not start the server:', err);
  process.exit(1);
}

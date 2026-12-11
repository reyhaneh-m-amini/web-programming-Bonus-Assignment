// Idempotent seed: safe to run repeatedly (upserts by course code / task title+course).
// May read the connection string directly (the one exception to config.js).
import mongoose from 'mongoose';
import Course from './models/Course.js';
import Task from './models/Task.js';

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('Missing required environment variable: MONGODB_URI');
  process.exit(1);
}

const day = 24 * 60 * 60 * 1000;
const inDays = (n) => new Date(Date.now() + n * day);

const courses = [
  { code: 'WEB101', name: 'Web Programming' },
  { code: 'DBM201', name: 'Database Management Systems' },
  { code: 'OS301', name: 'Operating Systems' },
];

const tasks = [
  { code: 'WEB101', title: 'Finish the bonus assignment', status: 'doing', dueDate: inDays(6) },
  { code: 'WEB101', title: 'Review Express routers', status: 'done' },
  { code: 'WEB101', title: 'Practice Docker Compose', status: 'todo', dueDate: inDays(3) },
  { code: 'DBM201', title: 'Normalisation exercises', status: 'todo', dueDate: inDays(10) },
  { code: 'DBM201', title: 'ER diagram for the project', status: 'doing' },
  { code: 'OS301', title: 'Read the scheduling chapter', status: 'todo' },
  { code: 'OS301', title: 'Lab: write a tiny shell', status: 'done' },
];

try {
  await mongoose.connect(uri);
  await Course.init();

  const byCode = {};
  for (const { code, name } of courses) {
    byCode[code] = await Course.findOneAndUpdate(
      { code },
      { $setOnInsert: { code, name } },
      { upsert: true, returnDocument: 'after', runValidators: true },
    );
  }

  for (const { code, title, status, dueDate } of tasks) {
    const course = byCode[code]._id;
    await Task.updateOne(
      { course, title },
      { $setOnInsert: { course, title, status, dueDate } },
      { upsert: true, runValidators: true },
    );
  }

  console.log(
    `Seed complete: ${await Course.countDocuments()} courses, ${await Task.countDocuments()} tasks`,
  );
} catch (err) {
  console.error('Seed failed:', err);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

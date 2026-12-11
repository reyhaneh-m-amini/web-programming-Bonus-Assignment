import { Router } from 'express';
import Course from '../models/Course.js';
import Task from '../models/Task.js';
import HttpError from '../middleware/HttpError.js';

const router = Router();

// Only these fields may be set by a client; id/createdAt/updatedAt are ignored.
function pickFields(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object');
  }
  const data = {};
  for (const key of ['name', 'code']) {
    if (key in body) data[key] = body[key];
  }
  return data;
}

router.get('/', async (_req, res) => {
  const courses = await Course.find().sort({ name: 1 });
  res.json(courses);
});

router.get('/:id', async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw new HttpError(404, 'Course not found');
  res.json(course);
});

router.post('/', async (req, res) => {
  const course = await Course.create(pickFields(req.body));
  res.status(201).json(course);
});

router.patch('/:id', async (req, res) => {
  const course = await Course.findByIdAndUpdate(req.params.id, pickFields(req.body), {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!course) throw new HttpError(404, 'Course not found');
  res.json(course);
});

router.delete('/:id', async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw new HttpError(404, 'Course not found');

  const taskCount = await Task.countDocuments({ course: course._id });
  if (taskCount > 0) {
    throw new HttpError(409, `Course still has ${taskCount} task(s); delete them first`);
  }
  await course.deleteOne();
  res.status(204).end();
});

export default router;

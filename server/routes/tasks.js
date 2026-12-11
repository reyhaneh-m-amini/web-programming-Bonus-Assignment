import { Router } from 'express';
import mongoose from 'mongoose';
import Task, { STATUSES } from '../models/Task.js';
import Course from '../models/Course.js';
import HttpError from '../middleware/HttpError.js';

const router = Router();

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

function parsePositiveInt(value, name, fallback) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value) || Number(value) < 1) {
    throw new HttpError(400, `${name} must be a positive integer`);
  }
  return Number(value);
}

function pickFields(body, allowed) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object');
  }
  const data = {};
  for (const key of allowed) {
    if (key in body) data[key] = body[key];
  }
  return data;
}

const populateCourse = { path: 'course', select: 'name code' };

router.get('/', async (req, res) => {
  const { status, course } = req.query;
  const filter = {};

  if (status !== undefined) {
    if (!STATUSES.includes(status)) {
      throw new HttpError(400, `status must be one of: ${STATUSES.join(', ')}`);
    }
    filter.status = status;
  }
  if (course !== undefined) {
    if (typeof course !== 'string' || !mongoose.isValidObjectId(course)) {
      throw new HttpError(400, 'Invalid id');
    }
    filter.course = course;
  }

  const page = parsePositiveInt(req.query.page, 'page', 1);
  const limit = parsePositiveInt(req.query.limit, 'limit', DEFAULT_LIMIT);
  if (limit > MAX_LIMIT) {
    throw new HttpError(400, `limit must be at most ${MAX_LIMIT}`);
  }

  const [items, total] = await Promise.all([
    Task.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(populateCourse),
    Task.countDocuments(filter),
  ]);

  res.json({ items, page, limit, total });
});

router.get('/:id', async (req, res) => {
  const task = await Task.findById(req.params.id).populate(populateCourse);
  if (!task) throw new HttpError(404, 'Task not found');
  res.json(task);
});

router.post('/', async (req, res) => {
  const data = pickFields(req.body, ['title', 'course', 'status', 'dueDate']);

  // A missing course is a validation error; an unknown one is a 404.
  if (data.course !== undefined && data.course !== null) {
    if (typeof data.course !== 'string' || !mongoose.isValidObjectId(data.course)) {
      throw new HttpError(400, 'Invalid id');
    }
    if (!(await Course.exists({ _id: data.course }))) {
      throw new HttpError(404, 'Course not found: cannot create a task for an unknown course');
    }
  }

  const task = await Task.create(data);
  await task.populate(populateCourse);
  res.status(201).json(task);
});

router.patch('/:id', async (req, res) => {
  const data = pickFields(req.body, ['title', 'status', 'dueDate']);
  const task = await Task.findByIdAndUpdate(req.params.id, data, {
    returnDocument: 'after',
    runValidators: true,
  }).populate(populateCourse);
  if (!task) throw new HttpError(404, 'Task not found');
  res.json(task);
});

router.delete('/:id', async (req, res) => {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) throw new HttpError(404, 'Task not found');
  res.status(204).end();
});

export default router;

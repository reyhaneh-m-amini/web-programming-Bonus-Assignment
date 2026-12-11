import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

export const STATUSES = ['todo', 'doing', 'done'];

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minlength: [1, 'title must be at least 1 character'],
      maxlength: [120, 'title must be at most 120 characters'],
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'course is required'],
      index: true,
    },
    status: {
      type: String,
      enum: { values: STATUSES, message: 'status must be one of: todo, doing, done' },
      default: 'todo',
    },
    dueDate: { type: Date },
  },
  { timestamps: true, toJSON: toJSONOptions },
);

export default mongoose.model('Task', taskSchema);

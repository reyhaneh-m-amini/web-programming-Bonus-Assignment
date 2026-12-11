import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [2, 'name must be at least 2 characters'],
      maxlength: [80, 'name must be at most 80 characters'],
    },
    code: {
      type: String,
      required: [true, 'code is required'],
      trim: true,
      uppercase: true,
      unique: true,
    },
  },
  { timestamps: true, toJSON: toJSONOptions },
);

export default mongoose.model('Course', courseSchema);

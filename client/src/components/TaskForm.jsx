import { useState } from 'react';
import { createTask } from '../api/tasks.js';
import ErrorMessage from './ErrorMessage.jsx';

// `courses` is a list to choose from; pass `fixedCourseId` to hide the picker.
export default function TaskForm({ courses = [], fixedCourseId, onCreated }) {
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const task = { title, course: fixedCourseId ?? courseId };
      if (dueDate) task.dueDate = dueDate;
      await createTask(task);
      setTitle('');
      setDueDate('');
      onCreated();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="inline" onSubmit={handleSubmit}>
      <input
        placeholder="New task title"
        aria-label="Task title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      {fixedCourseId === undefined && (
        <select
          aria-label="Course"
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
        >
          <option value="">Choose course…</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} – {c.name}
            </option>
          ))}
        </select>
      )}
      <input
        type="date"
        aria-label="Due date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
      />
      <button type="submit" disabled={saving}>
        {saving ? 'Adding…' : 'Add task'}
      </button>
      <ErrorMessage error={error} />
    </form>
  );
}

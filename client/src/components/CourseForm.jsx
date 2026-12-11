import { useState } from 'react';
import { createCourse } from '../api/courses.js';
import ErrorMessage from './ErrorMessage.jsx';

export default function CourseForm({ onCreated }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createCourse({ name, code });
      setName('');
      setCode('');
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
        placeholder="Course name"
        aria-label="Course name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        placeholder="Code (WEB101)"
        aria-label="Course code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <button type="submit" disabled={saving}>
        {saving ? 'Adding…' : 'Add course'}
      </button>
      <ErrorMessage error={error} />
    </form>
  );
}

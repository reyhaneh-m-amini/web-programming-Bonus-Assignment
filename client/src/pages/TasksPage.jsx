import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteCourse, listCourses } from '../api/courses.js';
import { deleteTask, listTasks, updateTask } from '../api/tasks.js';
import CourseForm from '../components/CourseForm.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import Pagination from '../components/Pagination.jsx';
import TaskForm from '../components/TaskForm.jsx';
import TaskTable from '../components/TaskTable.jsx';

const LIMIT = 10;

export default function TasksPage() {
  const [filters, setFilters] = useState({ status: '', course: '', page: 1 });
  const [result, setResult] = useState({ items: [], page: 1, limit: LIMIT, total: 0 });
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    listCourses(controller.signal)
      .then(setCourses)
      .catch((err) => err.name !== 'AbortError' && setError(err));
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listTasks({ ...filters, limit: LIMIT }, controller.signal)
      .then((data) => {
        // deleting the last task of a page: step back
        if (data.items.length === 0 && data.page > 1) {
          setFilters((f) => ({ ...f, page: f.page - 1 }));
          return;
        }
        setResult(data);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err);
        setLoading(false);
      });
    return () => controller.abort();
  }, [filters, reloadKey]);

  function changeFilter(name, value) {
    setFilters((f) => ({ ...f, [name]: value, page: 1 }));
  }

  async function handleStatusChange(task, status) {
    setActionError(null);
    try {
      const updated = await updateTask(task.id, { status });
      setResult((r) => ({
        ...r,
        items: r.items.map((t) => (t.id === updated.id ? updated : t)),
      }));
    } catch (err) {
      setActionError(err);
    }
  }

  async function handleDeleteTask(task) {
    setActionError(null);
    try {
      await deleteTask(task.id);
      reload();
    } catch (err) {
      setActionError(err);
    }
  }

  async function handleDeleteCourse(course) {
    setActionError(null);
    try {
      await deleteCourse(course.id);
      if (filters.course === course.id) changeFilter('course', '');
      reload();
    } catch (err) {
      setActionError(err); // e.g. 409: course still has tasks
    }
  }

  return (
    <main>
      <h1>Tasks</h1>
      <TaskForm courses={courses} onCreated={reload} />

      <div className="inline" style={{ display: 'flex', gap: '.5rem' }}>
        <label>
          Status{' '}
          <select value={filters.status} onChange={(e) => changeFilter('status', e.target.value)}>
            <option value="">All</option>
            <option value="todo">todo</option>
            <option value="doing">doing</option>
            <option value="done">done</option>
          </select>
        </label>
        <label>
          Course{' '}
          <select value={filters.course} onChange={(e) => changeFilter('course', e.target.value)}>
            <option value="">All</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ErrorMessage error={actionError} />
      <ErrorMessage error={error} />
      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <TaskTable
            tasks={result.items}
            onStatusChange={handleStatusChange}
            onDelete={handleDeleteTask}
          />
          <Pagination
            page={result.page}
            limit={result.limit}
            total={result.total}
            onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
          />
        </>
      )}

      <h2>Courses</h2>
      <CourseForm onCreated={reload} />
      {courses.length === 0 ? (
        <p className="muted">No courses yet.</p>
      ) : (
        <ul>
          {courses.map((c) => (
            <li key={c.id}>
              <Link to={`/courses/${c.id}`}>
                {c.code} – {c.name}
              </Link>{' '}
              <button type="button" onClick={() => handleDeleteCourse(c)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

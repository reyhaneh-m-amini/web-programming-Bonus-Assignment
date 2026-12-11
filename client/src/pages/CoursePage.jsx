import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteCourse, getCourse } from '../api/courses.js';
import { deleteTask, listTasks, updateTask } from '../api/tasks.js';
import ErrorMessage from '../components/ErrorMessage.jsx';
import Pagination from '../components/Pagination.jsx';
import TaskForm from '../components/TaskForm.jsx';
import TaskTable from '../components/TaskTable.jsx';

const LIMIT = 10;

export default function CoursePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [result, setResult] = useState({ items: [], page: 1, limit: LIMIT, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      getCourse(id, controller.signal),
      listTasks({ course: id, page, limit: LIMIT }, controller.signal),
    ])
      .then(([courseData, tasks]) => {
        if (tasks.items.length === 0 && tasks.page > 1) {
          setPage((p) => p - 1);
          return;
        }
        setCourse(courseData);
        setResult(tasks);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err);
        setLoading(false);
      });
    return () => controller.abort();
  }, [id, page, reloadKey]);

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

  async function handleDeleteCourse() {
    setActionError(null);
    try {
      await deleteCourse(id);
      navigate('/');
    } catch (err) {
      setActionError(err);
    }
  }

  if (loading) return <p className="muted">Loading…</p>;
  if (error) {
    return (
      <main>
        <ErrorMessage error={error} />
        <Link to="/">Back to tasks</Link>
      </main>
    );
  }

  return (
    <main>
      <p>
        <Link to="/">← All tasks</Link>
      </p>
      <h1>
        {course.code} – {course.name}
      </h1>
      <button type="button" onClick={handleDeleteCourse}>
        Delete course
      </button>
      <ErrorMessage error={actionError} />

      <h2>Tasks</h2>
      <TaskForm fixedCourseId={id} onCreated={reload} />
      <TaskTable
        tasks={result.items}
        showCourse={false}
        onStatusChange={handleStatusChange}
        onDelete={handleDeleteTask}
      />
      <Pagination
        page={result.page}
        limit={result.limit}
        total={result.total}
        onPageChange={setPage}
      />
    </main>
  );
}

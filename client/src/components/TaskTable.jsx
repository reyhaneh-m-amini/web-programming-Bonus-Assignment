import { Link } from 'react-router-dom';

const STATUSES = ['todo', 'doing', 'done'];

export default function TaskTable({ tasks, showCourse = true, onStatusChange, onDelete }) {
  if (tasks.length === 0) return <p className="muted">No tasks found.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>Title</th>
          {showCourse && <th>Course</th>}
          <th>Status</th>
          <th>Due</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {tasks.map((task) => (
          <tr key={task.id}>
            <td>{task.title}</td>
            {showCourse && (
              <td>
                <Link to={`/courses/${task.course.id}`}>{task.course.code}</Link>
              </td>
            )}
            <td>
              <select
                value={task.status}
                aria-label={`Status of ${task.title}`}
                onChange={(e) => onStatusChange(task, e.target.value)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </td>
            <td>{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '—'}</td>
            <td>
              <button type="button" onClick={() => onDelete(task)}>
                Delete
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

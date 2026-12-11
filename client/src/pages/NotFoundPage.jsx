import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <p>
      Page not found. <Link to="/">Back to tasks</Link>
    </p>
  );
}

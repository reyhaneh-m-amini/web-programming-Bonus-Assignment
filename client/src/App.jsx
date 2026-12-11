import { Link, Route, Routes } from 'react-router-dom';
import TasksPage from './pages/TasksPage.jsx';
import CoursePage from './pages/CoursePage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <>
      <nav>
        <Link to="/">Study Tracker</Link>
      </nav>
      <Routes>
        <Route path="/" element={<TasksPage />} />
        <Route path="/courses/:id" element={<CoursePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}

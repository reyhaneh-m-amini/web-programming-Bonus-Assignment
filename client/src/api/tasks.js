import { request } from './request.js';

export function listTasks({ status, course, page = 1, limit = 10 } = {}, signal) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (course) params.set('course', course);
  params.set('page', String(page));
  params.set('limit', String(limit));
  return request(`/api/tasks?${params}`, { signal });
}

export const createTask = (task) => request('/api/tasks', { method: 'POST', body: task });
export const updateTask = (id, changes) =>
  request(`/api/tasks/${id}`, { method: 'PATCH', body: changes });
export const deleteTask = (id) => request(`/api/tasks/${id}`, { method: 'DELETE' });

import { request } from './request.js';

export const listCourses = (signal) => request('/api/courses', { signal });
export const getCourse = (id, signal) => request(`/api/courses/${id}`, { signal });
export const createCourse = (course) => request('/api/courses', { method: 'POST', body: course });
export const deleteCourse = (id) => request(`/api/courses/${id}`, { method: 'DELETE' });

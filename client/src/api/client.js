import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const TOKEN_STORAGE_KEY = 'opspulse_token';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRoute = error?.config?.url?.includes('/auth/login');
    if (error?.response?.status === 401 && !isAuthRoute) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(new Event('opspulse:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
  listUsers: () => api.get('/auth/users').then((r) => r.data.data),
};

export const dashboardApi = {
  getSummary: () => api.get('/dashboard/summary').then((r) => r.data.data),
};

export const servicesApi = {
  list: () => api.get('/services').then((r) => r.data.data),
  create: (payload) => api.post('/services', payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/services/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/services/${id}`).then((r) => r.data),
};

export const incidentsApi = {
  list: (params) => api.get('/incidents', { params }).then((r) => r.data.data),
  get: (id) => api.get(`/incidents/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/incidents', payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/incidents/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/incidents/${id}`).then((r) => r.data),
  addUpdate: (id, payload) =>
    api.post(`/incidents/${id}/updates`, payload).then((r) => r.data.data),
};

export default api;

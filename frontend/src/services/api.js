import axios from 'axios';
import useAuthStore from '../store/authStore';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor: attach token
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor: handle auth errors
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(error.response?.data || error);
  }
);

// ─── Auth API ─────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getProfile: () => api.get('/auth/me'),
  updateProfile: (data) => api.patch('/auth/me', data),
  changePassword: (data) => api.patch('/auth/me/password', data),
};

// ─── Meetings API ─────────────────────────────────────────────────────────────
export const meetingsAPI = {
  upload: (formData, onProgress) =>
    api.post('/meetings/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 300000, // 5 min for upload
      onUploadProgress: (e) => {
        if (onProgress) onProgress(Math.round((e.loaded * 100) / e.total));
      },
    }),
  list: (params) => api.get('/meetings', { params }),
  get: (id) => api.get(`/meetings/${id}`),
  getStatus: (id) => api.get(`/meetings/${id}/status`),
  update: (id, data) => api.patch(`/meetings/${id}`, data),
  updateActionItem: (meetingId, actionItemId, data) =>
    api.patch(`/meetings/${meetingId}/action-items/${actionItemId}`, data),
  delete: (id) => api.delete(`/meetings/${id}`),
  reprocess: (id) => api.post(`/meetings/${id}/reprocess`),
};

// ─── Chat API ─────────────────────────────────────────────────────────────────
export const chatAPI = {
  sendMessage: (data) => api.post('/chat/message', data),
  getHistory: (params) => api.get('/chat/history', { params }),
  getSessions: () => api.get('/chat/sessions'),
};

// ─── Search API ───────────────────────────────────────────────────────────────
export const searchAPI = {
  semantic: (q, limit = 10) => api.get('/search/semantic', { params: { q, limit } }),
  text: (params) => api.get('/search/text', { params }),
};

// ─── Dashboard API ────────────────────────────────────────────────────────────
export const dashboardAPI = {
  get: () => api.get('/dashboard'),
};

export default api;

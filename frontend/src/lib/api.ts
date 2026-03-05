import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Request interceptor for auth
api.interceptors.request.use(
  (config) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) {
          throw new Error('No refresh token');
        }

        const response = await axios.post(`${API_URL}/auth/refresh`, {
          refresh_token: refreshToken,
        });

        const { access_token, refresh_token } = response.data;
        localStorage.setItem('access_token', access_token);
        localStorage.setItem('refresh_token', refresh_token);

        originalRequest.headers.Authorization = `Bearer ${access_token}`;
        return api(originalRequest);
      } catch (refreshError) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  register: (data: { email: string; password: string; display_name?: string }) =>
    api.post('/auth/register', data),

  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),

  logout: () => api.post('/auth/logout'),

  me: () => api.get('/auth/me'),

  refresh: (refresh_token: string) =>
    api.post('/auth/refresh', { refresh_token }),
};

// Projects API
export const projectsApi = {
  list: (params?: { page?: number; limit?: number; status?: string }) =>
    api.get('/projects', { params }),

  create: (data: { title?: string; source_type: 'upload' | 'url'; source_url?: string }) =>
    api.post('/projects', data),

  get: (id: string) => api.get(`/projects/${id}`),

  update: (id: string, data: { title?: string }) =>
    api.patch(`/projects/${id}`, data),

  delete: (id: string) => api.delete(`/projects/${id}`),

  getUploadUrl: (data: { filename: string; content_type: string; file_size: number }) =>
    api.post('/projects/upload', data),

  uploadComplete: (id: string) =>
    api.post(`/projects/${id}/upload-complete`),

  autoClip: (id: string, options?: { maxClips?: number; minScore?: number }) =>
    api.post(`/projects/${id}/auto-clip`, options || {}),
};

// Clips API
export const clipsApi = {
  list: (projectId: string) =>
    api.get(`/projects/${projectId}/clips`),

  create: (projectId: string, data: {
    title?: string;
    start_time: number;
    end_time: number;
    aspect_ratio?: string;
    crop_x?: number;
    crop_y?: number;
    zoom?: number;
  }) => api.post(`/projects/${projectId}/clips`, data),

  get: (id: string) => api.get(`/clips/${id}`),

  update: (id: string, data: Partial<{
    title: string;
    start_time: number;
    end_time: number;
    aspect_ratio: string;
    crop_x: number;
    crop_y: number;
    zoom: number;
  }>) => api.patch(`/clips/${id}`, data),

  delete: (id: string) => api.delete(`/clips/${id}`),
};

// Captions API
export const captionsApi = {
  generate: (clipId: string, language?: string) =>
    api.post(`/clips/${clipId}/captions/generate`, { language }),

  get: (clipId: string) =>
    api.get(`/clips/${clipId}/captions`),

  update: (clipId: string, captions: Array<{
    start_time: number;
    end_time: number;
    text: string;
    words?: Array<{ word: string; start: number; end: number }>;
  }>) => api.put(`/clips/${clipId}/captions`, { captions }),
};

// Exports API
export const exportsApi = {
  list: () => api.get('/exports'),

  create: (clipId: string, data: {
    resolution?: string;
    captions_burned?: boolean;
    caption_style_id?: string;
    watermark_enabled?: boolean;
  }) => api.post(`/clips/${clipId}/export`, data),

  get: (id: string) => api.get(`/exports/${id}`),

  download: (id: string) => api.get(`/exports/${id}/download`),

  delete: (id: string) => api.delete(`/exports/${id}`),
};

// Jobs API
export const jobsApi = {
  get: (id: string) => api.get(`/jobs/${id}`),
  list: () => api.get('/jobs'),
};

// URL Validation API
export const validateUrl = (url: string) =>
  api.post('/validate-url', { url });

// Usage API
export const usageApi = {
  get: () => api.get('/usage'),
};

import axios from 'axios';

export const TOKEN_KEY = 'splitsmart_react_token';
export const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '/api', timeout: 20000 });
api.interceptors.request.use(config => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use(response => response, error => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (error.response?.status === 401 && !['/auth/login', '/auth/register'].includes(error.config?.url) &&
      token && error.config?.headers?.Authorization === `Bearer ${token}`) {
    window.dispatchEvent(new Event('splitsmart:session-expired'));
  }
  return Promise.reject(error);
});
export function errorMessage(error) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  return 'Unable to reach SplitSmart. Check your connection and try again.';
}
export function safeNext(value) {
  return typeof value === 'string' && /^\/(?!\/)/.test(value) && !/[\\\r\n]/.test(value) &&
    !/^\/(login|signup)(?:[/?#]|$)/.test(value) ? value : '/dashboard';
}

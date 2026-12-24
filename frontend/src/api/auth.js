import apiClient from './client';

export async function signupRequest(payload) {
  const { data } = await apiClient.post('/auth/signup', payload);
  return data;
}

export async function loginRequest(credentials) {
  const { data } = await apiClient.post('/auth/login', credentials);
  return data;
}

export async function refreshTokenRequest() {
  const { data } = await apiClient.post('/auth/refresh');
  return data;
}

export async function logoutRequest() {
  const { data } = await apiClient.post('/auth/logout');
  return data;
}

export async function fetchCurrentUserRequest() {
  const { data } = await apiClient.get('/auth/moi');
  return data;
}

export async function updateProfileRequest(payload) {
  const { data } = await apiClient.patch('/auth/moi', payload);
  return data;
}

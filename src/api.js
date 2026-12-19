async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.error || 'เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองอีกครั้ง');
    error.status = response.status;
    throw error;
  }
  return data;
}

export function getCats() {
  return request('/api/cats');
}

export function getPublicConfig() {
  return request('/api/public-config');
}

export function sendContactMessage(message) {
  return request('/api/contact-messages', { method: 'POST', body: JSON.stringify(message) });
}

export function getCurrentUser() {
  return request('/api/auth/me');
}

export function authenticate(action, credentials) {
  return request(`/api/auth/${action}`, {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export function requestPasswordReset(email) {
  return request('/api/auth/password-reset', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function completePasswordReset(token, password) {
  return request('/api/auth/password-reset/complete', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}

export function logout() {
  return request('/api/auth/logout', { method: 'POST' });
}

export function updateProfile(profile) {
  return request('/api/auth/me', { method: 'PATCH', body: JSON.stringify(profile) });
}

export function uploadProfileAvatar(image) {
  return request('/api/auth/avatar', { method: 'POST', body: JSON.stringify({ image }) });
}

export function removeProfileAvatar() {
  return request('/api/auth/avatar', { method: 'DELETE' });
}

export function getFavorites() {
  return request('/api/favorites');
}

export function saveFavorite(catId, saved) {
  return request(`/api/favorites/${encodeURIComponent(catId)}`, { method: saved ? 'PUT' : 'DELETE' });
}

export function getMatches(answers) {
  return request('/api/match', {
    method: 'POST',
    body: JSON.stringify(answers),
  });
}

export function submitAdoption(application) {
  return request('/api/adoptions', {
    method: 'POST',
    body: JSON.stringify(application),
  });
}

export function getAdoptions() {
  return request('/api/adoptions');
}

export function getAdminUsers() {
  return request('/api/admin/users');
}

export function getAdminStats() {
  return request('/api/admin/stats');
}

export function getAdminIntakes() {
  return request('/api/admin/intakes');
}

export function createAdminIntake(intake) {
  return request('/api/admin/intakes', { method: 'POST', body: JSON.stringify(intake) });
}

export function getAdminCatUpdates() {
  return request('/api/admin/cat-updates');
}

export function updateAdminCatUpdate(id, status) {
  return request(`/api/admin/cat-updates/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function getCatUpdates(catId) {
  return request(`/api/cats/${encodeURIComponent(catId)}/updates`);
}

export function submitCatUpdate(requestId, content) {
  return request(`/api/adoptions/${encodeURIComponent(requestId)}/updates`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export function getAdoptionUpdates(requestId) {
  return request(`/api/adoptions/${encodeURIComponent(requestId)}/updates`);
}

export function getAdminSettings() {
  return request('/api/admin/settings');
}

export function saveAdminSettings(settings) {
  return request('/api/admin/settings', { method: 'PUT', body: JSON.stringify(settings) });
}

export function getContactMessages() {
  return request('/api/admin/contact-messages');
}

export function updateContactMessage(id, status) {
  return request(`/api/admin/contact-messages/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function updateCatStatus(catId, status) {
  return request(`/api/admin/cats/${encodeURIComponent(catId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function createCat(cat) {
  return request('/api/admin/cats', { method: 'POST', body: JSON.stringify(cat) });
}

export function updateCat(catId, cat) {
  return request(`/api/admin/cats/${encodeURIComponent(catId)}`, { method: 'PATCH', body: JSON.stringify(cat) });
}

export function updateAdoptionStatus(requestId, status) {
  return request(`/api/adoptions/${encodeURIComponent(requestId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

import { apiUrl } from './apiBase';

const STORAGE_KEY = 'hashan.admin.session.v1';

export function getAdminSession() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.token || !parsed.user) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setAdminSession(token, user) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
  } catch {
    // Ignore storage errors
  }
}

export function clearAdminSession() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function adminFetch(path, options = {}) {
  const session = getAdminSession();
  const headers = new Headers(options.headers || {});
  if (session?.token) {
    headers.set('Authorization', `Bearer ${session.token}`);
  }
  const res = await fetch(apiUrl(path), { ...options, headers });
  if (res.status === 401) {
    clearAdminSession();
  }
  return res;
}

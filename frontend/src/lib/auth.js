export function getToken() {
  return localStorage.getItem('md_token');
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem('md_user') || 'null');
  } catch {
    return null;
  }
}

export function setAuth(token, user) {
  localStorage.setItem('md_token', token);
  localStorage.setItem('md_user', JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem('md_token');
  localStorage.removeItem('md_user');
}

export function isLoggedIn() {
  return !!getToken();
}

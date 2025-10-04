// Hard-coded authentication credentials
export const AUTH_CONFIG = {
  email: 'admin@example.com',
  password: 'letmein123',
};

export const login = (email: string, password: string): boolean => {
  return email === AUTH_CONFIG.email && password === AUTH_CONFIG.password;
};

export const isAuthenticated = (): boolean => {
  return localStorage.getItem('isAuthenticated') === 'true';
};

export const setAuthenticated = (value: boolean, rememberMe: boolean = false): void => {
  if (rememberMe) {
    localStorage.setItem('isAuthenticated', value.toString());
    localStorage.setItem('rememberMe', 'true');
  } else {
    sessionStorage.setItem('isAuthenticated', value.toString());
    localStorage.removeItem('isAuthenticated');
    localStorage.removeItem('rememberMe');
  }
};

export const logout = (): void => {
  localStorage.removeItem('isAuthenticated');
  sessionStorage.removeItem('isAuthenticated');
  localStorage.removeItem('rememberMe');
};

export const checkRememberedAuth = (): boolean => {
  const rememberMe = localStorage.getItem('rememberMe') === 'true';
  const isAuth = localStorage.getItem('isAuthenticated') === 'true';
  return rememberMe && isAuth;
};

let _apiUrl: string | null = null;

export function getApiUrl(): string {
  if (_apiUrl !== null) return _apiUrl;

  if (typeof import.meta !== 'undefined' && (import.meta as any).env) {
    const value = (import.meta as any).env.VITE_API_URL;
    if (typeof value === 'string' && value.length > 0) {
      _apiUrl = value.replace(/\/+$/, '');
      return _apiUrl;
    }
  }

  // Fallback: same origin (for local dev with proxy server)
  _apiUrl = '';
  return _apiUrl;
}

export function apiUrl(path: string): string {
  const base = getApiUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

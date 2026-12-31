/**
 * Where the temple server is, read from config.json before the app starts. Empty means there is none:
 * everything is then kept in this browser, as on a static host.
 */
let base = '';

export async function loadConfig(): Promise<void> {
  try {
    const config = await (await fetch('config.json', { cache: 'no-cache' })).json();
    base = String(config.apiUrl ?? '').replace(/\/+$/, '');
  } catch { base = ''; }
}

export const serverMode = (): boolean => !!base;

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function api<T = any>(method: string, path: string, body?: unknown, token?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(base + path, {
      method, cache: 'no-store',
      headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch { throw new ApiError('Could not reach the temple server. Check the internet connection.', 0); }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    throw new ApiError(message || `The server refused the request (${res.status})`, res.status);
  }
  return data as T;
}

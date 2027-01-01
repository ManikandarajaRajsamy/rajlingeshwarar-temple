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
export const apiAddress = (): string => base;

export const MAX_VIDEO_MB = 100;

/** Sends a video file as it is. XMLHttpRequest, because fetch cannot say how much has gone. */
export function sendVideo(file: File, token: string | undefined, progress: (percent: number) => void, stop: AbortSignal): Promise<string> {
  return new Promise((done, fail) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${base}/videos`);
    xhr.setRequestHeader('content-type', file.type || 'video/mp4');
    if (token) xhr.setRequestHeader('authorization', `Bearer ${token}`);
    xhr.upload.onprogress = e => { if (e.lengthComputable) progress(Math.round(e.loaded / e.total * 100)); };
    xhr.onload = () => {
      let data: any = null;
      try { data = JSON.parse(xhr.responseText); } catch { /* a proxy's own error page */ }
      if (xhr.status === 201) done(data.url);
      else fail(new ApiError(data?.message || `The server refused the video (${xhr.status})`, xhr.status));
    };
    xhr.onerror = () => fail(new ApiError('The video did not reach the server. Check the internet connection.', 0));
    xhr.onabort = () => fail(new ApiError('Upload stopped', 0));
    stop.addEventListener('abort', () => xhr.abort());
    xhr.send(file);
  });
}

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

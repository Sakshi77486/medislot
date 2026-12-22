export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

export const IS_DEMO_MODE =
  (import.meta.env.VITE_USE_DEMO_DATA ?? 'false') === 'true';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'MediSlot-Web',
    ...(options.headers as Record<string, string> | undefined),
  };

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      credentials: 'include', // Cookie-based HttpOnly authentication
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to connect to the MediSlot API server. Please verify your network connection.',
      0,
      'NETWORK_ERROR'
    );
  }

  if (response.status === 401) {
    throw new ApiError('Your session has expired. Please sign in again.', 401, 'UNAUTHORIZED');
  }
  if (response.status === 403) {
    throw new ApiError('You do not have permission to perform this action.', 403, 'FORBIDDEN');
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      payload?.message || `Request failed with status ${response.status}`,
      response.status,
      payload?.code,
      payload?.errors
    );
  }

  return payload as T;
}

export function simulateLatency<T>(fn: () => T, ms = 120): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(fn());
      } catch (err) {
        reject(err);
      }
    }, ms);
  });
}

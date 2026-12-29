import type {
  Country,
  MailMessage,
  Me,
  Options,
  Session,
  TwoFactorChallenge,
  UserPage,
  UserInput,
  UserQuery,
  User,
} from './types';

// The API can be told to wait up to 30 s (x-delay, chaos mode), so allow a little more
const TIMEOUT_MS = 40_000;

/** One failing row of a CSV import (row 1 is the header) */
export interface RowError {
  row: number;
  field?: string | null;
  message: string;
}

/** An error answer from the API ({ message, code?, field?, errors? }) or a network failure (status 0). */
export class ApiError extends Error {
  status: number;
  code?: string;
  field?: string | null;
  /** Failing rows, when a CSV import is refused */
  rows: RowError[];

  constructor(status: number, message: string, code?: string, field?: string | null, rows: RowError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.field = field;
    this.rows = rows;
  }

  /** The session is gone: expired, revoked, or its user was deleted */
  get isAuthError() {
    return this.status === 401;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  apiKey?: string;
  /** Sent as x-workspace; without it the server uses the API key's own workspace */
  workspace?: string;
  query?: Record<string, string | number | undefined>;
  /** Sent as the body with Content-Type text/csv, instead of `body` as JSON */
  csv?: string;
  /** 'text' gives the answer as it came (a CSV file) instead of parsing JSON */
  responseType?: 'json' | 'text';
}

export interface ApiResponse<T> {
  status: number;
  data: T | null;
  headers: Headers;
}

function buildUrl(baseUrl: string, path: string, query?: RequestOptions['query']) {
  const params = Object.entries(query ?? {})
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return `${baseUrl}/api${path}${params.length ? `?${params.join('&')}` : ''}`;
}

export async function request<T>(baseUrl: string, path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { Accept: options.responseType === 'text' ? 'text/csv, application/json' : 'application/json' };
  if (options.csv !== undefined) headers['Content-Type'] = 'text/csv';
  else if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.apiKey) headers['x-api-key'] = options.apiKey;
  if (options.workspace) headers['x-workspace'] = options.workspace;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(buildUrl(baseUrl, path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body: options.csv ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      signal: controller.signal,
      // The app sends the key in x-api-key; don't also pick up the web app's session cookie
      credentials: 'omit',
    });
  } catch (error) {
    const timedOut = (error as Error)?.name === 'AbortError';
    throw new ApiError(
      0,
      timedOut
        ? 'The server took too long to answer. Try again.'
        : `Can't reach the server at ${baseUrl}. Check the server address and that the API is running.`,
      timedOut ? 'TIMEOUT' : 'NETWORK',
    );
  } finally {
    clearTimeout(timer);
  }

  let data: unknown = null;
  if (response.status !== 204) {
    const text = await response.text();
    if (response.ok && options.responseType === 'text') {
      data = text;
    } else if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
  }

  if (!response.ok) {
    const body = (data ?? {}) as { message?: string; code?: string; field?: string | null; errors?: RowError[] };
    throw new ApiError(
      response.status,
      body.message || `The server answered ${response.status}. Try again.`,
      body.code,
      body.field,
      Array.isArray(body.errors) ? body.errors : [],
    );
  }
  return { status: response.status, data: data as T, headers: response.headers };
}

// ---------- Auth ----------

export async function login(
  baseUrl: string,
  credentials: { username: string; password: string; rememberMe: boolean },
  workspace?: string,
): Promise<Session | TwoFactorChallenge> {
  const { data } = await request<Session | TwoFactorChallenge>(baseUrl, '/login', {
    method: 'POST',
    body: credentials,
    workspace,
  });
  return data!;
}

export async function verifyCode(baseUrl: string, challenge: string, code: string): Promise<Session> {
  const { data } = await request<Session>(baseUrl, '/login/verify', { method: 'POST', body: { challenge, code } });
  return data!;
}

export async function resendCode(baseUrl: string, challenge: string): Promise<{ message: string }> {
  const { data } = await request<{ message: string }>(baseUrl, '/login/resend', { method: 'POST', body: { challenge } });
  return data!;
}

export async function logout(baseUrl: string, apiKey: string): Promise<void> {
  await request(baseUrl, '/logout', { method: 'POST', apiKey });
}

export async function getMe(baseUrl: string, apiKey: string): Promise<Me> {
  const { data } = await request<Me>(baseUrl, '/me', { apiKey });
  return data!;
}

export async function checkHealth(baseUrl: string): Promise<void> {
  await request(baseUrl, '/health');
}

/** A workspace's fake inbox, newest first (no sign-in needed). Without a workspace, the server's "default" one. */
export async function getMail(baseUrl: string, workspace?: string): Promise<MailMessage[]> {
  const { data } = await request<MailMessage[]>(baseUrl, '/mail', { workspace });
  return data ?? [];
}

// ---------- Account: register, forgot and reset password ----------

/**
 * Creates a viewer account. Without a workspace the server makes a new one (a copy
 * of the sample users) and says which, so the account can sign in there.
 */
export async function register(
  baseUrl: string,
  account: { name: string; email: string; username: string; password: string; twoFactor: boolean },
  workspace?: string,
): Promise<{ message: string; workspace: string; user: User }> {
  const { data } = await request<{ message: string; workspace: string; user: User }>(baseUrl, '/register', {
    method: 'POST',
    body: account,
    workspace,
  });
  return data!;
}

/** Emails a reset link if an account in the workspace uses this email (the answer is the same either way) */
export async function forgotPassword(baseUrl: string, email: string, workspace?: string): Promise<{ message: string }> {
  const { data } = await request<{ message: string }>(baseUrl, '/forgot-password', { method: 'POST', body: { email }, workspace });
  return data!;
}

/** Whether a reset link still works, and for whom (the token is enough; no workspace needed) */
export async function checkResetToken(baseUrl: string, token: string): Promise<{ username: string; expiresAt: string }> {
  const { data } = await request<{ username: string; expiresAt: string }>(baseUrl, '/reset-password', { query: { token } });
  return data!;
}

export async function resetPassword(baseUrl: string, token: string, password: string): Promise<{ message: string; username: string }> {
  const { data } = await request<{ message: string; username: string }>(baseUrl, '/reset-password', {
    method: 'POST',
    body: { token, password },
  });
  return data!;
}

// ---------- Users ----------

export async function listUsers(baseUrl: string, apiKey: string, query: UserQuery): Promise<UserPage> {
  const { status, data, headers } = await request<User[]>(baseUrl, '/users', {
    apiKey,
    query: { ...query },
  });
  const page = Number(headers.get('X-Page')) || query.page || 1;
  if (status === 204 || !data) {
    // Nothing matches, or the page is past the end
    return { users: [], total: Number(headers.get('X-Total-Count')) || 0, page, totalPages: Number(headers.get('X-Total-Pages')) || 0 };
  }
  return {
    users: data,
    total: Number(headers.get('X-Total-Count')) || data.length,
    page,
    totalPages: Number(headers.get('X-Total-Pages')) || 1,
  };
}

export async function getUser(baseUrl: string, apiKey: string, id: number): Promise<User> {
  const { data } = await request<User>(baseUrl, `/users/${id}`, { apiKey });
  return data!;
}

export async function createUser(baseUrl: string, apiKey: string, user: UserInput): Promise<User> {
  const { data } = await request<User>(baseUrl, '/users', { method: 'POST', apiKey, body: user });
  return data!;
}

export async function updateUser(baseUrl: string, apiKey: string, id: number, changes: UserInput): Promise<User> {
  const { data } = await request<User>(baseUrl, `/users/${id}`, { method: 'PUT', apiKey, body: changes });
  return data!;
}

export async function deleteUser(baseUrl: string, apiKey: string, id: number): Promise<void> {
  await request(baseUrl, `/users/${id}`, { method: 'DELETE', apiKey });
}

/** Whether a username is free; exceptId skips the user being edited */
export async function usernameAvailable(baseUrl: string, apiKey: string, username: string, exceptId?: number): Promise<boolean> {
  const { data } = await request<{ available: boolean }>(baseUrl, '/users/username-available', {
    apiKey,
    query: { username, exceptId },
  });
  return data!.available;
}

/** Puts the workspace's users back to the original sample users */
export async function resetData(baseUrl: string, apiKey: string): Promise<void> {
  await request(baseUrl, '/users/reset-data', { method: 'PUT', apiKey });
}

// ---------- Bulk delete, CSV export and import ----------

/** All or nothing: if any id is protected (403) or missing (404), nobody is deleted */
export async function bulkDeleteUsers(baseUrl: string, apiKey: string, ids: number[]): Promise<{ deleted: number[]; count: number }> {
  const { data } = await request<{ deleted: number[]; count: number }>(baseUrl, '/users/bulk-delete', {
    method: 'POST',
    apiKey,
    body: { ids },
  });
  return data!;
}

/**
 * The users as a CSV file: the given ids, or everyone matching the filters, in the
 * sort order. `count` is the server's row count (X-Total-Count).
 */
export async function exportUsersCsv(
  baseUrl: string,
  apiKey: string,
  query: { ids?: number[]; q?: string; role?: string; status?: string; sort?: string },
): Promise<{ csv: string; count: number }> {
  const { ids, ...filters } = query;
  const { data, headers } = await request<string>(baseUrl, '/users/export', {
    apiKey,
    responseType: 'text',
    query: { ...filters, ids: ids?.join(',') },
  });
  return { csv: data ?? '', count: Number(headers.get('X-Total-Count')) || 0 };
}

/** Adds users from a CSV file. All or nothing: a refused file throws an ApiError whose `rows` lists every failing row. */
export async function importUsersCsv(baseUrl: string, apiKey: string, csv: string): Promise<{ imported: number; users: User[] }> {
  const { data } = await request<{ imported: number; users: User[] }>(baseUrl, '/users/import', { method: 'POST', apiKey, csv });
  return data!;
}

/** The sample import file the server hosts (outside /api) */
export async function getSampleCsv(baseUrl: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/samples/users-sample.csv`, { credentials: 'omit' });
  } catch {
    throw new ApiError(0, `Can't reach the server at ${baseUrl}. Check the server address and that the API is running.`, 'NETWORK');
  }
  if (!response.ok) throw new ApiError(response.status, `Couldn't get the sample file (the server answered ${response.status}).`);
  return response.text();
}

export async function getOptions(baseUrl: string): Promise<Options> {
  const { data } = await request<Options>(baseUrl, '/options');
  return data!;
}

/** All countries, or those matching q (name or code), best matches first */
export async function getCountries(baseUrl: string, q?: string): Promise<Country[]> {
  const { data } = await request<Country[]>(baseUrl, '/countries', { query: { q } });
  return data ?? [];
}

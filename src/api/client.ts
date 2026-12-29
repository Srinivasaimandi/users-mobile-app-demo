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

/** An error answer from the API ({ message, code?, field? }) or a network failure (status 0). */
export class ApiError extends Error {
  status: number;
  code?: string;
  field?: string | null;

  constructor(status: number, message: string, code?: string, field?: string | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.field = field;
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
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.apiKey) headers['x-api-key'] = options.apiKey;
  if (options.workspace) headers['x-workspace'] = options.workspace;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(buildUrl(baseUrl, path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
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
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
  }

  if (!response.ok) {
    const body = (data ?? {}) as { message?: string; code?: string; field?: string | null };
    throw new ApiError(
      response.status,
      body.message || `The server answered ${response.status}. Try again.`,
      body.code,
      body.field,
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

export async function getOptions(baseUrl: string): Promise<Options> {
  const { data } = await request<Options>(baseUrl, '/options');
  return data!;
}

/** All countries, or those matching q (name or code), best matches first */
export async function getCountries(baseUrl: string, q?: string): Promise<Country[]> {
  const { data } = await request<Country[]>(baseUrl, '/countries', { query: { q } });
  return data ?? [];
}

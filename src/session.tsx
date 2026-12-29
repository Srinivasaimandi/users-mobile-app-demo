import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import * as api from '@/api/client';
import { ApiError } from '@/api/client';
import type { Me, Session, TwoFactorChallenge } from '@/api/types';
import { defaultServerUrl, normalizeServerUrl } from '@/lib/config';
import { getJson, setJson } from '@/lib/storage';

const SETTINGS_KEY = 'settings';
const SESSION_KEY = 'session';

export interface Settings {
  serverUrl: string;
  /** Sign in to this workspace (x-workspace); empty for a fresh copy of the sample users */
  workspace: string;
}

export interface PendingTwoFactor extends TwoFactorChallenge {
  remember: boolean;
  /** The server the password went to; the code must go to the same one */
  serverUrl: string;
}

type Status = 'loading' | 'signedOut' | 'signedIn';

export type SignInResult = { kind: 'signedIn' } | { kind: 'twoFactor' };

interface SessionContextValue {
  status: Status;
  settings: Settings;
  session: Session | null;
  me: Me | null;
  pending: PendingTwoFactor | null;
  /** Shown on the sign-in screen: after a sign-out the person didn't ask for, an account created, a password changed */
  notice: string | null;
  /** A username for the sign-in screen to fill in, with a counter so the same name can be sent twice */
  prefill: { username: string; seq: number } | null;
  /** Goes with a notice to the sign-in screen, e.g. "Account created" with the new username */
  showSignInNotice: (message: string, username?: string) => void;
  saveSettings: (settings: Settings) => Promise<Settings>;
  /** `server` is what saveSettings returned, so a change saved just before is used */
  signIn: (username: string, password: string, remember: boolean, server: Settings) => Promise<SignInResult>;
  verify: (code: string) => Promise<void>;
  resend: () => Promise<string>;
  cancelTwoFactor: () => void;
  signOut: (notice?: string) => Promise<void>;
  /** Reads /api/me again, e.g. after editing your own user (access can change) */
  refreshMe: () => Promise<void>;
  /** Signs out with the server's message if `error` means the session is gone; returns whether it did */
  handleAuthError: (error: unknown) => boolean;
}

// Expired sessions and deleted accounts come with a code and a readable message;
// a revoked key (signed out elsewhere, server restarted) only gets "Unauthorized: Invalid API Key"
function authMessage(error: ApiError) {
  return error.code ? error.message : 'You were signed out. Sign in again.';
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<Status>('loading');
  const [settings, setSettings] = useState<Settings>({ serverUrl: defaultServerUrl(), workspace: '' });
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [pending, setPending] = useState<PendingTwoFactor | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<{ username: string; seq: number } | null>(null);
  const clearSession = useCallback((message: string | null) => {
    setSession(null);
    setMe(null);
    setPending(null);
    setNotice(message);
    setStatus('signedOut');
    setJson(SESSION_KEY, null);
  }, []);

  // Start: restore the server address, then a remembered session if it still works
  useEffect(() => {
    (async () => {
      const saved = await getJson<Settings>(SETTINGS_KEY);
      const restored: Settings = {
        serverUrl: saved?.serverUrl ? normalizeServerUrl(saved.serverUrl) : defaultServerUrl(),
        workspace: saved?.workspace ?? '',
      };
      setSettings(restored);

      const stored = await getJson<Session>(SESSION_KEY);
      if (!stored || new Date(stored.expiresAt).getTime() <= Date.now()) {
        if (stored) clearSession('Your session has expired. Sign in again.');
        else setStatus('signedOut');
        return;
      }
      try {
        const who = await api.getMe(restored.serverUrl, stored.apiKey);
        setSession(stored);
        setMe(who);
        setStatus('signedIn');
      } catch (error) {
        if (error instanceof ApiError && error.isAuthError) {
          clearSession(authMessage(error));
        } else {
          // Offline or server down: keep the session; the list shows the error and a retry
          setSession(stored);
          setStatus('signedIn');
        }
      }
    })();
  }, [clearSession]);

  const saveSettings = useCallback(async (next: Settings) => {
    const cleaned = { serverUrl: normalizeServerUrl(next.serverUrl), workspace: next.workspace.trim() };
    setSettings(cleaned);
    await setJson(SETTINGS_KEY, cleaned);
    return cleaned;
  }, []);

  const startSession = useCallback(async (serverUrl: string, next: Session, remember: boolean) => {
    const who = await api.getMe(serverUrl, next.apiKey);
    // Like the web app's cookie: kept after the app closes only with "Remember me"
    await setJson(SESSION_KEY, remember ? next : null);
    setSession(next);
    setMe(who);
    setPending(null);
    setNotice(null);
    setStatus('signedIn');
  }, []);

  const signIn = useCallback(
    async (username: string, password: string, remember: boolean, server: Settings): Promise<SignInResult> => {
      const { serverUrl, workspace } = server;
      const result = await api.login(serverUrl, { username, password, rememberMe: remember }, workspace || undefined);
      if ('twoFactorRequired' in result && result.twoFactorRequired) {
        setPending({ ...result, remember, serverUrl });
        setNotice(null);
        return { kind: 'twoFactor' };
      }
      await startSession(serverUrl, result as Session, remember);
      return { kind: 'signedIn' };
    },
    [startSession],
  );

  const verify = useCallback(
    async (code: string) => {
      if (!pending) throw new ApiError(401, 'This sign-in attempt isn\'t valid any more. Sign in again.', 'CHALLENGE_INVALID');
      const next = await api.verifyCode(pending.serverUrl, pending.challenge, code);
      await startSession(pending.serverUrl, next, pending.remember);
    },
    [pending, startSession],
  );

  const resend = useCallback(async () => {
    if (!pending) throw new ApiError(401, 'This sign-in attempt isn\'t valid any more. Sign in again.', 'CHALLENGE_INVALID');
    const { message } = await api.resendCode(pending.serverUrl, pending.challenge);
    return message;
  }, [pending]);

  const cancelTwoFactor = useCallback(() => setPending(null), []);

  const showSignInNotice = useCallback((message: string, username?: string) => {
    setNotice(message);
    if (username) setPrefill((prev) => ({ username, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const signOut = useCallback(
    async (message?: string) => {
      clearSession(message ?? null);
      if (session) {
        // Best effort: the key is forgotten here whether or not the server hears about it
        api.logout(settings.serverUrl, session.apiKey).catch(() => {});
      }
    },
    [clearSession, session, settings.serverUrl],
  );

  const handleAuthError = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.isAuthError) {
        clearSession(authMessage(error));
        return true;
      }
      return false;
    },
    [clearSession],
  );

  const refreshMe = useCallback(async () => {
    if (!session) return;
    try {
      setMe(await api.getMe(settings.serverUrl, session.apiKey));
    } catch (error) {
      handleAuthError(error);
    }
  }, [session, settings.serverUrl, handleAuthError]);

  const value = useMemo(
    () => ({
      status,
      settings,
      session,
      me,
      pending,
      notice,
      prefill,
      showSignInNotice,
      saveSettings,
      signIn,
      verify,
      resend,
      cancelTwoFactor,
      signOut,
      refreshMe,
      handleAuthError,
    }),
    [status, settings, session, me, pending, notice, prefill, showSignInNotice, saveSettings, signIn, verify, resend, cancelTwoFactor, signOut, refreshMe, handleAuthError],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

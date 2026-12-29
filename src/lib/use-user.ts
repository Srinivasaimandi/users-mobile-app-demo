import { useEffect, useState } from 'react';

import { ApiError, getUser } from '@/api/client';
import type { User } from '@/api/types';
import { onUserEvent } from '@/lib/user-events';
import { isHidden } from '@/lib/user-options';
import { useSession } from '@/session';

export type UserLoad =
  | { kind: 'loading' }
  | { kind: 'loaded'; user: User }
  | { kind: 'notFound'; message: string }
  | { kind: 'error'; message: string };

/** Parses an id from the URL; only plain whole numbers ("4abc" is not 4), as on the server */
export const parseUserId = (value: string | string[] | undefined) =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : null;

/** One user from GET /api/users/:id, kept up to date with changes saved on other screens */
export function useUser(rawId: string | string[] | undefined) {
  const { settings, session, handleAuthError } = useSession();
  const id = parseUserId(rawId);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<UserLoad>({ kind: 'loading' });
  const [loadedFor, setLoadedFor] = useState({ id, attempt });
  if (loadedFor.id !== id || loadedFor.attempt !== attempt) {
    setLoadedFor({ id, attempt });
    setState({ kind: 'loading' });
  }

  // Not a user id, or the built-in admin (never shown, as in the web app): nothing to load
  const invalid = id === null || isHidden(id);

  useEffect(() => {
    if (id === null || invalid || !session) return;
    let live = true;
    getUser(settings.serverUrl, session.apiKey, id)
      .then((user) => live && setState({ kind: 'loaded', user }))
      .catch((error) => {
        if (!live || handleAuthError(error)) return;
        if (error instanceof ApiError && error.status === 404) {
          setState({ kind: 'notFound', message: `There is no user with id ${id}. They may have been deleted.` });
        } else {
          setState({ kind: 'error', message: error instanceof ApiError ? error.message : 'Something went wrong.' });
        }
      });
    return () => {
      live = false;
    };
  }, [id, invalid, attempt, session, settings.serverUrl, handleAuthError]);

  useEffect(
    () =>
      onUserEvent((event) => {
        if (event.type === 'updated' && event.user.id === id) setState({ kind: 'loaded', user: event.user });
      }),
    [id],
  );

  const retry = () => setAttempt((n) => n + 1);
  const shown: UserLoad = invalid ? { kind: 'notFound', message: `There is no user with id “${String(rawId)}”.` } : state;
  return { id, state: shown, retry };
}

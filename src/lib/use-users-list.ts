import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError, listUsers } from '@/api/client';
import type { User, UserPage, UserQuery } from '@/api/types';
import { onUserEvent } from '@/lib/user-events';
import { isHidden } from '@/lib/user-options';
import { useSession } from '@/session';

// Same as the web app's infinite-scroll view: 10 more users each time
export const PAGE_SIZE = 10;

export type Filters = Required<Pick<UserQuery, 'q' | 'role' | 'status' | 'sort'>>;

type Phase = 'initial' | 'refreshing' | 'more' | 'idle';

interface State {
  users: User[];
  total: number;
  page: number;
  totalPages: number;
  phase: Phase;
  /** Loading the list failed (nothing to show) */
  error: string | null;
  /** Pull-to-refresh failed (the old list stays) */
  refreshError: string | null;
  /** Loading the next page failed (what's loaded stays) */
  moreError: string | null;
  /** Hidden users (the built-in admin) the server counted in `total` */
  hiddenSeen: number;
}

const EMPTY: State = {
  users: [],
  total: 0,
  page: 0,
  totalPages: 0,
  phase: 'initial',
  error: null,
  refreshError: null,
  moreError: null,
  hiddenSeen: 0,
};

const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : 'Something went wrong. Try again.');

function withPage(prev: State, result: UserPage, page: number): State {
  // The built-in admin is never listed, as in the web app
  const hidden = result.users.filter((user) => isHidden(user.id)).length;
  const visible = result.users.filter((user) => !isHidden(user.id));
  // Users added or deleted between pages can shift a user onto the next page twice
  const users = page === 1 ? visible : [...prev.users, ...visible.filter((user) => !prev.users.some((p) => p.id === user.id))];
  const hiddenSeen = (page === 1 ? 0 : prev.hiddenSeen) + hidden;
  return {
    users,
    hiddenSeen,
    total: Math.max(0, result.total - hiddenSeen),
    page: result.users.length ? page : prev.page,
    totalPages: result.totalPages,
    phase: 'idle',
    error: null,
    refreshError: null,
    moreError: null,
  };
}

/** Whether a user still belongs in a list with these filters (the server's rules, simplified) */
function matches(user: User, filters: Filters) {
  if (filters.role && (filters.role === 'none' ? user.role !== null : user.role !== filters.role)) return false;
  if (filters.status && user.status !== filters.status) return false;
  const q = filters.q.toLowerCase().replace(/\s+/g, '');
  if (q) {
    const text = [user.name, user.email, user.username].join(' ').toLowerCase().replace(/\s+/g, '');
    if (!text.includes(q)) return false;
  }
  return true;
}

function withError(prev: State, message: string, page: number): State {
  if (page > 1) return { ...prev, phase: 'idle', moreError: message };
  if (prev.users.length) return { ...prev, phase: 'idle', refreshError: message };
  return { ...prev, phase: 'idle', error: message };
}

export function useUsersList(filters: Filters) {
  const { settings, session, handleAuthError } = useSession();
  const [state, setState] = useState<State>(EMPTY);
  // Bumped to load page 1 again from scratch (retry after an error)
  const [attempt, setAttempt] = useState(0);
  // A new search, filter or retry empties the list straight away: during render, not in an effect
  const [listedFor, setListedFor] = useState({ filters, attempt });
  if (listedFor.filters !== filters || listedFor.attempt !== attempt) {
    setListedFor({ filters, attempt });
    setState(EMPTY);
  }

  // Only the latest request may change the list: typing fast or changing a
  // filter mid-load must not let an older, slower answer win
  const requestId = useRef(0);

  const fetchPage = useCallback(
    async (page: number) => {
      if (!session) return;
      const id = ++requestId.current;
      try {
        const result = await listUsers(settings.serverUrl, session.apiKey, { ...filters, page, limit: PAGE_SIZE });
        if (id === requestId.current) setState((prev) => withPage(prev, result, page));
      } catch (error) {
        if (id !== requestId.current || handleAuthError(error)) return;
        setState((prev) => withError(prev, messageOf(error), page));
      }
    },
    [filters, session, settings.serverUrl, handleAuthError],
  );

  // Page 1 for each new search, filter or retry
  useEffect(() => {
    fetchPage(1);
  }, [fetchPage, attempt]);

  // Changes saved on other screens: an edited user stays where it is (unless it
  // no longer matches), a deleted one goes; a new one could land anywhere in the
  // sort order, so the list starts again
  useEffect(
    () =>
      onUserEvent((event) => {
        if (event.type === 'created') {
          setAttempt((n) => n + 1);
          return;
        }
        setState((prev) => {
          const id = event.type === 'deleted' ? event.id : event.user.id;
          if (!prev.users.some((user) => user.id === id)) return prev;
          if (event.type === 'updated' && matches(event.user, filters)) {
            return { ...prev, users: prev.users.map((user) => (user.id === id ? event.user : user)) };
          }
          return { ...prev, users: prev.users.filter((user) => user.id !== id), total: Math.max(0, prev.total - 1) };
        });
      }),
    [filters],
  );

  const hasMore = state.page > 0 && state.page < state.totalPages;

  const loadMore = useCallback(() => {
    // onEndReached fires often while scrolling; one request at a time, and none after a failure
    if (state.phase !== 'idle' || !hasMore || state.moreError) return;
    setState((prev) => ({ ...prev, phase: 'more' }));
    fetchPage(state.page + 1);
  }, [fetchPage, hasMore, state.moreError, state.page, state.phase]);

  return {
    ...state,
    hasMore,
    loadMore,
    refresh: () => {
      setState((prev) => ({ ...prev, phase: 'refreshing', refreshError: null }));
      fetchPage(1);
    },
    retry: () => setAttempt((n) => n + 1),
    retryMore: () => {
      setState((prev) => ({ ...prev, phase: 'more', moreError: null }));
      fetchPage(state.page + 1);
    },
  };
}

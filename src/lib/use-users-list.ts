import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError, listUsers } from '@/api/client';
import type { User, UserPage, UserQuery } from '@/api/types';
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
}

const EMPTY: State = { users: [], total: 0, page: 0, totalPages: 0, phase: 'initial', error: null, refreshError: null, moreError: null };

const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : 'Something went wrong. Try again.');

function withPage(prev: State, result: UserPage, page: number): State {
  // Users added or deleted between pages can shift a user onto the next page twice
  const users = page === 1 ? result.users : [...prev.users, ...result.users.filter((user) => !prev.users.some((p) => p.id === user.id))];
  return {
    users,
    total: result.total,
    page: result.users.length ? page : prev.page,
    totalPages: result.totalPages,
    phase: 'idle',
    error: null,
    refreshError: null,
    moreError: null,
  };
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

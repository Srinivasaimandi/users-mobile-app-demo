import type { User } from '@/api/types';

// Screens tell each other about saved changes, so the list behind a detail or
// form screen is up to date when you come back, without loading it again

export type UserEvent = { type: 'created'; user: User } | { type: 'updated'; user: User } | { type: 'deleted'; id: number };

const listeners = new Set<(event: UserEvent) => void>();

export function emitUserEvent(event: UserEvent) {
  listeners.forEach((listener) => listener(event));
}

export function onUserEvent(listener: (event: UserEvent) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

import * as Keychain from 'react-native-keychain';

// Saved values (settings, a remembered session) live in the iOS Keychain or
// the Android Keystore, one entry per key

const service = (key: string) => `usersapp.${key}`;

export async function getItem(key: string): Promise<string | null> {
  try {
    const entry = await Keychain.getGenericPassword({ service: service(key) });
    return entry ? entry.password : null;
  } catch {
    // An unreadable entry (e.g. after the device's lock screen changed) counts as missing
    return null;
  }
}

export async function setItem(key: string, value: string | null): Promise<void> {
  if (value === null) await Keychain.resetGenericPassword({ service: service(key) });
  else await Keychain.setGenericPassword(key, value, { service: service(key) });
}

export async function getJson<T>(key: string): Promise<T | null> {
  const raw = await getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function setJson(key: string, value: unknown): Promise<void> {
  return setItem(key, value === null ? null : JSON.stringify(value));
}

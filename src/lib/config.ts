import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const API_PORT = 9899;
// `npm run server` also serves the API here with CORS headers, which a browser needs
export const WEB_API_PORT = 9898;

export function normalizeServerUrl(value: string): string {
  let url = value.trim().replace(/\/+$/, '');
  if (url && !/^https?:\/\//i.test(url)) url = `http://${url}`;
  return url;
}

/**
 * Where the users API is when the person hasn't chosen a server.
 *   1. EXPO_PUBLIC_API_URL, if set when Metro started;
 *   2. in development, the computer Metro runs on (a phone running Expo Go
 *      reaches it over Wi-Fi, so the API is probably there too);
 *   3. otherwise this device's localhost (the Android emulator calls it 10.0.2.2).
 * In a browser, the CORS helper `npm run server` starts next to the API.
 */
export function defaultServerUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return normalizeServerUrl(fromEnv);
  if (Platform.OS === 'web') return `http://localhost:${WEB_API_PORT}`;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host && host !== 'localhost' && host !== '127.0.0.1') return `http://${host}:${API_PORT}`;
  return Platform.OS === 'android' ? `http://10.0.2.2:${API_PORT}` : `http://localhost:${API_PORT}`;
}

// Workspace names the server accepts in x-workspace (middleware/workspace.js)
export const isValidWorkspaceName = (value: string) => /^[A-Za-z0-9_-]{1,64}$/.test(value);

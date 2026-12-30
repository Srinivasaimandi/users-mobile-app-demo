import { NativeModules, Platform } from 'react-native';

export const API_PORT = 9899;

export function normalizeServerUrl(value: string): string {
  let url = value.trim().replace(/\/+$/, '');
  if (url && !/^https?:\/\//i.test(url)) url = `http://${url}`;
  return url;
}

/** The computer Metro serves the app from, in a debug build (null in a release build) */
function devServerHost(): string | null {
  const scriptURL: unknown = NativeModules.SourceCode?.getConstants?.().scriptURL ?? NativeModules.SourceCode?.scriptURL;
  if (typeof scriptURL !== 'string') return null;
  const match = /^https?:\/\/([^/:]+)/.exec(scriptURL);
  return match ? match[1] : null;
}

/**
 * Where the users API is when the person hasn't chosen a server.
 *   1. In a debug build, the computer Metro runs on, when the app reaches it
 *      over the network (a phone on the same Wi-Fi): the API is probably there too;
 *   2. otherwise this device's localhost; the Android emulator calls the
 *      computer 10.0.2.2.
 * Server → Change on the sign-in screen sets any other address.
 */
export function defaultServerUrl(): string {
  const host = devServerHost();
  if (host && host !== 'localhost' && host !== '127.0.0.1' && host !== '10.0.2.2') return `http://${host}:${API_PORT}`;
  return Platform.OS === 'android' ? `http://10.0.2.2:${API_PORT}` : `http://localhost:${API_PORT}`;
}

// Workspace names the server accepts in x-workspace (middleware/workspace.js)
export const isValidWorkspaceName = (value: string) => /^[A-Za-z0-9_-]{1,64}$/.test(value);

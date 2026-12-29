/**
 * The token from a password reset link (".../reset-password.html?token=abc"),
 * or a token pasted on its own. null if there's none.
 */
export function tokenFromLink(text: string): string | null {
  const value = text.trim();
  if (!value) return null;
  const match = /[?&]token=([^&#\s]+)/.exec(value);
  if (match) return decodeURIComponent(match[1]);
  // A bare token: no spaces, slashes or "?"
  return /^[^\s/?&#]+$/.test(value) ? value : null;
}

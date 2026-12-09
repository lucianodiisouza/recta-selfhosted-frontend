/**
 * Links opened while signed out wait here (this tab only) until login, then the app goes back to
 * them instead of the dashboard:
 * - a household join link (/join/<code>), kept as the code;
 * - an OAuth consent request from an AI assistant (/oauth/authorize?...), kept as path + query.
 */
const KEY = 'recta_pending_join_code';
const AUTHORIZE_KEY = 'recta_pending_oauth_authorize';
const AUTHORIZE_PATH = '/oauth/authorize';

export function savePendingJoin(code: string): void {
  try {
    sessionStorage.setItem(KEY, code);
  } catch {
    // Storage blocked: the user just lands on the dashboard after login
  }
}

export function clearPendingJoin(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

/** Only our own consent route is ever stored, so the return can't become an open redirect. */
const isAuthorizePath = (value: string) =>
  value === AUTHORIZE_PATH || value.startsWith(`${AUTHORIZE_PATH}?`);

/** Keeps the consent request (path + query) to come back to it after login. */
export function savePendingAuthorize(pathAndQuery: string): void {
  if (!isAuthorizePath(pathAndQuery)) return;
  try {
    sessionStorage.setItem(AUTHORIZE_KEY, pathAndQuery);
  } catch {
    // Storage blocked: the assistant can start the connection again
  }
}

export function clearPendingAuthorize(): void {
  try {
    sessionStorage.removeItem(AUTHORIZE_KEY);
  } catch {
    // ignore
  }
}

/** Where to go after login: a pending consent request, the pending join link, or the app. */
export function postLoginPath(): string {
  try {
    const authorize = sessionStorage.getItem(AUTHORIZE_KEY);
    if (authorize && isAuthorizePath(authorize)) return authorize;
    const code = sessionStorage.getItem(KEY);
    if (code) return `/join/${encodeURIComponent(code)}`;
  } catch {
    // ignore
  }
  return '/app';
}

/** "abcd-2345", " ABCD 2345 " or a pasted link, as the 8-char code. */
export function normalizeJoinCode(raw: string): string {
  const tail = raw.trim().split('/').pop() ?? '';
  return tail.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** ABCD2345 -> ABCD-2345 */
export function formatJoinCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

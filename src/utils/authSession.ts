import type { AppUser, AuthMode } from '../types';

/**
 * Auth mode discovery + local (self-hosted) session storage.
 *
 * The backend decides the mode: GET /auth/config returns
 * { authMode: 'local' | 'firebase', requiresEmailVerification,
 *   registrationAllowed?: boolean }.
 * `registrationAllowed` may be absent on older backends; absent means allowed.
 * VITE_AUTH_MODE=local|firebase can force the mode (offline dev / fallback
 * when the config endpoint is unreachable).
 */

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

export interface AuthConfig {
  authMode: AuthMode;
  requiresEmailVerification: boolean;
  registrationAllowed: boolean;
}

const forcedMode = (): AuthMode | null => {
  const value = import.meta.env.VITE_AUTH_MODE;
  return value === 'local' || value === 'firebase' ? value : null;
};

const hasFirebaseEnv = (): boolean =>
  Boolean(
    import.meta.env.VITE_FIREBASE_API_KEY &&
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN &&
      import.meta.env.VITE_FIREBASE_PROJECT_ID &&
      import.meta.env.VITE_FIREBASE_APP_ID
  );

let configPromise: Promise<AuthConfig> | null = null;

export function fetchAuthConfig(): Promise<AuthConfig> {
  if (!configPromise) {
    configPromise = (async (): Promise<AuthConfig> => {
      const forced = forcedMode();
      try {
        const response = await fetch(`${API_BASE_URL}/auth/config`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = (await response.json()) as {
          authMode?: string;
          requiresEmailVerification?: boolean;
          registrationAllowed?: boolean;
        };
        const authMode: AuthMode =
          forced ?? (data.authMode === 'local' ? 'local' : 'firebase');
        return {
          authMode,
          requiresEmailVerification:
            authMode === 'local' ? Boolean(data.requiresEmailVerification) : true,
          registrationAllowed: data.registrationAllowed !== false,
        };
      } catch {
        // Backend unreachable or too old to expose /auth/config: fall back to
        // the forced mode, then to Firebase when its env is present (hosted
        // behaviour), otherwise local so a self-hosted build still logs in.
        const authMode: AuthMode = forced ?? (hasFirebaseEnv() ? 'firebase' : 'local');
        return {
          authMode,
          requiresEmailVerification: authMode === 'firebase',
          registrationAllowed: true,
        };
      }
    })();
  }
  return configPromise;
}

// ---------------------------------------------------------------------------
// Local session (JWT issued by the self-hosted backend)
// ---------------------------------------------------------------------------

const TOKEN_KEY = 'recta.auth.token';
const EXPIRES_AT_KEY = 'recta.auth.expiresAt';
const USER_KEY = 'recta.auth.user';

export const AUTH_EXPIRED_EVENT = 'recta:auth-expired';

interface LocalAuthResponse {
  token: string;
  expiresIn: number;
  user: {
    id: string;
    email: string;
    emailVerified?: boolean;
    householdId?: string;
  };
}

const toAppUser = (user: LocalAuthResponse['user']): AppUser => ({
  uid: user.id,
  id: user.id,
  email: user.email,
  emailVerified: user.emailVerified ?? true,
  displayName: null,
  providerData: [{ providerId: 'local' }],
  householdId: user.householdId,
});

export function getLocalToken(): string | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    const expiresAt = Number(localStorage.getItem(EXPIRES_AT_KEY) || 0);
    if (expiresAt && Date.now() >= expiresAt) {
      clearLocalSession();
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function getStoredLocalUser(): AppUser | null {
  if (!getLocalToken()) return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AppUser) : null;
  } catch {
    return null;
  }
}

export function clearLocalSession(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRES_AT_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // storage unavailable; nothing to clear
  }
}

function storeLocalSession(data: LocalAuthResponse): AppUser {
  const user = toAppUser(data.user);
  try {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(
      EXPIRES_AT_KEY,
      String(Date.now() + Math.max(0, data.expiresIn) * 1000)
    );
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // storage unavailable; session lives only for this page load
  }
  return user;
}

async function postLocalAuth(
  path: '/auth/login' | '/auth/register',
  email: string,
  password: string
): Promise<AppUser> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error('Erro de conexao. Verifique sua internet.');
  }
  const payload = (await response.json().catch(() => null)) as {
    success?: boolean;
    data?: LocalAuthResponse;
    error?: { message?: string } | string;
    message?: string;
  } | null;
  if (!response.ok || !payload?.data?.token) {
    const message =
      (typeof payload?.error === 'object' ? payload.error?.message : payload?.error) ||
      payload?.message ||
      'Email ou senha incorretos.';
    throw new Error(message);
  }
  return storeLocalSession(payload.data);
}

export const localLogin = (email: string, password: string): Promise<AppUser> =>
  postLocalAuth('/auth/login', email, password);

export const localRegister = (email: string, password: string): Promise<AppUser> =>
  postLocalAuth('/auth/register', email, password);

/**
 * Validate the stored token against GET /auth/me and refresh the stored user.
 * Returns null when the token is rejected (401); throws on network errors so
 * callers can keep the stored session while offline.
 */
export async function fetchLocalMe(): Promise<AppUser | null> {
  const token = getLocalToken();
  if (!token) return null;
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) {
    clearLocalSession();
    return null;
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = (await response.json()) as {
    data?: {
      id: string;
      email: string;
      households?: { id: string }[];
    };
  };
  if (!payload.data) return getStoredLocalUser();
  const previous = getStoredLocalUser();
  const user: AppUser = {
    uid: payload.data.id,
    id: payload.data.id,
    email: payload.data.email,
    emailVerified: previous?.emailVerified ?? true,
    displayName: previous?.displayName ?? null,
    providerData: [{ providerId: 'local' }],
    householdId: previous?.householdId ?? payload.data.households?.[0]?.id,
  };
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // ignore storage failures
  }
  return user;
}

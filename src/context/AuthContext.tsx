import { createContext, useContext, useEffect, useState, ReactNode, useMemo, useCallback, useRef } from 'react';
import type { User } from 'firebase/auth';
import { getFirebaseAuth } from '../config/firebase';
import { AppUser, AuthContextType, AuthMode } from '../types';
import { analyticsHelpers } from '../utils/analytics';
import { useSyncAuth } from '../hooks/api/useAuth';
import { isNetworkError } from '../utils/api';
import {
  AUTH_EXPIRED_EVENT,
  clearLocalSession,
  fetchAuthConfig,
  fetchLocalMe,
  getStoredLocalUser,
  localLogin,
  localRegister,
} from '../utils/authSession';
import { queryClient } from '../lib/queryClient';
import { clearUserFromLocalStorage } from '../hooks/api/useUsers';
import {
  clearHouseholdFromLocalStorage,
  loadHouseholdFromLocalStorage,
  saveHouseholdToLocalStorage,
} from '../utils/householdStorage';

const isMaintenanceMode = (): boolean => {
  const maintenanceFlag = import.meta.env.VITE_FLAG_MAINTENANCE;
  return maintenanceFlag === 'true' || maintenanceFlag === true;
};

const toAppUser = (user: User): AppUser => ({
  uid: user.uid,
  id: user.uid,
  email: user.email,
  emailVerified: user.emailVerified,
  displayName: user.displayName,
  providerData: user.providerData.map((provider) => ({
    providerId: provider.providerId,
  })),
});

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = (): AuthContextType => useContext(AuthContext);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>('firebase');
  const [registrationAllowed, setRegistrationAllowed] = useState(true);
  const [requiresEmailVerification, setRequiresEmailVerification] = useState(true);
  const [loading, setLoading] = useState<boolean>(true);
  const authModeRef = useRef<AuthMode>('firebase');
  const syncAuth = useSyncAuth();
  const syncAuthRef = useRef(syncAuth);
  syncAuthRef.current = syncAuth;

  const rememberHousehold = useCallback((user: AppUser) => {
    if (user.householdId && !loadHouseholdFromLocalStorage()?.id) {
      saveHouseholdToLocalStorage(user.householdId);
    }
  }, []);

  const syncQuietly = useCallback(async (referralCode?: string) => {
    try {
      await syncAuthRef.current.mutateAsync(referralCode);
    } catch (error) {
      if (!isNetworkError(error)) {
        // Backend sync failed; the auth session itself is still valid.
      }
    }
  }, []);

  const signup = useCallback(
    async (email: string, password: string, referralCode?: string) => {
      if (isMaintenanceMode()) {
        throw new Error('O aplicativo está em manutenção. Por favor, tente novamente mais tarde.');
      }
      if (authModeRef.current === 'local') {
        const user = await localRegister(email, password);
        setCurrentUser(user);
        rememberHousehold(user);
        analyticsHelpers.logSignup('email');
        if (referralCode) await syncQuietly(referralCode);
        return { user };
      }
      const [{ createUserWithEmailAndPassword, sendEmailVerification }, auth] =
        await Promise.all([import('firebase/auth'), getFirebaseAuth()]);
      const result = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(result.user);
      analyticsHelpers.logSignup('email');
      await syncQuietly(referralCode);
      return { user: toAppUser(result.user) };
    },
    [rememberHousehold, syncQuietly]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      if (isMaintenanceMode()) {
        throw new Error('O aplicativo está em manutenção. Por favor, tente novamente mais tarde.');
      }
      if (authModeRef.current === 'local') {
        const user = await localLogin(email, password);
        setCurrentUser(user);
        rememberHousehold(user);
        analyticsHelpers.logLogin('email');
        return { user };
      }
      const [{ signInWithEmailAndPassword }, auth] = await Promise.all([
        import('firebase/auth'),
        getFirebaseAuth(),
      ]);
      const result = await signInWithEmailAndPassword(auth, email, password);
      analyticsHelpers.logLogin('email');
      await syncQuietly(undefined);
      return { user: toAppUser(result.user) };
    },
    [rememberHousehold, syncQuietly]
  );

  const loginWithGoogle = useCallback(
    async (referralCode?: string) => {
      if (isMaintenanceMode()) {
        throw new Error('O aplicativo está em manutenção. Por favor, tente novamente mais tarde.');
      }
      if (authModeRef.current === 'local') {
        throw new Error('Login com Google não está disponível no modo local.');
      }
      const [{ GoogleAuthProvider, signInWithPopup }, auth] = await Promise.all([
        import('firebase/auth'),
        getFirebaseAuth(),
      ]);
      const result = await signInWithPopup(auth, new GoogleAuthProvider());
      analyticsHelpers.logLogin('google');
      await syncQuietly(referralCode);
      return { user: toAppUser(result.user) };
    },
    [syncQuietly]
  );

  const loginWithApple = useCallback(
    async (referralCode?: string) => {
      if (isMaintenanceMode()) {
        throw new Error('O aplicativo está em manutenção. Por favor, tente novamente mais tarde.');
      }
      if (authModeRef.current === 'local') {
        throw new Error('Login com Apple não está disponível no modo local.');
      }
      const [{ OAuthProvider, signInWithPopup }, auth] = await Promise.all([
        import('firebase/auth'),
        getFirebaseAuth(),
      ]);
      const provider = new OAuthProvider('apple.com');
      provider.addScope('email');
      provider.addScope('name');
      provider.setCustomParameters({ locale: document.documentElement.lang || 'pt_BR' });
      const result = await signInWithPopup(auth, provider);
      analyticsHelpers.logLogin('apple');
      await syncQuietly(referralCode);
      return { user: toAppUser(result.user) };
    },
    [syncQuietly]
  );

  const logout = useCallback(async () => {
    analyticsHelpers.logLogout();
    clearLocalSession();
    setCurrentUser(null);

    try {
      queryClient.clear();
      queryClient.removeQueries();
      queryClient.resetQueries();
    } catch {
      // ignore cache cleanup errors
    }
    try {
      clearUserFromLocalStorage();
      clearHouseholdFromLocalStorage();
    } catch {
      // ignore storage cleanup errors
    }
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // ignore storage cleanup errors
    }
    try {
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
      }
    } catch {
      // ignore cache cleanup errors
    }

    if (authModeRef.current === 'firebase') {
      try {
        const [{ signOut }, auth] = await Promise.all([
          import('firebase/auth'),
          getFirebaseAuth(),
        ]);
        await signOut(auth);
      } catch {
        // already signed out / Firebase unavailable
      }
    }

    try {
      queryClient.clear();
      queryClient.cancelQueries();
    } catch {
      // ignore cache cleanup errors
    }
  }, []);

  // A 401 from the API clears the local session (see utils/api.ts).
  useEffect(() => {
    const onExpired = () => setCurrentUser(null);
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  useEffect(() => {
    let isMounted = true;
    let unsubscribe: (() => void) | undefined;
    let syncTimeout: ReturnType<typeof setTimeout> | null = null;
    let lastSyncedUid: string | null = null;
    let syncInProgress = false;

    const initLocal = async () => {
      const stored = getStoredLocalUser();
      if (stored) {
        setCurrentUser(stored);
        rememberHousehold(stored);
      }
      setLoading(false);
      if (!stored) return;
      try {
        const fresh = await fetchLocalMe();
        if (!isMounted) return;
        setCurrentUser(fresh);
        if (fresh) rememberHousehold(fresh);
      } catch {
        // Offline/backend down: keep the stored session until the token expires.
      }
    };

    const initFirebase = async () => {
      const [{ onAuthStateChanged }, auth] = await Promise.all([
        import('firebase/auth'),
        getFirebaseAuth(),
      ]);
      if (!isMounted) return;
      unsubscribe = onAuthStateChanged(auth, (user: User | null) => {
        if (!isMounted) return;
        if (syncTimeout) {
          clearTimeout(syncTimeout);
          syncTimeout = null;
        }
        setCurrentUser(user ? toAppUser(user) : null);

        if (user) {
          const shouldSync = user.uid !== lastSyncedUid && !syncInProgress;
          if (shouldSync) {
            syncInProgress = true;
            lastSyncedUid = user.uid;
            syncTimeout = setTimeout(async () => {
              if (!isMounted || user.uid !== lastSyncedUid) {
                syncInProgress = false;
                return;
              }
              try {
                await new Promise((resolve) => setTimeout(resolve, 200));
                if (isMounted && user.uid === lastSyncedUid) {
                  await syncAuthRef.current.mutateAsync(undefined);
                }
              } catch {
                if (user.uid === lastSyncedUid) lastSyncedUid = null;
              } finally {
                if (user.uid === lastSyncedUid) syncInProgress = false;
              }
            }, 500);
          }
        } else {
          lastSyncedUid = null;
          syncInProgress = false;
        }
        setLoading(false);
      });
    };

    void (async () => {
      const config = await fetchAuthConfig();
      if (!isMounted) return;
      authModeRef.current = config.authMode;
      setAuthMode(config.authMode);
      setRegistrationAllowed(config.registrationAllowed);
      setRequiresEmailVerification(config.requiresEmailVerification);
      try {
        if (config.authMode === 'local') {
          await initLocal();
        } else {
          await initFirebase();
        }
      } catch {
        if (isMounted) setLoading(false);
      }
    })();

    return () => {
      isMounted = false;
      if (syncTimeout) clearTimeout(syncTimeout);
      unsubscribe?.();
    };
  }, [rememberHousehold]);

  const value: AuthContextType = useMemo(
    () => ({
      currentUser,
      authMode,
      registrationAllowed,
      requiresEmailVerification,
      signup,
      login,
      loginWithGoogle,
      loginWithApple,
      logout,
    }),
    [
      currentUser,
      authMode,
      registrationAllowed,
      requiresEmailVerification,
      signup,
      login,
      loginWithGoogle,
      loginWithApple,
      logout,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

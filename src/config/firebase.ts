import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Analytics } from 'firebase/analytics';

/**
 * Lazy Firebase initialization.
 *
 * Nothing is initialized at import time: a self-hosted build without any
 * VITE_FIREBASE_* variables (local auth mode) must load without touching
 * Firebase. Callers in Firebase mode await getFirebaseAuth() /
 * getFirebaseAnalytics(), which dynamically import and initialize on first use.
 */

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let appPromise: Promise<FirebaseApp> | null = null;
let authPromise: Promise<Auth> | null = null;
let analyticsPromise: Promise<Analytics | null> | null = null;

async function getFirebaseApp(): Promise<FirebaseApp> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase is not configured (missing VITE_FIREBASE_* variables).');
  }
  if (!appPromise) {
    appPromise = import('firebase/app').then(({ initializeApp }) =>
      initializeApp(firebaseConfig)
    );
  }
  return appPromise;
}

export async function getFirebaseAuth(): Promise<Auth> {
  if (!authPromise) {
    authPromise = (async () => {
      const [{ getAuth }, app] = await Promise.all([
        import('firebase/auth'),
        getFirebaseApp(),
      ]);
      return getAuth(app);
    })();
  }
  return authPromise;
}

const isLocalhost = (): boolean =>
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

export async function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (!isFirebaseConfigured || typeof window === 'undefined' || isLocalhost()) {
    return null;
  }
  if (!analyticsPromise) {
    analyticsPromise = (async () => {
      try {
        const [{ getAnalytics, isSupported }, app] = await Promise.all([
          import('firebase/analytics'),
          getFirebaseApp(),
        ]);
        return (await isSupported()) ? getAnalytics(app) : null;
      } catch {
        return null;
      }
    })();
  }
  return analyticsPromise;
}

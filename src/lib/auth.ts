import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { GoogleUserProfile } from '../types';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);

const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

// Access token kept strictly in JS memory (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

function createGoogleProvider(forceConsent = false): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    prompt: forceConsent ? 'consent select_account' : 'select_account',
  });
  return provider;
}

export async function signInWithGoogleWorkspace(
  forceConsent = false
): Promise<{ profile: GoogleUserProfile; accessToken: string }> {
  const provider = createGoogleProvider(forceConsent);
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken || '';

  if (!accessToken) {
    throw new Error(
      'Google Sign-In succeeded, but no Workspace OAuth access token was granted. Please try again and approve Google Sheets & Drive access.'
    );
  }

  cachedAccessToken = accessToken;

  const email = (result.user.email || '').trim().toLowerCase();
  const name = (result.user.displayName || email.split('@')[0] || 'User').trim();
  const profile: GoogleUserProfile = {
    email,
    name,
    picture: result.user.photoURL || undefined,
  };

  return { profile, accessToken };
}

export async function ensureFreshAccessToken(): Promise<string> {
  if (cachedAccessToken) {
    return cachedAccessToken;
  }
  const { accessToken } = await signInWithGoogleWorkspace(false);
  return accessToken;
}

export function getCachedAccessToken(): string | null {
  return cachedAccessToken;
}

export async function signOutGoogleWorkspace(): Promise<void> {
  cachedAccessToken = null;
  await signOut(auth);
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
    }
    callback(user);
  });
}

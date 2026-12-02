import { initializeApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail
} from "firebase/auth";

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// If the Firebase keys are missing, login is switched off and the game stays playable.
export const authEnabled = Boolean(cfg.apiKey && cfg.projectId);

export const app = authEnabled ? initializeApp(cfg) : null;
const auth = authEnabled ? getAuth(app) : null;

export const watchAuth = (cb) => (authEnabled ? onAuthStateChanged(auth, cb) : cb(null));
export const signUp = (email, pass) => createUserWithEmailAndPassword(auth, email, pass);
export const logIn = (email, pass) => signInWithEmailAndPassword(auth, email, pass);
export const logOut = () => signOut(auth);
export const resetPass = (email) => sendPasswordResetEmail(auth, email);

export function friendlyError(err) {
  const messages = {
    "auth/invalid-email": "That email address doesn't look right.",
    "auth/email-already-in-use": "This email already has an account. Try logging in.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/invalid-credential": "Wrong email or password.",
    "auth/user-not-found": "No account found for this email.",
    "auth/wrong-password": "Wrong email or password.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/network-request-failed": "No internet connection. Check your network."
  };
  return messages[err && err.code] || "Something went wrong. Please try again.";
}

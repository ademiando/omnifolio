"use client";

import { getApp, getApps, initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import firebaseConfig from "@/firebase-applet-config.json";

export const WORKSPACE_SCOPES = [
  "https://www.googleapis.com/auth/drive",
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/spreadsheets.readonly",
];

let cachedAccessToken = null;
let isSigningIn = false;

function getFirebaseAuthInstance() {
  if (typeof window === "undefined") return null;
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getAuth(app);
}

export function initGoogleWorkspaceAuth(onAuthSuccess, onAuthFailure) {
  const auth = getFirebaseAuthInstance();
  if (!auth) return () => {};

  return onAuthStateChanged(auth, (user) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) cachedAccessToken = null;
      onAuthFailure?.(user || null);
    }
  });
}

export async function signInWithGoogleWorkspace() {
  const auth = getFirebaseAuthInstance();
  if (!auth) throw new Error("Google sign-in is only available in the browser.");

  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: "consent" });

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to obtain Google Workspace access token.");
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getWorkspaceAccessToken() {
  return cachedAccessToken;
}

export async function signOutGoogleWorkspace() {
  const auth = getFirebaseAuthInstance();
  cachedAccessToken = null;
  if (auth) {
    await signOut(auth);
  }
}

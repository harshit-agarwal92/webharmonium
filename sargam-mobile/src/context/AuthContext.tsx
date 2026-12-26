import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import auth, { type FirebaseAuthTypes } from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { fetchMyProfile } from '@/lib/apiClient';
import type { ProfileStats, UserProfile } from '@/types/music';

interface AuthContextValue {
  user: FirebaseAuthTypes.User | null;
  profile: UserProfile | null;
  stats: ProfileStats | null;
  loading: boolean;
  error: string | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const GOOGLE_WEB_CLIENT_ID = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '').trim();

if (GOOGLE_WEB_CLIENT_ID) {
  GoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    offlineAccess: false,
  });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<FirebaseAuthTypes.User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBackendProfile = useCallback(async (firebaseUser: FirebaseAuthTypes.User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setStats(null);
      return;
    }

    try {
      const token = await firebaseUser.getIdToken();
      const data = await fetchMyProfile(token);
      if (data) {
        setProfile(data.profile);
        setStats(data.stats);
      }
    } catch {
      // Non-fatal: Firebase session still works if backend is unreachable
    }
  }, []);

  useEffect(() => {
    const unsubscribe = auth().onAuthStateChanged(async (nextUser) => {
      setUser(nextUser);
      await loadBackendProfile(nextUser);
      setLoading(false);
    });
    return unsubscribe;
  }, [loadBackendProfile]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    if (!GOOGLE_WEB_CLIENT_ID) {
      setError('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is not configured.');
      return;
    }
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      const idToken = result.data?.idToken;
      if (!idToken) {
        throw new Error('Google Sign-In did not return an ID token.');
      }
      const googleCredential = auth.GoogleAuthProvider.credential(idToken);
      await auth().signInWithCredential(googleCredential);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await GoogleSignin.signOut().catch(() => {});
      await auth().signOut();
      setProfile(null);
      setStats(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-out failed.');
    }
  }, []);

  const getIdToken = useCallback(async () => {
    if (!user) return null;
    try {
      return await user.getIdToken();
    } catch {
      return null;
    }
  }, [user]);

  const refreshProfile = useCallback(async () => {
    await loadBackendProfile(user);
  }, [user, loadBackendProfile]);

  const isAdmin = profile?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        stats,
        loading,
        error,
        isAdmin,
        signInWithGoogle,
        signOut,
        getIdToken,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

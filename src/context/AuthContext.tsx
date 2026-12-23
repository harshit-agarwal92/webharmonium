'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signOut as firebaseSignOut,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth, isRealFirebase, googleAuthProvider } from '@/lib/firebase';
import { getMyProfile, syncUserToSupabase, type DbProfileStats } from '@/lib/db';

export interface UserProfileData {
  id?: string;
  uid: string;
  name: string;
  email: string;
  photoURL?: string;
  role: 'user' | 'admin';
  tier: 'free' | 'premium';
  isSuspended: boolean;
  createdAt?: string;
}

interface AuthContextType {
  user: User | null;
  userProfile: UserProfileData | null;
  profileStats: DbProfileStats | null;
  isAdmin: boolean;
  userRole: 'user' | 'admin';
  userTier: 'free' | 'premium';
  loading: boolean;
  logout: () => Promise<void>;
  loginWithGoogle: () => Promise<User>;
  loginWithEmail: (email: string, password: string) => Promise<User>;
  signupWithEmail: (email: string, password: string, name: string) => Promise<User>;
  setUserMock: (user: User | null, role?: 'user' | 'admin') => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const ADMIN_EMAIL = 'aggarwalharshit345@gmail.com';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [profileStats, setProfileStats] = useState<DbProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userRole, setUserRole] = useState<'user' | 'admin'>('user');
  const [userTier, setUserTier] = useState<'free' | 'premium'>('free');

  const fetchUserProfile = useCallback(async (currentUser: User) => {
    const email = (currentUser.email || '').toLowerCase().trim();
    let role: 'user' | 'admin' = email === ADMIN_EMAIL ? 'admin' : 'user';
    let tier: 'free' | 'premium' = 'free';
    let isSuspended = false;

    let profileData: UserProfileData = {
      uid: currentUser.uid,
      name: currentUser.displayName || email.split('@')[0] || 'Listener',
      email,
      photoURL: currentUser.photoURL || undefined,
      role,
      tier,
      isSuspended,
    };

    if (email) {
      try {
        // First ensure profile exists and fetch live profile + stats from Supabase via /api/admin
        const profileRes = await getMyProfile();
        if (profileRes.success && profileRes.data) {
          const { profile, stats } = profileRes.data;
          role = profile.role === 'admin' || email === ADMIN_EMAIL ? 'admin' : 'user';
          tier = profile.tier === 'premium' ? 'premium' : 'free';
          isSuspended = Boolean(profile.is_suspended);
          profileData = {
            id: profile.id,
            uid: currentUser.uid,
            name: profile.display_name || profileData.name,
            email: profile.email || email,
            photoURL: profile.avatar_url || profileData.photoURL,
            role,
            tier,
            isSuspended,
            createdAt: profile.created_at,
          };
          setProfileStats(stats);
        } else {
          // Best-effort sync if profile call returned an error (e.g., first login)
          void syncUserToSupabase({
            uid: currentUser.uid,
            name: profileData.name,
            email,
            avatar_url: profileData.photoURL,
          }).catch(() => {});
          setProfileStats(null);
        }
      } catch (e: unknown) {
        console.warn('[AuthContext] Profile load notice:', e instanceof Error ? e.message : e);
      }
    }

    const checkIsAdmin = (role === 'admin' || email === ADMIN_EMAIL) && (!isSuspended || email === ADMIN_EMAIL);
    setUserRole(checkIsAdmin ? 'admin' : 'user');
    setIsAdmin(checkIsAdmin);
    setUserTier(tier);
    setUserProfile(profileData);
  }, []);

  useEffect(() => {
    if (isRealFirebase && auth) {
      let isMounted = true;

      if (typeof auth.authStateReady === 'function') {
        auth.authStateReady().catch(() => {});
      }

      const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
        if (!isMounted) return;
        setUser(currentUser);
        if (currentUser) {
          await fetchUserProfile(currentUser);
        } else {
          setUserProfile(null);
          setProfileStats(null);
          setIsAdmin(false);
          setUserRole('user');
          setUserTier('free');
        }
        setLoading(false);
      });

      return () => {
        isMounted = false;
        unsubscribe();
      };
    } else {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('sargam_mock_user') : null;
      if (saved) {
        try {
          const u = JSON.parse(saved);
          const email = (u?.email || '').toLowerCase().trim();
          const mockedRole = u?.role || (email === ADMIN_EMAIL ? 'admin' : 'user');
          setUser(u as unknown as User);
          setIsAdmin(mockedRole === 'admin' || email === ADMIN_EMAIL);
          setUserRole(mockedRole);
          setUserTier(u?.tier === 'premium' ? 'premium' : 'free');
          setUserProfile({
            uid: u.uid || 'mock-id',
            name: u.displayName || u.name || 'Listener',
            email,
            photoURL: u.photoURL,
            role: mockedRole,
            tier: u?.tier === 'premium' ? 'premium' : 'free',
            isSuspended: false,
          });
        } catch (e) {
          console.error('[AuthContext] Mock parse error:', e);
        }
      }
      setLoading(false);
    }
  }, [fetchUserProfile]);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchUserProfile(user);
    }
  }, [user, fetchUserProfile]);

  const loginWithGoogle = useCallback(async (): Promise<User> => {
    if (!isRealFirebase || !auth) {
      throw new Error('Firebase Auth is not configured. Please check your environment variables.');
    }
    const cred = await signInWithPopup(auth, googleAuthProvider);
    setUser(cred.user);
    await fetchUserProfile(cred.user);
    return cred.user;
  }, [fetchUserProfile]);

  const loginWithEmail = useCallback(async (email: string, pass: string): Promise<User> => {
    if (!isRealFirebase || !auth) {
      throw new Error('Firebase Auth is not configured. Please check your environment variables.');
    }
    const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
    setUser(cred.user);
    await fetchUserProfile(cred.user);
    return cred.user;
  }, [fetchUserProfile]);

  const signupWithEmail = useCallback(async (email: string, pass: string, name: string): Promise<User> => {
    if (!isRealFirebase || !auth) {
      throw new Error('Firebase Auth is not configured. Please check your environment variables.');
    }
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    setUser(cred.user);
    await fetchUserProfile(cred.user);
    return cred.user;
  }, [fetchUserProfile]);

  const logout = useCallback(async () => {
    if (isRealFirebase && auth) {
      await firebaseSignOut(auth);
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('sargam_mock_user');
    }
    setUser(null);
    setUserProfile(null);
    setProfileStats(null);
    setIsAdmin(false);
    setUserRole('user');
    setUserTier('free');
  }, []);

  const setUserMock = useCallback((newUser: User | null, mockRole?: 'user' | 'admin') => {
    setUser(newUser);
    const email = (newUser?.email || '').toLowerCase().trim();
    const role = mockRole || (email === ADMIN_EMAIL ? 'admin' : 'user');
    const checkAdmin = role === 'admin' || email === ADMIN_EMAIL;
    setIsAdmin(checkAdmin);
    setUserRole(role);
    if (newUser) {
      const profile: UserProfileData = {
        uid: newUser.uid,
        name: newUser.displayName || email.split('@')[0] || 'Listener',
        email,
        photoURL: newUser.photoURL || undefined,
        role,
        tier: 'free',
        isSuspended: false,
      };
      setUserProfile(profile);
      if (typeof window !== 'undefined') {
        localStorage.setItem('sargam_mock_user', JSON.stringify({ ...newUser, role }));
      }
    } else {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('sargam_mock_user');
      }
      setUserProfile(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        profileStats,
        isAdmin,
        userRole,
        userTier,
        loading,
        logout,
        loginWithGoogle,
        loginWithEmail,
        signupWithEmail,
        setUserMock,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

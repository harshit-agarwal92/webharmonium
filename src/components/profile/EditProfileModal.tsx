'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save, User as UserIcon, Crown, Image as ImageIcon } from 'lucide-react';
import { updateProfile } from 'firebase/auth';
import { useAuth } from '@/context/AuthContext';
import { updateMyProfile } from '@/lib/db';
import Image from 'next/image';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export function EditProfileModal({ isOpen, onClose, onSaved }: EditProfileModalProps) {
  const { user, userProfile, userTier, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [tier, setTier] = useState<'free' | 'premium'>('free');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setDisplayName(userProfile?.name || user?.displayName || '');
      setAvatarUrl(userProfile?.photoURL || user?.photoURL || '');
      setTier(userTier || 'free');
      setError('');
    }
  }, [isOpen, userProfile, user, userTier]);

  if (!user) return null;

  const handleSave = async () => {
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setError('Display name cannot be empty.');
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      // 1. Update Supabase `profiles` table
      const res = await updateMyProfile({
        display_name: trimmedName,
        avatar_url: avatarUrl.trim() || null,
        tier,
      });
      if (!res.success) {
        throw new Error(res.error || 'Failed to update profile in Supabase.');
      }

      // 2. Best-effort sync with Firebase Auth profile
      try {
        await updateProfile(user, {
          displayName: trimmedName,
          photoURL: avatarUrl.trim() || null,
        });
      } catch {
        // Non-fatal if Firebase profile update fails
      }

      await refreshProfile();
      onSaved?.();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="w-full max-w-md glass-card rounded-[32px] p-8 relative overflow-hidden border border-white/20 shadow-[0_0_50px_rgba(255,0,127,0.1)]"
          >
            <div className="absolute top-[-50px] right-[-50px] w-40 h-40 bg-masti-pink/20 rounded-full blur-[60px]" />
            <div className="absolute bottom-[-50px] left-[-50px] w-40 h-40 bg-masti-cyan/20 rounded-full blur-[60px]" />

            <div className="relative z-10 flex items-center justify-between mb-6">
              <h2 className="text-2xl font-black text-white tracking-tight">Edit Profile</h2>
              <button
                onClick={onClose}
                className="p-2 text-white/50 hover:text-white bg-white/5 rounded-full transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative z-10 space-y-5">
              {/* Avatar Preview */}
              <div className="flex flex-col items-center">
                <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white/10 bg-white/5 flex items-center justify-center relative">
                  {avatarUrl.trim() ? (
                    <Image src={avatarUrl.trim()} alt={displayName || 'Avatar'} fill sizes="96px" className="object-cover" />
                  ) : (
                    <UserIcon className="w-10 h-10 text-white/30" />
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-[10px] uppercase font-black text-white/60 tracking-widest ml-1 mb-1.5 block">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white focus:outline-none focus:border-masti-pink focus:bg-white/10 transition-all font-bold text-sm"
                    placeholder="Enter your display name"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-black text-white/60 tracking-widest ml-1 mb-1.5 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5" /> Avatar Image URL
                  </label>
                  <input
                    type="url"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white focus:outline-none focus:border-masti-pink focus:bg-white/10 transition-all text-xs"
                    placeholder="https://..."
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-black text-white/60 tracking-widest ml-1 mb-1.5 block">
                    Plan Tier
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTier('free')}
                      className={`py-3 rounded-2xl border text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                        tier === 'free'
                          ? 'bg-white text-black border-white'
                          : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      Free
                    </button>
                    <button
                      type="button"
                      onClick={() => setTier('premium')}
                      className={`py-3 rounded-2xl border text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        tier === 'premium'
                          ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-black border-amber-300'
                          : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <Crown className="w-3.5 h-3.5" /> Premium
                    </button>
                  </div>
                </div>

                {error && (
                  <p className="text-red-400 text-xs font-bold text-center bg-red-500/10 py-2.5 px-3 rounded-xl border border-red-500/20">
                    {error}
                  </p>
                )}
              </div>

              <button
                onClick={handleSave}
                disabled={isSaving}
                className="w-full py-3.5 mt-2 rounded-2xl bg-white text-black font-black uppercase tracking-widest text-xs hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(255,255,255,0.25)] flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
              >
                {isSaving ? (
                  <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4" /> Save Changes
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

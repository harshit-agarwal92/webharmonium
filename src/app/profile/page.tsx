'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useAudio } from '@/context/AudioContext';
import { useUserLibrary } from '@/hooks/useUserLibrary';
import {
  User as UserIcon,
  LogOut,
  ShieldCheck,
  Mail,
  ArrowLeft,
  Clock,
  Heart,
  ListMusic,
  DownloadCloud,
  Edit3,
  Crown,
  Compass,
  Play,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { HorizontalScrollSection } from '@/components/profile/HorizontalScrollSection';
import { getOfflineTracks } from '@/lib/offlineStorage';
import { getRecentlyPlayed, getMyProfile, type DbSong, type DbProfileStats } from '@/lib/db';
import { EditProfileModal } from '@/components/profile/EditProfileModal';
import Image from 'next/image';

const AuthModal = dynamic(() => import('@/components/AuthModal'), { ssr: false });

function formatListeningTime(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) {
    const mins = Math.floor(seconds / 60);
    return `${mins}m`;
  }
  const hours = seconds / 3600;
  return hours >= 10 ? `${Math.round(hours)}h` : `${hours.toFixed(1)}h`;
}

export default function ProfilePage() {
  const { user, userProfile, profileStats: authStats, isAdmin, userTier, logout, loading, refreshProfile } = useAuth();
  const { playSong, setIsPlayerExpanded } = useAudio();
  const { likedSongs, playlists, refreshLibrary } = useUserLibrary();
  const router = useRouter();

  const [downloads, setDownloads] = useState<any[]>([]);
  const [recentHistory, setRecentHistory] = useState<DbSong[]>([]);
  const [liveStats, setLiveStats] = useState<DbProfileStats | null>(authStats);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const loadLiveProfileData = useCallback(async () => {
    if (!user) return;
    setHistoryLoading(true);
    setHistoryError(null);

    try {
      const [historyRes, profileRes, offlineTracks] = await Promise.all([
        getRecentlyPlayed(user.uid),
        getMyProfile(),
        getOfflineTracks(),
      ]);

      setDownloads(offlineTracks || []);

      if (historyRes.success) {
        setRecentHistory(historyRes.data || []);
      } else {
        setRecentHistory([]);
        setHistoryError(historyRes.error || 'Could not load listening history from Supabase.');
      }

      if (profileRes.success && profileRes.data) {
        setLiveStats(profileRes.data.stats);
      }
    } catch (err: unknown) {
      setHistoryError(err instanceof Error ? err.message : 'Database error loading profile data.');
    } finally {
      setHistoryLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadLiveProfileData();
  }, [loadLiveProfileData]);

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#09060e] text-white flex flex-col items-center justify-center px-6 text-center pb-32">
        <div className="max-w-sm w-full p-8 rounded-3xl bg-white/[0.04] border border-white/10 space-y-5">
          <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#EC4899] to-[#8B5CF6] mx-auto flex items-center justify-center shadow-lg">
            <UserIcon className="w-8 h-8 text-white" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-black tracking-tight text-white">Your Profile</h1>
            <p className="text-xs sm:text-sm text-white/55">
              Sign in to view your listening stats, saved playlists, liked songs, and recently played history.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white text-xs font-black uppercase tracking-widest hover:opacity-90 active:scale-95 transition-all cursor-pointer"
            >
              Sign In
            </button>
            <Link
              href="/music"
              className="w-full py-3 rounded-full bg-white/5 border border-white/10 text-white/70 hover:text-white text-xs font-bold uppercase tracking-widest transition-colors"
            >
              Back to Sargam
            </Link>
          </div>
        </div>

        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          onSuccess={() => setShowAuthModal(false)}
        />
      </div>
    );
  }

  const displayName = userProfile?.name || user.displayName || user.email?.split('@')[0] || 'Listener';
  const avatarUrl = userProfile?.photoURL || user.photoURL || null;
  const totalListeningSeconds = liveStats?.totalListeningSeconds ?? recentHistory.reduce((sum, s) => sum + (Number(s.duration_seconds) || 0), 0);
  const likedCount = liveStats?.likedCount ?? likedSongs.length;
  const playlistsCount = liveStats?.playlistsCount ?? playlists.length;
  const hasNoActivity = !historyLoading && recentHistory.length === 0 && likedSongs.length === 0 && playlists.length === 0 && totalListeningSeconds === 0;

  const handleLogout = async () => {
    await logout();
    router.push('/music');
  };

  const handlePlayFromQueue = (song: any, contextQueue: any[]) => {
    playSong(song, contextQueue);
    setIsPlayerExpanded(true);
  };

  const handleRefreshAll = async () => {
    await Promise.all([refreshProfile(), refreshLibrary(), loadLiveProfileData()]);
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-pink-500/30 overflow-x-hidden relative pb-32">
      {/* Dynamic Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-masti-pink/20 to-black opacity-50" />
      </div>

      {/* Navbar Minimal */}
      <nav className="fixed top-0 w-full z-50 bg-black/40 backdrop-blur-md border-b border-white/5 h-16 flex items-center justify-between px-4 md:px-8">
        <Link href="/music" className="flex items-center gap-2 text-white/70 hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
          <span className="text-xs font-bold uppercase tracking-widest hidden sm:inline">Back to Sargam</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void handleRefreshAll()}
            className="p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer"
            title="Refresh live data"
          >
            <RefreshCw className={`w-4 h-4 ${historyLoading ? 'animate-spin' : ''}`} />
          </button>
          {isAdmin && (
            <Link
              href="/admin"
              className="px-3 py-1.5 rounded-full bg-pink-500/15 border border-pink-500/30 text-pink-300 text-[10px] font-black uppercase tracking-widest hover:bg-pink-500/25 transition-colors"
            >
              Admin
            </Link>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <div className="relative z-10 pt-24 max-w-5xl mx-auto px-4 md:px-8">
        {/* PROFILE HEADER CARD */}
        <div className="flex flex-col md:flex-row items-center md:items-end gap-6 mb-10">
          <div className="relative group shrink-0">
            <div className="absolute inset-0 bg-gradient-to-tr from-masti-pink to-masti-cyan rounded-full blur-xl opacity-50 group-hover:opacity-100 transition-opacity duration-500" />
            <div className="relative w-36 h-36 md:w-40 md:h-40 rounded-full overflow-hidden border-[6px] border-black bg-white/10 z-10 flex items-center justify-center shadow-2xl">
              {avatarUrl ? (
                <Image src={avatarUrl} alt={displayName} fill sizes="160px" className="object-cover" />
              ) : (
                <UserIcon className="w-16 h-16 text-white/50" />
              )}
            </div>
            {isAdmin && (
              <div className="absolute bottom-0 right-0 bg-yellow-500 text-black p-2.5 rounded-full shadow-[0_0_20px_rgba(250,204,21,0.5)] z-20" title="Admin">
                <ShieldCheck className="w-5 h-5" />
              </div>
            )}
          </div>

          <div className="flex-1 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-2">
              <p className="text-xs font-black uppercase tracking-[0.3em] text-white/50">Profile</p>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                  userTier === 'premium'
                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                    : 'bg-white/10 border-white/15 text-white/70'
                }`}
              >
                {userTier === 'premium' && <Crown className="w-3 h-3" />}
                {userTier === 'premium' ? 'Premium' : 'Free'}
              </span>
              {isAdmin && (
                <span className="px-2.5 py-0.5 rounded-full bg-pink-500/20 border border-pink-500/30 text-pink-300 text-[10px] font-black uppercase tracking-wider">
                  Admin
                </span>
              )}
            </div>
            <h1 className="text-4xl md:text-6xl font-black tracking-tighter mb-3">{displayName}</h1>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs font-bold text-white/60 uppercase tracking-widest">
              <span className="flex items-center gap-1.5 normal-case tracking-normal">
                <Mail className="w-4 h-4 shrink-0" /> {user.email}
              </span>
              {userProfile?.createdAt && (
                <>
                  <span className="w-1 h-1 rounded-full bg-white/20" />
                  <span>Joined {new Date(userProfile.createdAt).toLocaleDateString()}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* LIVE STATS ROW (Computed directly from Supabase) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
          <StatBox
            icon={<Clock className="w-5 h-5 text-masti-pink" />}
            label="Listening Time"
            value={historyLoading && totalListeningSeconds === 0 ? '…' : formatListeningTime(totalListeningSeconds)}
            sub={recentHistory.length > 0 ? `${liveStats?.totalPlays ?? recentHistory.length} plays logged` : 'No plays yet'}
          />
          <StatBox
            icon={<Heart className="w-5 h-5 text-red-500" />}
            label="Liked Songs"
            value={likedCount.toString()}
            sub="Saved in Supabase"
          />
          <StatBox
            icon={<ListMusic className="w-5 h-5 text-masti-cyan" />}
            label="Playlists"
            value={playlistsCount.toString()}
            sub="Custom collections"
          />
          <StatBox
            icon={<DownloadCloud className="w-5 h-5 text-white" />}
            label="Downloads"
            value={downloads.length.toString()}
            sub="Offline vault"
          />
        </div>

        {/* ACTION BUTTONS */}
        <div className="flex flex-wrap gap-3 mb-12 border-b border-white/10 pb-8">
          <button
            onClick={() => setIsEditModalOpen(true)}
            className="px-6 py-3 rounded-full bg-white text-black text-xs font-black uppercase tracking-widest hover:scale-105 transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] flex items-center gap-2 cursor-pointer"
          >
            <Edit3 className="w-4 h-4" /> Edit Profile
          </button>
          <Link
            href="/music"
            className="px-6 py-3 rounded-full bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white text-xs font-black uppercase tracking-widest hover:opacity-90 transition-all flex items-center gap-2"
          >
            <Compass className="w-4 h-4" /> Explore Music
          </Link>
          <button
            onClick={handleLogout}
            className="px-6 py-3 rounded-full bg-white/5 border border-white/10 text-white/70 text-xs font-black uppercase tracking-widest hover:bg-white/10 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>

        {/* CLEAN EMPTY STATE FOR NEW USERS */}
        {hasNoActivity && !historyError && (
          <div className="mb-12 rounded-3xl border border-white/10 bg-white/[0.03] p-10 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#EC4899]/20 to-[#00F0FF]/20 border border-white/10 mx-auto flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-pink-400" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="text-2xl font-black tracking-tight text-white">Your Sargam journey starts here</h2>
              <p className="text-sm text-white/50">
                You haven&apos;t listened to any tracks yet. Stream a song for 10+ seconds and your real listening hours, recently played history, and favorites will appear right here.
              </p>
            </div>
            <Link
              href="/music"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white text-xs font-black uppercase tracking-widest shadow-[0_0_25px_rgba(236,72,153,0.4)] hover:scale-105 transition-transform"
            >
              <Play className="w-4 h-4 fill-current" /> Start Exploring
            </Link>
          </div>
        )}

        {/* RECENTLY PLAYED (Real Supabase listening_history) */}
        <HorizontalScrollSection
          title="Recently Played"
          items={recentHistory}
          onPlay={(song) => handlePlayFromQueue(song, recentHistory)}
          emptyMessage="Play any song for 10+ seconds to track your listening history."
          error={historyError}
          onRetry={() => void loadLiveProfileData()}
        />

        {/* LIKED SONGS CAROUSEL */}
        <HorizontalScrollSection
          title="Liked Songs"
          items={likedSongs}
          onPlay={(song) => handlePlayFromQueue(song, likedSongs)}
          emptyMessage="No liked songs yet. Tap the heart on any track to save it."
        />

        {/* OFFLINE DOWNLOADS */}
        <HorizontalScrollSection
          title="Offline Vault"
          items={downloads}
          onPlay={(song) => handlePlayFromQueue(song, downloads)}
          emptyMessage="No offline downloads saved yet."
        />

        {/* PLAYLISTS SUMMARY */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="glass-card rounded-3xl p-8 hover:border-red-500/30 transition-all">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-500 to-pink-500 flex items-center justify-center mb-5 shadow-[0_0_30px_rgba(239,68,68,0.35)]">
              <Heart className="w-7 h-7 text-white fill-current" />
            </div>
            <h3 className="text-2xl font-black text-white mb-1">Liked Songs</h3>
            <p className="text-sm font-bold text-white/50">{likedCount} saved {likedCount === 1 ? 'track' : 'tracks'}</p>
          </div>

          <div className="glass-card rounded-3xl p-8 hover:border-masti-cyan/30 transition-all">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center mb-5 shadow-[0_0_30px_rgba(0,240,255,0.25)]">
              <ListMusic className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-2xl font-black text-white mb-1">Your Playlists</h3>
            <p className="text-sm font-bold text-white/50">{playlistsCount} custom {playlistsCount === 1 ? 'playlist' : 'playlists'}</p>
          </div>
        </div>

        <EditProfileModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onSaved={() => void handleRefreshAll()}
        />
      </div>
    </div>
  );
}

function StatBox({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col gap-2 hover:bg-white/[0.08] transition-colors">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">{label}</span>
        {icon}
      </div>
      <span className="text-3xl font-black tracking-tighter text-white">{value}</span>
      {sub && <span className="text-[10px] font-medium text-white/40">{sub}</span>}
    </div>
  );
}

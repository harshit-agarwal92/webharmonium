'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Music,
  Activity,
  ShieldAlert,
  BarChart3,
  Trash2,
  Search,
  Star,
  RefreshCw,
  AlertCircle,
  Plus,
  Info,
  ExternalLink,
  TrendingUp,
  Sparkles,
  Eye,
  EyeOff,
  Edit3,
  Crown,
  Ban,
  CheckCircle2,
  X,
  Clock,
  ListMusic,
  Layers,
} from 'lucide-react';
import {
  getAdminStats,
  getAdminUsers,
  getAdminStatus,
  getAdminTracks,
  createTrack,
  updateTrack,
  deleteTrack,
  getAdminAnalytics,
  getAdminFeaturedSections,
  createFeaturedSection,
  updateFeaturedSection,
  deleteFeaturedSection,
  createCuratedPlaylist,
  deleteCuratedPlaylist,
  updateUserRole,
  updateUserTier,
  updateUserSuspended,
  deleteUserRecord,
  type DbUser,
  type DbTrack,
  type DbAdminStats,
  type DbAdminAnalytics,
  type DbFeaturedSection,
  type DbPlaylist,
} from '@/lib/db';
import Image from 'next/image';

const ADMIN_EMAIL = 'aggarwalharshit345@gmail.com';

interface AdminDashboardProps {
  currentUserEmail: string;
}

export default function AdminDashboard({ currentUserEmail }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'songs' | 'users' | 'analytics' | 'content'>('overview');
  const [adminApiStatus, setAdminApiStatus] = useState<{
    loading: boolean;
    success: boolean;
    error?: string;
    registeredUsersCount?: number;
  }>({ loading: true, success: false });

  const refreshStatus = useCallback(async () => {
    setAdminApiStatus((prev) => ({ ...prev, loading: true }));
    const result = await getAdminStatus();
    setAdminApiStatus({
      loading: false,
      success: Boolean(result.success && result.data?.ready),
      error: result.error,
      registeredUsersCount: result.data?.registeredUsersCount,
    });
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const isSuperAdmin = currentUserEmail.toLowerCase() === ADMIN_EMAIL;

  return (
    <div className="w-full flex flex-col max-w-7xl mx-auto space-y-8 animate-fade-in pb-24">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-tr from-pink-500 to-purple-600 rounded-2xl shadow-[0_0_30px_rgba(236,72,153,0.35)]">
            <ShieldAlert className="w-7 h-7 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-black uppercase tracking-tight text-white">
                Sargam Admin Control Center
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-pink-500/20 border border-pink-500/30 text-[10px] font-black uppercase tracking-wider text-pink-400">
                {isSuperAdmin ? 'Super Admin' : 'Admin'}
              </span>
            </div>
            <p className="text-xs text-white/40 font-medium mt-1">
              Signed in as <span className="text-white/70 font-semibold">{currentUserEmail}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-xs font-bold ${
              adminApiStatus.loading
                ? 'bg-white/5 border-white/10 text-white/50'
                : adminApiStatus.success
                  ? 'bg-green-500/10 border-green-500/30 text-green-400'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                adminApiStatus.loading
                  ? 'bg-white/40 animate-pulse'
                  : adminApiStatus.success
                    ? 'bg-green-400 animate-pulse'
                    : 'bg-amber-400'
              }`}
            />
            <span>
              {adminApiStatus.loading
                ? 'Checking Supabase…'
                : adminApiStatus.success
                  ? 'Live Database Connected'
                  : 'Setup Needed'}
            </span>
          </div>

          <button
            onClick={() => void refreshStatus()}
            className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white/60 hover:text-white transition-all cursor-pointer"
            title="Refresh Health"
          >
            <RefreshCw className={`w-4 h-4 ${adminApiStatus.loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Warning if DB not ready */}
      {!adminApiStatus.loading && !adminApiStatus.success && (
        <div className="p-6 rounded-3xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs space-y-3">
          <div className="flex items-center gap-2 font-black uppercase tracking-wider text-amber-400 text-sm">
            <Info className="w-5 h-5 shrink-0" />
            <span>Supabase Schema or Key Configuration Required</span>
          </div>
          <p className="text-white/80 leading-relaxed">{adminApiStatus.error}</p>
          <div className="pt-2 flex flex-col md:flex-row md:items-center justify-between gap-3 border-t border-amber-500/20 text-[11px] text-white/70">
            <span>
              Ensure <code className="bg-black/40 text-amber-300 px-1.5 py-0.5 rounded font-mono">SUPABASE_SERVICE_ROLE_KEY</code> is set and run{' '}
              <code className="bg-black/40 text-amber-300 px-1.5 py-0.5 rounded font-mono">supabase/schema.sql</code> in Supabase SQL Editor.
            </span>
            <a
              href="https://supabase.com/dashboard"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-amber-400 hover:text-amber-300 font-bold underline shrink-0"
            >
              <span>Supabase Dashboard</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 pb-2 border-b border-white/10">
        <NavTab tabId="overview" activeTab={activeTab} setTab={setActiveTab} icon={Activity} label="Overview" />
        <NavTab tabId="songs" activeTab={activeTab} setTab={setActiveTab} icon={Music} label="Manage Songs" />
        <NavTab tabId="users" activeTab={activeTab} setTab={setActiveTab} icon={Users} label="Users" />
        <NavTab tabId="analytics" activeTab={activeTab} setTab={setActiveTab} icon={BarChart3} label="Analytics" />
        <NavTab tabId="content" activeTab={activeTab} setTab={setActiveTab} icon={Layers} label="Content Control" />
      </div>

      {/* Tab Panels */}
      <div className="flex-1">
        {activeTab === 'overview' && <OverviewPanel dbReady={adminApiStatus.success} onReloadStatus={refreshStatus} />}
        {activeTab === 'songs' && <ManageSongsPanel />}
        {activeTab === 'users' && <UsersPanel />}
        {activeTab === 'analytics' && <AnalyticsPanel />}
        {activeTab === 'content' && <ContentControlPanel />}
      </div>
    </div>
  );
}

function NavTab({
  tabId,
  activeTab,
  setTab,
  icon: Icon,
  label,
}: {
  tabId: 'overview' | 'songs' | 'users' | 'analytics' | 'content';
  activeTab: string;
  setTab: (t: 'overview' | 'songs' | 'users' | 'analytics' | 'content') => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  const active = tabId === activeTab;
  return (
    <button
      onClick={() => setTab(tabId)}
      className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
        active
          ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-[0_0_25px_rgba(236,72,153,0.35)]'
          : 'bg-white/5 text-white/50 border border-white/5 hover:text-white hover:bg-white/10'
      }`}
    >
      <Icon className="w-4 h-4" />
      <span>{label}</span>
    </button>
  );
}

// =========================================================================
// 1. OVERVIEW PANEL
// =========================================================================
function OverviewPanel({ dbReady, onReloadStatus }: { dbReady: boolean; onReloadStatus: () => void }) {
  const [stats, setStats] = useState<DbAdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getAdminStats();
    if (res.success && res.data) {
      setStats(res.data);
    } else {
      setError(res.error || 'Could not load stats from Supabase.');
      setStats(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  return (
    <div className="space-y-6">
      {error && (
        <ErrorBanner message={error} onRetry={() => void loadStats()} />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Users" value={loading ? null : stats?.usersCount ?? '—'} icon={<Users className="w-5 h-5 text-cyan-400" />} subtitle="public.profiles" />
        <StatCard title="Custom Tracks" value={loading ? null : stats?.tracksCount ?? '—'} icon={<Music className="w-5 h-5 text-pink-400" />} subtitle={`${stats?.featuredCount ?? 0} featured on homepage`} />
        <StatCard title="Playlists" value={loading ? null : stats?.playlistsCount ?? '—'} icon={<ListMusic className="w-5 h-5 text-purple-400" />} subtitle="User & curated" />
        <StatCard title="Liked Songs" value={loading ? null : stats?.favoritesCount ?? '—'} icon={<Star className="w-5 h-5 text-amber-400" />} subtitle="public.liked_songs" />
        <StatCard title="Plays Today" value={loading ? null : stats?.playsToday ?? '—'} icon={<Activity className="w-5 h-5 text-green-400" />} subtitle="Past 24 hours" />
        <StatCard title="Plays This Week" value={loading ? null : stats?.playsThisWeek ?? '—'} icon={<TrendingUp className="w-5 h-5 text-blue-400" />} subtitle="Past 7 days" />
        <StatCard title="Listening Hours" value={loading ? null : stats ? `${stats.totalListeningHours}h` : '—'} icon={<Clock className="w-5 h-5 text-rose-400" />} subtitle="Logged playback duration" />
        <StatCard title="Featured Live" value={loading ? null : stats?.featuredCount ?? '—'} icon={<Sparkles className="w-5 h-5 text-yellow-400" />} subtitle="Homepage spotlight" />
      </div>

      <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-widest text-white/50 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-pink-400" />
            <span>Platform Status</span>
          </h3>
          <button
            onClick={() => { onReloadStatus(); void loadStats(); }}
            className="text-[10px] font-black uppercase text-white/40 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-black/30 border border-white/5">
            <span className="text-[10px] uppercase font-bold text-white/40 block mb-1">Supabase Connection</span>
            <span className={dbReady ? 'text-green-400 font-bold' : 'text-amber-400 font-bold'}>
              {dbReady ? '✓ Connected' : '⚠ Action required'}
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-black/30 border border-white/5">
            <span className="text-[10px] uppercase font-bold text-white/40 block mb-1">Access Control</span>
            <span className="text-cyan-400 font-bold">Strict profiles.role === &apos;admin&apos;</span>
          </div>
          <div className="p-4 rounded-2xl bg-black/30 border border-white/5">
            <span className="text-[10px] uppercase font-bold text-white/40 block mb-1">Playback Tracking</span>
            <span className="text-purple-400 font-bold">Auto-logged after 10s play</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 2. MANAGE SONGS PANEL (Full CRUD)
// =========================================================================
function ManageSongsPanel() {
  const [tracks, setTracks] = useState<DbTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'featured' | 'hidden'>('all');
  const [genreFilter, setGenreFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrack, setEditingTrack] = useState<DbTrack | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    artist: '',
    album: '',
    genre: '',
    cover_url: '',
    audio_url: '',
    saavn_id: '',
    duration_seconds: 0,
    is_featured: false,
    is_hidden: false,
  });

  const loadTracks = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getAdminTracks();
    if (res.success && Array.isArray(res.data)) {
      setTracks(res.data);
    } else {
      setError(res.error || 'Could not load tracks.');
      setTracks([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadTracks();
  }, [loadTracks]);

  const openCreateModal = () => {
    setEditingTrack(null);
    setForm({
      title: '',
      artist: '',
      album: '',
      genre: '',
      cover_url: '',
      audio_url: '',
      saavn_id: '',
      duration_seconds: 0,
      is_featured: true,
      is_hidden: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (track: DbTrack) => {
    setEditingTrack(track);
    setForm({
      title: track.title || '',
      artist: track.artist || '',
      album: track.album || '',
      genre: track.genre || '',
      cover_url: track.cover_url || '',
      audio_url: track.audio_url || '',
      saavn_id: track.saavn_id || '',
      duration_seconds: track.duration_seconds || 0,
      is_featured: Boolean(track.is_featured),
      is_hidden: Boolean(track.is_hidden),
    });
    setModalOpen(true);
  };

  const handleSaveTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      alert('Track title is required.');
      return;
    }
    setSaving(true);
    const res = editingTrack
      ? await updateTrack(editingTrack.id, form)
      : await createTrack(form);
    setSaving(false);

    if (!res.success) {
      alert(res.error || 'Failed to save track.');
      return;
    }
    setModalOpen(false);
    await loadTracks();
  };

  const handleToggleFeatured = async (track: DbTrack) => {
    const next = !track.is_featured;
    setTracks((prev) => prev.map((t) => (t.id === track.id ? { ...t, is_featured: next } : t)));
    const res = await updateTrack(track.id, { is_featured: next });
    if (!res.success) {
      alert(res.error || 'Failed to update featured status.');
      await loadTracks();
    }
  };

  const handleToggleHidden = async (track: DbTrack) => {
    const next = !track.is_hidden;
    setTracks((prev) => prev.map((t) => (t.id === track.id ? { ...t, is_hidden: next } : t)));
    const res = await updateTrack(track.id, { is_hidden: next });
    if (!res.success) {
      alert(res.error || 'Failed to update visibility.');
      await loadTracks();
    }
  };

  const handleDeleteTrack = async (track: DbTrack) => {
    if (!confirm(`Delete "${track.title}" by ${track.artist}?`)) return;
    const res = await deleteTrack(track.id);
    if (res.success) {
      setTracks((prev) => prev.filter((t) => t.id !== track.id));
    } else {
      alert(res.error || 'Failed to delete track.');
    }
  };

  const genres = Array.from(new Set(tracks.map((t) => t.genre).filter(Boolean) as string[])).sort();

  const filtered = tracks.filter((t) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      t.title.toLowerCase().includes(q) ||
      (t.artist || '').toLowerCase().includes(q) ||
      (t.album || '').toLowerCase().includes(q) ||
      (t.genre || '').toLowerCase().includes(q) ||
      (t.saavn_id || '').toLowerCase().includes(q);
    const matchesVisibility =
      visibilityFilter === 'all' ||
      (visibilityFilter === 'featured' && t.is_featured) ||
      (visibilityFilter === 'hidden' && t.is_hidden);
    const matchesGenre = genreFilter === 'all' || t.genre === genreFilter;
    return matchesSearch && matchesVisibility && matchesGenre;
  });

  return (
    <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-6">
      {error && <ErrorBanner message={error} onRetry={() => void loadTracks()} />}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Music className="w-4 h-4 text-pink-400" />
            <span>Manage Songs Catalog (public.tracks)</span>
          </h3>
          <p className="text-[10px] text-white/40 mt-1">
            Add custom tracks, link JioSaavn IDs, toggle homepage featured status, or hide tracks.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 hover:opacity-90 transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Add Custom Track
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            placeholder="Search title, artist, album, genre, or JioSaavn ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-9 pr-4 text-xs text-white placeholder-white/30 outline-none focus:border-pink-500/50"
          />
        </div>

        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10 text-[10px] font-black uppercase">
          {(['all', 'featured', 'hidden'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setVisibilityFilter(v)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                visibilityFilter === v ? 'bg-pink-500/30 text-pink-200' : 'text-white/40 hover:text-white'
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        {genres.length > 0 && (
          <select
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
          >
            <option value="all">All Genres</option>
            {genres.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        )}

        <button
          onClick={() => void loadTracks()}
          className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white/60 hover:text-white cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Tracks Table */}
      <div className="overflow-x-auto custom-scrollbar">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[10px] font-black uppercase tracking-wider text-white/40">
              <th className="pb-3 pl-2">Track</th>
              <th className="pb-3">Album / Genre</th>
              <th className="pb-3">Source</th>
              <th className="pb-3">Plays</th>
              <th className="pb-3">Status</th>
              <th className="pb-3 text-right pr-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i}><td colSpan={6} className="py-3"><div className="h-12 bg-white/5 rounded-xl animate-pulse" /></td></tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-14 text-center text-white/40 text-xs font-bold uppercase tracking-widest">
                  {tracks.length === 0 ? 'No custom tracks yet. Click "Add Custom Track" to populate your catalog.' : 'No tracks match your filters.'}
                </td>
              </tr>
            ) : (
              filtered.map((track) => (
                <tr key={track.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                  <td className="py-3 pl-2">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-white/10 shrink-0 relative flex items-center justify-center">
                        {track.cover_url ? (
                          <Image src={track.cover_url} alt={track.title} fill sizes="44px" className="object-cover" />
                        ) : (
                          <Music className="w-5 h-5 text-pink-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate max-w-[200px]">{track.title}</p>
                        <p className="text-[11px] text-white/50 truncate max-w-[200px]">{track.artist}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 text-white/60">
                    <p className="truncate max-w-[140px]">{track.album || '—'}</p>
                    <span className="text-[10px] text-pink-300 font-bold uppercase">{track.genre || 'Uncategorized'}</span>
                  </td>
                  <td className="py-3 text-[10px] font-mono text-white/50">
                    {track.saavn_id ? `Saavn: ${track.saavn_id}` : track.audio_url ? 'Direct URL' : 'No audio'}
                  </td>
                  <td className="py-3 font-bold text-white">{track.play_count ?? 0}</td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => void handleToggleFeatured(track)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border cursor-pointer transition-colors ${
                          track.is_featured
                            ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                            : 'bg-white/5 border-white/10 text-white/40 hover:text-white'
                        }`}
                        title="Toggle Featured on Homepage"
                      >
                        <Star className={`w-3 h-3 ${track.is_featured ? 'fill-amber-300' : ''}`} />
                        {track.is_featured ? 'Featured' : 'Feature'}
                      </button>
                      <button
                        onClick={() => void handleToggleHidden(track)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border cursor-pointer transition-colors ${
                          track.is_hidden
                            ? 'bg-red-500/20 border-red-400/40 text-red-300'
                            : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                        }`}
                        title="Toggle Hidden"
                      >
                        {track.is_hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {track.is_hidden ? 'Hidden' : 'Visible'}
                      </button>
                    </div>
                  </td>
                  <td className="py-3 text-right pr-2">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => openEditModal(track)}
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-white/70 hover:text-white cursor-pointer"
                        title="Edit track"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => void handleDeleteTrack(track)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-400 cursor-pointer"
                        title="Delete track"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Track Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <form
            onSubmit={handleSaveTrack}
            className="w-full max-w-lg bg-[#111] border border-white/15 rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-white">
                {editingTrack ? 'Edit Track' : 'Add Custom Track'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-full bg-white/5 text-white/60 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField label="Title *" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required placeholder="Raag Yaman Live" />
              <InputField label="Artist *" value={form.artist} onChange={(v) => setForm({ ...form, artist: v })} required placeholder="Artist Name" />
              <InputField label="Album" value={form.album} onChange={(v) => setForm({ ...form, album: v })} placeholder="Album Name" />
              <InputField label="Genre" value={form.genre} onChange={(v) => setForm({ ...form, genre: v })} placeholder="Classical / Bollywood / Lo-Fi" />
            </div>

            <InputField label="Cover Image URL" value={form.cover_url} onChange={(v) => setForm({ ...form, cover_url: v })} placeholder="https://..." />
            <InputField label="Audio File / Stream URL" value={form.audio_url} onChange={(v) => setForm({ ...form, audio_url: v })} placeholder="https://.../track.mp3" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField label="JioSaavn Track ID (optional)" value={form.saavn_id} onChange={(v) => setForm({ ...form, saavn_id: v })} placeholder="e.g. Xyz123" />
              <InputField
                label="Duration (seconds)"
                type="number"
                value={String(form.duration_seconds)}
                onChange={(v) => setForm({ ...form, duration_seconds: Number(v) || 0 })}
                placeholder="210"
              />
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs font-bold text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                  className="accent-pink-500 w-4 h-4"
                />
                Featured on Homepage
              </label>
              <label className="flex items-center gap-2 text-xs font-bold text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_hidden}
                  onChange={(e) => setForm({ ...form, is_hidden: e.target.checked })}
                  className="accent-red-500 w-4 h-4"
                />
                Hidden from Catalog
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-white/5 text-white/70 text-xs font-bold cursor-pointer hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving…' : editingTrack ? 'Update Track' : 'Create Track'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 3. USERS PANEL
// =========================================================================
function UsersPanel() {
  const [users, setUsers] = useState<DbUser[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'user' | 'suspended'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getAdminUsers();
    if (res.success && Array.isArray(res.data)) {
      setUsers(res.data);
    } else {
      setError(res.error || 'Failed to fetch users from Supabase.');
      setUsers([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleToggleTier = async (u: DbUser) => {
    const nextTier: 'free' | 'premium' = u.tier === 'premium' ? 'free' : 'premium';
    setActionLoading(u.id);
    const res = await updateUserTier(u.id, nextTier);
    setActionLoading(null);
    if (res.success) {
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, tier: nextTier } : x)));
    } else {
      alert(res.error || 'Failed to update tier.');
    }
  };

  const handleToggleSuspended = async (u: DbUser) => {
    if (u.email.toLowerCase() === ADMIN_EMAIL) return;
    const next = !u.is_suspended;
    setActionLoading(u.id);
    const res = await updateUserSuspended(u.id, next);
    setActionLoading(null);
    if (res.success) {
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, is_suspended: next } : x)));
    } else {
      alert(res.error || 'Failed to update suspension status.');
    }
  };

  const handleToggleRole = async (u: DbUser) => {
    if (u.email.toLowerCase() === ADMIN_EMAIL) return;
    const nextRole: 'user' | 'admin' = u.role === 'admin' ? 'user' : 'admin';
    setActionLoading(u.id);
    const res = await updateUserRole(u.id, nextRole);
    setActionLoading(null);
    if (res.success) {
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, role: nextRole } : x)));
    } else {
      alert(res.error || 'Failed to update role.');
    }
  };

  const handleDelete = async (u: DbUser) => {
    if (u.email.toLowerCase() === ADMIN_EMAIL) return;
    if (!confirm(`Permanently delete ${u.email} from Supabase?`)) return;
    setActionLoading(u.id);
    const res = await deleteUserRecord(u.id);
    setActionLoading(null);
    if (res.success) {
      setUsers((prev) => prev.filter((x) => x.id !== u.id));
    } else {
      alert(res.error || 'Failed to delete user.');
    }
  };

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q);
    const matchesFilter =
      roleFilter === 'all' ||
      (roleFilter === 'suspended' ? u.is_suspended : u.role === roleFilter);
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-6">
      {error && <ErrorBanner message={error} onRetry={() => void loadUsers()} />}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-black text-white uppercase tracking-wider">Registered Users (public.profiles)</h3>
          <p className="text-[10px] font-bold text-white/40 uppercase mt-0.5">
            Total: {users.length} · Showing: {filtered.length}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10 text-[10px] font-black uppercase">
            {(['all', 'admin', 'user', 'suspended'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  roleFilter === r ? 'bg-pink-500/30 text-pink-200' : 'text-white/40 hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="relative w-56">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              placeholder="Search name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl py-2 pl-9 pr-3 text-xs text-white placeholder-white/30 outline-none focus:border-pink-500/50"
            />
          </div>
          <button onClick={() => void loadUsers()} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 text-white/60 hover:text-white cursor-pointer">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto custom-scrollbar">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[10px] font-black uppercase tracking-wider text-white/40">
              <th className="pb-3 pl-2">User</th>
              <th className="pb-3">Tier</th>
              <th className="pb-3">Role</th>
              <th className="pb-3">Listening</th>
              <th className="pb-3">Playlists</th>
              <th className="pb-3">Joined</th>
              <th className="pb-3 text-right pr-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i}><td colSpan={7} className="py-3"><div className="h-10 bg-white/5 rounded-xl animate-pulse" /></td></tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-white/40 text-xs font-bold uppercase tracking-widest">
                  No users found.
                </td>
              </tr>
            ) : (
              filtered.map((u) => {
                const isSuper = u.email.toLowerCase() === ADMIN_EMAIL;
                return (
                  <tr key={u.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="py-3 pl-2">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full overflow-hidden bg-white/10 shrink-0 relative flex items-center justify-center">
                          {u.avatar_url ? (
                            <Image src={u.avatar_url} alt="" fill sizes="36px" className="object-cover" />
                          ) : (
                            <span className="text-xs font-black text-white/60">{(u.name || u.email || 'U')[0].toUpperCase()}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-white truncate max-w-[150px]">{u.name || 'Listener'}</p>
                            {u.is_suspended && (
                              <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[9px] font-black uppercase">Suspended</span>
                            )}
                          </div>
                          <p className="text-[11px] text-pink-300/80 truncate max-w-[190px]">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3">
                      <button
                        onClick={() => void handleToggleTier(u)}
                        disabled={actionLoading === u.id}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border cursor-pointer disabled:opacity-50 ${
                          u.tier === 'premium'
                            ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                            : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                        }`}
                        title="Click to toggle Free/Premium"
                      >
                        {u.tier === 'premium' && <Crown className="w-3 h-3" />}
                        {u.tier}
                      </button>
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase ${
                        isSuper ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                          : u.role === 'admin' ? 'bg-pink-500/20 text-pink-300 border border-pink-500/30'
                            : 'bg-white/10 text-white/60'
                      }`}>
                        {isSuper ? 'Super Admin' : u.role}
                      </span>
                    </td>
                    <td className="py-3 font-mono text-white/80">{(u.listening_hours ?? 0).toFixed(2)}h</td>
                    <td className="py-3 font-mono text-white/80">{u.playlists_count ?? 0}</td>
                    <td className="py-3 font-mono text-[11px] text-white/40">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3 text-right pr-2">
                      {!isSuper && (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => void handleToggleRole(u)}
                            disabled={actionLoading === u.id}
                            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[9px] font-black uppercase text-white cursor-pointer disabled:opacity-40"
                          >
                            {u.role === 'admin' ? 'Demote' : 'Make Admin'}
                          </button>
                          <button
                            onClick={() => void handleToggleSuspended(u)}
                            disabled={actionLoading === u.id}
                            className={`p-1.5 rounded-lg border cursor-pointer disabled:opacity-40 ${
                              u.is_suspended
                                ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/25'
                                : 'bg-amber-500/10 border-amber-400/25 text-amber-300 hover:bg-amber-500/20'
                            }`}
                            title={u.is_suspended ? 'Restore access' : 'Suspend user'}
                          >
                            {u.is_suspended ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={() => void handleDelete(u)}
                            disabled={actionLoading === u.id}
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-400 cursor-pointer disabled:opacity-40"
                            title="Delete user"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =========================================================================
// 4. ANALYTICS PANEL (Real Aggregated Supabase Metrics)
// =========================================================================
function AnalyticsPanel() {
  const [analytics, setAnalytics] = useState<DbAdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getAdminAnalytics();
    if (res.success && res.data) {
      setAnalytics(res.data);
    } else {
      setError(res.error || 'Could not load analytics.');
      setAnalytics(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const maxPlays = analytics?.popularSongs?.[0]?.plays || 1;

  return (
    <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-purple-400" />
            <span>Live Listening Analytics</span>
          </h3>
          <p className="text-[10px] text-white/40 mt-1">
            Aggregated directly from Supabase public.profiles and public.listening_history.
          </p>
        </div>
        <button onClick={() => void loadAnalytics()} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white cursor-pointer">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadAnalytics()} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Users" value={loading ? null : analytics?.totalUsers ?? '—'} icon={<Users className="w-5 h-5 text-cyan-400" />} subtitle="Registered profiles" />
        <StatCard title="Active Listeners" value={loading ? null : analytics?.activeListeners ?? '—'} icon={<Sparkles className="w-5 h-5 text-pink-400" />} subtitle={`${analytics?.listenersThisWeek ?? 0} in past 7 days`} />
        <StatCard title="Total Plays" value={loading ? null : analytics?.totalPlays ?? '—'} icon={<Activity className="w-5 h-5 text-green-400" />} subtitle={`${analytics?.playsThisWeek ?? 0} in past 7 days`} />
        <StatCard title="Total Hours" value={loading ? null : analytics ? `${analytics.totalListeningHours}h` : '—'} icon={<Clock className="w-5 h-5 text-amber-400" />} subtitle="Logged playback duration" />
      </div>

      <div className="p-5 rounded-2xl bg-black/30 border border-white/5 space-y-4">
        <h4 className="text-xs font-black uppercase tracking-widest text-white/50">Top Played Tracks</h4>
        {loading ? (
          <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-12 bg-white/5 rounded-xl animate-pulse" />)}</div>
        ) : !analytics || analytics.popularSongs.length === 0 ? (
          <div className="py-10 text-center text-white/40 text-xs font-bold uppercase tracking-widest">
            No plays logged yet in listening_history. Stream a track for 10+ seconds to generate live analytics.
          </div>
        ) : (
          <div className="space-y-3">
            {analytics.popularSongs.map((song, idx) => (
              <div key={song.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-center text-xs font-black text-pink-400">#{idx + 1}</span>
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-white/10 shrink-0 relative flex items-center justify-center">
                      {song.image ? (
                        <Image src={song.image} alt={song.name} fill sizes="40px" className="object-cover" />
                      ) : (
                        <Music className="w-4 h-4 text-purple-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{song.name}</p>
                      <p className="text-[10px] text-white/40 truncate">{song.artist}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-black text-pink-300">{song.plays} plays</span>
                    <p className="text-[10px] text-white/40">{Math.round(song.totalSeconds / 60)} min</p>
                  </div>
                </div>
                <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-pink-500 to-cyan-400 rounded-full"
                    style={{ width: `${Math.max(4, Math.round((song.plays / maxPlays) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// =========================================================================
// 5. CONTENT CONTROL PANEL (Homepage Sections/Banners + Curated Playlists)
// =========================================================================
function ContentControlPanel() {
  const [sections, setSections] = useState<DbFeaturedSection[]>([]);
  const [curatedPlaylists, setCuratedPlaylists] = useState<DbPlaylist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newSection, setNewSection] = useState({
    title: '',
    subtitle: '',
    banner_url: '',
    query_or_playlist_id: '',
    item_type: 'playlist' as 'banner' | 'playlist' | 'section',
    position: 0,
  });

  const [newPlaylist, setNewPlaylist] = useState({
    name: '',
    description: '',
    cover_url: '',
  });

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getAdminFeaturedSections();
    if (res.success && res.data) {
      setSections(res.data.sections || []);
      setCuratedPlaylists(res.data.curatedPlaylists || []);
    } else {
      setError(res.error || 'Could not load featured content.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadContent();
  }, [loadContent]);

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSection.title.trim()) return;
    const res = await createFeaturedSection({
      ...newSection,
      position: sections.length,
      is_active: true,
    });
    if (!res.success) {
      alert(res.error || 'Failed to create section.');
      return;
    }
    setNewSection({ title: '', subtitle: '', banner_url: '', query_or_playlist_id: '', item_type: 'playlist', position: 0 });
    await loadContent();
  };

  const handleToggleSection = async (s: DbFeaturedSection) => {
    const res = await updateFeaturedSection(s.id, { is_active: !s.is_active });
    if (res.success) {
      setSections((prev) => prev.map((x) => (x.id === s.id ? { ...x, is_active: !x.is_active } : x)));
    }
  };

  const handleDeleteSection = async (s: DbFeaturedSection) => {
    if (!confirm(`Delete section "${s.title}"?`)) return;
    const res = await deleteFeaturedSection(s.id);
    if (res.success) {
      setSections((prev) => prev.filter((x) => x.id !== s.id));
    }
  };

  const handleAddCuratedPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylist.name.trim()) return;
    const res = await createCuratedPlaylist(newPlaylist);
    if (!res.success) {
      alert(res.error || 'Failed to create curated playlist.');
      return;
    }
    setNewPlaylist({ name: '', description: '', cover_url: '' });
    await loadContent();
  };

  const handleDeleteCuratedPlaylist = async (pl: DbPlaylist) => {
    if (!confirm(`Delete curated playlist "${pl.name}"?`)) return;
    const res = await deleteCuratedPlaylist(pl.id);
    if (res.success) {
      setCuratedPlaylists((prev) => prev.filter((x) => x.id !== pl.id));
    }
  };

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={() => void loadContent()} />}

      {/* Homepage Featured Sections / Banners */}
      <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-5">
        <div>
          <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-4 h-4 text-pink-400" />
            <span>Homepage Sections & Banners (public.featured_sections)</span>
          </h3>
          <p className="text-[10px] text-white/40 mt-1">
            Control which featured banners and discovery playlists appear on the Sargam homepage.
          </p>
        </div>

        <form onSubmit={handleAddSection} className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 rounded-2xl bg-black/30 border border-white/5">
          <InputField label="Title *" value={newSection.title} onChange={(v) => setNewSection({ ...newSection, title: v })} required placeholder="Monsoon Classics" />
          <InputField label="Subtitle" value={newSection.subtitle} onChange={(v) => setNewSection({ ...newSection, subtitle: v })} placeholder="Warm acoustic picks" />
          <InputField label="Search Query / Playlist ID" value={newSection.query_or_playlist_id} onChange={(v) => setNewSection({ ...newSection, query_or_playlist_id: v })} placeholder="Monsoon Hindi" />
          <InputField label="Banner Image URL" value={newSection.banner_url} onChange={(v) => setNewSection({ ...newSection, banner_url: v })} placeholder="https://..." />
          <div>
            <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Type</label>
            <select
              value={newSection.item_type}
              onChange={(e) => setNewSection({ ...newSection, item_type: e.target.value as 'banner' | 'playlist' | 'section' })}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
            >
              <option value="playlist">Featured Playlist Card</option>
              <option value="banner">Hero Banner</option>
              <option value="section">Discovery Section</option>
            </select>
          </div>
          <div className="flex items-end">
            <button type="submit" className="w-full py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs font-black uppercase tracking-wider cursor-pointer hover:opacity-90 flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" /> Add Section
            </button>
          </div>
        </form>

        <div className="space-y-2">
          {loading ? (
            <div className="h-16 bg-white/5 rounded-2xl animate-pulse" />
          ) : sections.length === 0 ? (
            <p className="text-center py-6 text-xs text-white/40 uppercase font-bold">No featured sections configured yet.</p>
          ) : (
            sections.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-white/[0.02] border border-white/5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-16 h-11 rounded-lg overflow-hidden bg-white/10 shrink-0 relative flex items-center justify-center">
                    {s.banner_url ? (
                      <Image src={s.banner_url} alt={s.title} fill sizes="64px" className="object-cover" />
                    ) : (
                      <Layers className="w-4 h-4 text-pink-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{s.title}</p>
                    <p className="text-[10px] text-white/40 truncate">
                      {s.item_type} {s.query_or_playlist_id ? `• ${s.query_or_playlist_id}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => void handleToggleSection(s)}
                    className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase border cursor-pointer ${
                      s.is_active ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-white/5 border-white/10 text-white/40'
                    }`}
                  >
                    {s.is_active ? 'Active' : 'Inactive'}
                  </button>
                  <button onClick={() => void handleDeleteSection(s)} className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-400 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Curated Playlists */}
      <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-5">
        <div>
          <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <ListMusic className="w-4 h-4 text-cyan-400" />
            <span>Curated Playlists (public.playlists where is_curated = true)</span>
          </h3>
        </div>

        <form onSubmit={handleAddCuratedPlaylist} className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 rounded-2xl bg-black/30 border border-white/5">
          <InputField label="Playlist Name *" value={newPlaylist.name} onChange={(v) => setNewPlaylist({ ...newPlaylist, name: v })} required placeholder="Late Night Raags" />
          <InputField label="Description" value={newPlaylist.description} onChange={(v) => setNewPlaylist({ ...newPlaylist, description: v })} placeholder="Curated calm melodies" />
          <InputField label="Cover Image URL" value={newPlaylist.cover_url} onChange={(v) => setNewPlaylist({ ...newPlaylist, cover_url: v })} placeholder="https://..." />
          <div className="flex items-end">
            <button type="submit" className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 text-white text-xs font-black uppercase tracking-wider cursor-pointer hover:opacity-90 flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" /> Create Playlist
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {curatedPlaylists.map((pl) => (
            <div key={pl.id} className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl overflow-hidden bg-white/10 shrink-0 relative flex items-center justify-center">
                  {pl.cover_url ? (
                    <Image src={pl.cover_url} alt={pl.name} fill sizes="44px" className="object-cover" />
                  ) : (
                    <ListMusic className="w-5 h-5 text-cyan-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{pl.name}</p>
                  <p className="text-[10px] text-white/40 truncate">{pl.playlist_tracks?.length || 0} tracks</p>
                </div>
              </div>
              <button onClick={() => void handleDeleteCuratedPlaylist(pl)} className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-400 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          {curatedPlaylists.length === 0 && !loading && (
            <p className="col-span-full text-center py-6 text-xs text-white/40 uppercase font-bold">No curated playlists yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// SHARED UI HELPERS
// =========================================================================
function StatCard({ title, value, icon, subtitle }: { title: string; value: React.ReactNode; icon: React.ReactNode; subtitle?: string }) {
  return (
    <div className="p-5 rounded-3xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition-all flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-white/40">{title}</span>
        {icon}
      </div>
      <div>
        <span className="text-3xl font-black text-white tracking-tight">
          {value === null ? <span className="inline-block w-16 h-8 bg-white/10 rounded-lg animate-pulse" /> : value}
        </span>
        {subtitle && <p className="text-[10px] font-medium text-white/30 mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}

function ErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-bold flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{message}</span>
      </div>
      <button onClick={onRetry} className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 rounded-xl text-[10px] font-black uppercase cursor-pointer shrink-0">
        Retry
      </button>
    </div>
  );
}

function InputField({
  label,
  value,
  onChange,
  placeholder,
  required,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <div>
      <label className="text-[10px] font-black uppercase text-white/50 block mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/30 outline-none focus:border-pink-500/50"
      />
    </div>
  );
}

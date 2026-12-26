'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { Search, X, Menu, Play, Clock, TrendingUp, Loader2, User } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useAudio, normalizeTrack, type CanonicalTrack } from '@/context/AudioContext';
import { SafeCoverImage } from '@/components/SafeCoverImage';

const RECENT_SEARCHES_KEY = 'sargam_recent_searches';
const DEFAULT_TRENDING_TAGS = ['Global Top 50', 'Bollywood Hits', 'Punjabi Vibes', 'Arijit Singh', 'Lo-Fi Beats'];

interface TopHeaderProps {
  setMenuOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  handleSearch: (q: string) => void;
  setActiveTab: (tab: string) => void;
  onSelectTrack?: (track: CanonicalTrack, queue?: CanonicalTrack[]) => void;
}

export const TopHeader = React.memo(function TopHeader({
  setMenuOpen,
  searchQuery,
  setSearchQuery,
  handleSearch,
  setActiveTab,
  onSelectTrack,
}: TopHeaderProps) {
  const { user, userProfile } = useAuth();
  const { playSong, setIsPlayerExpanded } = useAudio();
  const currentUser =
    userProfile?.name?.split(' ')[0] ||
    user?.displayName?.split(' ')[0] ||
    user?.email?.split('@')[0] ||
    'Listener';

  const [searchFocused, setSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [trendingTags, setTrendingTags] = useState<string[]>(DEFAULT_TRENDING_TAGS);
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const [suggestions, setSuggestions] = useState<CanonicalTrack[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Hydrate persisted recent searches from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.filter((s): s is string => typeof s === 'string').slice(0, 6));
        }
      }
    } catch {}
  }, []);

  // Dynamically hydrate trending suggestions from /api/songs?query=@trending
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/songs?query=@trending&limit=10', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const items = Array.isArray(data?.results) ? data.results : [];
        const dynamicNames = items
          .map((t: { title?: string; name?: string }) => String(t?.title || t?.name || '').trim())
          .filter(Boolean)
          .slice(0, 5);
        if (dynamicNames.length > 0) {
          setTrendingTags(dynamicNames);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const persistRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  // Sync if external searchQuery changes (e.g. Quick Vibe chip)
  useEffect(() => {
    setLocalQuery(searchQuery);
  }, [searchQuery]);

  // Debounced live autocomplete fetch (260ms) with AbortController cancellation
  useEffect(() => {
    const trimmed = localQuery.trim();

    if (trimmed.length < 2) {
      abortRef.current?.abort();
      setSuggestions([]);
      setIsLoadingSuggestions(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoadingSuggestions(true);

      try {
        const res = await fetch(`/api/songs?query=${encodeURIComponent(trimmed)}&limit=12`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          if (!controller.signal.aborted) setSuggestions([]);
          return;
        }
        const data = await res.json();
        if (controller.signal.aborted) return;

        const rawList = [
          ...(Array.isArray(data?.results) ? data.results : []),
          ...(Array.isArray(data?.moreResults) ? data.moreResults : []),
        ];

        const seen = new Set<string>();
        const normalized: CanonicalTrack[] = [];
        for (const item of rawList) {
          const track = normalizeTrack(item);
          if (!track || seen.has(track.id)) continue;
          seen.add(track.id);
          normalized.push(track);
          if (normalized.length >= 8) break;
        }
        setSuggestions(normalized);
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingSuggestions(false);
        }
      }
    }, 260);

    return () => {
      window.clearTimeout(timer);
    };
  }, [localQuery]);

  // Cleanup any in-flight request on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Debounced full-page search trigger (300ms)
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (localQuery !== searchQuery) {
        setSearchQuery(localQuery);
        handleSearch(localQuery.trim() ? localQuery : '');
      }
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [localQuery, searchQuery, setSearchQuery, handleSearch]);

  // Close dropdown on outside click, Escape key, or page scroll
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setSearchFocused(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSearchFocused(false);
      }
    }
    function handleScroll(event: Event) {
      // Allow scrolling inside the dropdown itself without closing it
      if (dropdownRef.current && event.target instanceof Node && dropdownRef.current.contains(event.target)) {
        return;
      }
      setSearchFocused(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, []);

  const handleSelectQuery = useCallback(
    (term: string) => {
      const clean = term.trim();
      if (!clean) return;
      setLocalQuery(clean);
      setSearchQuery(clean);
      setActiveTab('search');
      persistRecentSearch(clean);
      handleSearch(clean);
      setSearchFocused(false);
    },
    [setSearchQuery, setActiveTab, persistRecentSearch, handleSearch]
  );

  const handleSelectTrackSuggestion = useCallback(
    (track: CanonicalTrack) => {
      // Strictly bind to the exact normalized track object
      persistRecentSearch(track.title);
      setSearchFocused(false);
      if (onSelectTrack) {
        onSelectTrack(track, suggestions);
      } else {
        setIsPlayerExpanded(true);
        playSong(track, suggestions);
      }
    },
    [persistRecentSearch, onSelectTrack, suggestions, playSong, setIsPlayerExpanded]
  );

  const hasQuery = localQuery.trim().length >= 2;

  return (
    <div className="w-full flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 mb-6 sm:mb-10 pt-2 sm:pt-4 px-1 md:px-0 relative z-40">
      {/* Mobile Top Bar (Greeting & Hamburger) */}
      <div className="flex items-center justify-between lg:hidden w-full bg-[#09060e]/95 backdrop-blur-md px-4 py-3 pt-safe fixed top-0 left-0 right-0 z-40 border-b border-white/5 shadow-md">
        <div className="flex items-center gap-1.5 min-w-0 pr-2">
          <span className="text-white text-base sm:text-lg font-medium tracking-tight shrink-0">Good Evening,</span>
          <span className="font-extrabold text-base sm:text-lg text-transparent bg-clip-text bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] truncate">{currentUser}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Link
            href="/profile"
            aria-label="Profile"
            title="Profile"
            className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#EC4899] to-[#8B5CF6] flex items-center justify-center overflow-hidden border border-white/15 shrink-0 active:scale-90 transition-transform"
          >
            {userProfile?.photoURL || user?.photoURL ? (
              <img src={userProfile?.photoURL || user?.photoURL || ''} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <User className="w-4 h-4 text-white" />
            )}
          </Link>
          <button
            onClick={() => setMenuOpen(true)}
            className="p-2 -mr-1 text-white/80 hover:text-white active:scale-90 transition-transform min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* Desktop Greeting */}
      <div className="hidden lg:flex items-center gap-2">
        <h2 className="text-3xl font-bold tracking-tight text-white">Good Evening,</h2>
        <h2 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-[#EC4899] to-[#8B5CF6]">{currentUser}</h2>
      </div>

      {/* Desktop Search + Profile Wrapper */}
      <div className="flex items-center gap-3 w-full lg:w-auto mt-14 sm:mt-16 lg:mt-0 z-40">
        {/* Search Bar & Autocomplete Dropdown (strictly z-40 < mini-player z-50) */}
        <div
          ref={searchContainerRef}
          className="relative flex-1 lg:w-[420px] z-40"
        >
        <div
          className={cn(
            'w-full flex items-center bg-white/5 border p-1 rounded-xl sm:rounded-2xl transition-colors duration-200',
            searchFocused
              ? 'border-[#8B5CF6]/60 bg-white/10'
              : 'border-white/10 hover:border-white/20 hover:bg-white/10'
          )}
        >
          <Search
            className={cn(
              'ml-3 sm:ml-4 w-4 h-4 sm:w-5 sm:h-5 transition-colors shrink-0',
              searchFocused ? 'text-[#8B5CF6]' : 'text-white/40'
            )}
          />
          <input
            type="text"
            value={localQuery}
            onChange={(e) => {
              setLocalQuery(e.target.value);
              setSearchFocused(true);
              setActiveTab('search');
            }}
            onFocus={() => {
              setSearchFocused(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && localQuery.trim()) {
                handleSelectQuery(localQuery);
              }
            }}
            placeholder="Search songs, artists, albums..."
            autoComplete="off"
            className="w-full bg-transparent border-none outline-none py-2.5 sm:py-3 px-3 sm:px-4 text-xs sm:text-sm font-medium text-white placeholder-white/35"
          />
          {isLoadingSuggestions && (
            <Loader2 className="w-4 h-4 text-[#EC4899] animate-spin mr-1 shrink-0" />
          )}
          {localQuery && (
            <button
              onClick={() => {
                abortRef.current?.abort();
                setLocalQuery('');
                setSearchQuery('');
                setSuggestions([]);
                handleSearch('');
              }}
              className="p-2 mr-1 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors shrink-0 min-w-[32px] min-h-[32px] flex items-center justify-center"
              aria-label="Clear search query"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Autocomplete Dropdown (positioned outside overflow-hidden parents, z-40 below mini-player z-50) */}
        <AnimatePresence>
          {searchFocused && (
            <motion.div
              ref={dropdownRef}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.16 }}
              className="absolute top-full left-0 right-0 mt-2 p-3 rounded-2xl bg-[#14101d] border border-white/15 shadow-2xl max-h-[60vh] overflow-y-auto custom-scrollbar z-40"
            >
              {hasQuery ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-2 pb-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">
                      {isLoadingSuggestions ? 'Searching...' : 'Suggestions'}
                    </p>
                    <button
                      onClick={() => handleSelectQuery(localQuery)}
                      className="text-[10px] font-bold text-[#EC4899] hover:text-white transition-colors"
                    >
                      See all results
                    </button>
                  </div>

                  {suggestions.length > 0 ? (
                    suggestions.map((track) => (
                      <button
                        key={`sug-${track.id}`}
                        type="button"
                        onClick={() => handleSelectTrackSuggestion(track)}
                        className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/10 transition-colors text-left group"
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#1e1829] shrink-0 relative border border-white/10">
                          <SafeCoverImage src={track.coverUrl} videoId={track.videoId} alt={track.title} />
                          <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Play className="w-3.5 h-3.5 text-white fill-current ml-0.5" />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-white truncate">{track.title}</p>
                          <p className="text-[11px] text-white/50 truncate">{track.artist}</p>
                        </div>
                      </button>
                    ))
                  ) : !isLoadingSuggestions ? (
                    <p className="text-xs text-white/40 px-2 py-3 text-center">
                      No instant matches for &ldquo;{localQuery.trim()}&rdquo;
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Recent Searches */}
                  {recentSearches.length > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2 flex items-center gap-1.5 px-1">
                        <Clock className="w-3 h-3" /> Recent Searches
                      </p>
                      <div className="space-y-0.5">
                        {recentSearches.map((item) => (
                          <div key={item} className="flex items-center justify-between group">
                            <button
                              type="button"
                              onClick={() => handleSelectQuery(item)}
                              className="flex-1 text-left px-3 py-2 text-xs sm:text-sm font-medium rounded-xl text-white/75 hover:text-white hover:bg-white/5 transition-colors truncate"
                            >
                              {item}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRecentSearch(item)}
                              className="opacity-60 group-hover:opacity-100 p-2 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors shrink-0"
                              aria-label="Remove recent search"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Dynamic Trending Suggestions */}
                  <div className={cn(recentSearches.length > 0 && 'pt-3 border-t border-white/10')}>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2 flex items-center gap-1.5 px-1">
                      <TrendingUp className="w-3 h-3 text-[#EC4899]" /> Trending
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {trendingTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleSelectQuery(tag)}
                          className="px-2.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 hover:border-[#8B5CF6]/40 text-[11px] text-white/80 hover:text-white transition-colors"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        </div>

        {/* Desktop Profile Avatar Link */}
        <Link
          href="/profile"
          aria-label="Profile"
          title="Profile"
          className="hidden lg:flex w-11 h-11 rounded-full bg-gradient-to-tr from-[#EC4899] to-[#8B5CF6] items-center justify-center overflow-hidden border border-white/15 shrink-0 hover:scale-105 active:scale-95 transition-transform shadow-md"
        >
          {userProfile?.photoURL || user?.photoURL ? (
            <img src={userProfile?.photoURL || user?.photoURL || ''} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            <User className="w-5 h-5 text-white" />
          )}
        </Link>
      </div>
    </div>
  );
});

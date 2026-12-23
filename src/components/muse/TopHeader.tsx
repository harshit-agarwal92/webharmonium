'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Menu } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';

interface TopHeaderProps {
  setMenuOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  handleSearch: (q: string) => void;
  setActiveTab: (tab: string) => void;
}

export const TopHeader = React.memo(function TopHeader({
  setMenuOpen,
  searchQuery,
  setSearchQuery,
  handleSearch,
  setActiveTab
}: TopHeaderProps) {
  const { user, userProfile } = useAuth();
  const currentUser = userProfile?.name?.split(' ')[0] || user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Vibe Master';

  const [searchFocused, setSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(['Late Night Drive', 'Synthwave', 'Arijit Singh']);
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Sync if external searchQuery changes (e.g. from trending tags)
  useEffect(() => {
    setLocalQuery(searchQuery);
  }, [searchQuery]);

  // Debounce search typing
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (localQuery !== searchQuery) {
        setSearchQuery(localQuery);
        if (localQuery.trim()) {
          handleSearch(localQuery);
        } else {
          handleSearch('');
        }
      }
    }, 500);
    return () => clearTimeout(timeout);
  }, [localQuery, searchQuery, setSearchQuery, handleSearch]);

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="w-full flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 mb-6 sm:mb-10 pt-2 sm:pt-4 px-1 md:px-0 relative z-40">
      {/* Mobile Top Bar (Greeting & Hamburger) */}
      <div className="flex items-center justify-between lg:hidden w-full bg-[#050505]/95 backdrop-blur-md px-4 py-3 pt-safe fixed top-0 left-0 right-0 z-40 border-b border-white/5 shadow-md">
        <div className="flex items-center gap-1.5 min-w-0 pr-2">
          <span className="text-white text-base sm:text-lg font-medium tracking-tight shrink-0">Good Evening,</span>
          <span className="font-extrabold text-base sm:text-lg text-transparent bg-clip-text bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] truncate">{currentUser}</span>
        </div>
        <button 
          onClick={() => setMenuOpen(true)}
          className="p-2 -mr-1 text-white/80 hover:text-white active:scale-90 transition-transform min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Desktop Greeting */}
      <div className="hidden lg:flex items-center gap-2">
        <h2 className="text-3xl font-bold tracking-tight text-white">Good Evening,</h2>
        <h2 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-[#EC4899] to-[#8B5CF6]">{currentUser}</h2>
      </div>

      {/* Premium Search Bar */}
      <div 
        ref={searchContainerRef}
        className="relative w-full lg:w-[450px] mt-14 sm:mt-16 lg:mt-0 z-50"
      >
        <div className={cn(
          "w-full flex items-center bg-white/5 backdrop-blur-md border p-1 rounded-xl sm:rounded-2xl transition-all duration-300",
          searchFocused ? "border-[#8B5CF6]/50 shadow-[0_0_30px_rgba(139,92,246,0.15)] bg-white/10" : "border-white/10 hover:border-white/20 hover:bg-white/10"
        )}>
          <Search className={cn("ml-3 sm:ml-4 w-4 h-4 sm:w-5 sm:h-5 transition-colors shrink-0", searchFocused ? "text-[#8B5CF6]" : "text-white/40")} />
          <input 
            type="text"
            value={localQuery}
            onChange={(e) => {
              setLocalQuery(e.target.value);
              setActiveTab('search');
            }}
            onFocus={() => {
              setSearchFocused(true);
              setActiveTab('search');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && localQuery.trim()) {
                setSearchQuery(localQuery);
                handleSearch(localQuery);
                if (!recentSearches.includes(localQuery)) {
                  setRecentSearches(prev => [localQuery, ...prev.slice(0, 4)]);
                }
                setSearchFocused(false);
              }
            }}
            placeholder="Search artists, songs, playlists..."
            className="w-full bg-transparent border-none outline-none py-2.5 sm:py-3 px-3 sm:px-4 text-xs sm:text-sm font-medium text-white placeholder-white/30"
          />
          {localQuery && (
            <button 
              onClick={() => { setLocalQuery(''); setSearchQuery(''); handleSearch(''); }} 
              className="p-2 mr-1 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-all shrink-0 min-w-[32px] min-h-[32px] flex items-center justify-center"
              aria-label="Clear search query"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Search Dropdown */}
        <AnimatePresence>
          {searchFocused && (
            <motion.div 
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="absolute top-full left-0 right-0 mt-2 sm:mt-3 p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-[#121212]/95 backdrop-blur-md border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden max-h-[60vh] overflow-y-auto custom-scrollbar"
            >
              <div className="space-y-3 sm:space-y-4">
                {/* Recent Searches */}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2">Recent Searches</p>
                  <div className="space-y-1">
                    {recentSearches.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between group">
                        <button
                          onClick={() => {
                            setSearchQuery(item);
                            handleSearch(item);
                            setSearchFocused(false);
                          }}
                          className="flex-1 text-left px-3 py-2 text-xs sm:text-sm font-medium rounded-xl text-white/70 hover:text-white hover:bg-white/5 transition-colors truncate"
                        >
                          {item}
                        </button>
                        <button
                          onClick={() => setRecentSearches(prev => prev.filter(x => x !== item))}
                          className="opacity-70 group-hover:opacity-100 p-2 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-all shrink-0"
                          aria-label="Remove recent search"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Trending Tags */}
                <div className="pt-2.5 sm:pt-3 border-t border-white/5">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2 flex items-center gap-2">
                    Trending
                    <span className="w-1.5 h-1.5 rounded-full bg-pink-500 animate-pulse" />
                  </p>
                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    {['Global Top 50', 'Bollywood Hits', 'Punjabi Vibes', 'Romantic Melodies', 'Lo-Fi Beats'].map((tag, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setSearchQuery(tag);
                          handleSearch(tag);
                          setSearchFocused(false);
                        }}
                        className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/5 hover:border-[#8B5CF6]/30 text-[11px] sm:text-xs text-white/70 hover:text-white transition-all active:scale-95"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});

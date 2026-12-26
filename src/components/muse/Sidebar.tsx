'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import {
  Home, Compass, Search, Heart, FolderHeart, Download,
  Monitor, LogIn, User, Disc, ChevronRight, X
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { triggerInstallModal } from '@/components/InstallPromptModal';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  setShowAuthModal: (show: boolean) => void;
  setShowInstallModal: (show: boolean) => void;
  favoritesCount: number;
  downloadsCount: number;
}

export const Sidebar = React.memo(function Sidebar({
  activeTab,
  setActiveTab,
  menuOpen,
  setMenuOpen,
  setShowAuthModal,
  setShowInstallModal,
  favoritesCount,
  downloadsCount
}: SidebarProps) {
  const { user, isAdmin, logout } = useAuth();
  const { isAppInstalled } = useInstallPrompt();
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  return (
    <>
      {/* MOBILE BACKDROP */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMenuOpen(false)}
            className="lg:hidden fixed inset-0 bg-black/85 backdrop-blur-sm z-50"
          />
        )}
      </AnimatePresence>

      <aside className={cn(
        "w-[280px] max-w-[85vw] lg:w-[260px] shrink-0 bg-[#0d0914] border-r border-white/[0.06] p-5 sm:p-6 flex flex-col h-dvh fixed lg:sticky left-0 top-0 z-50 transition-transform duration-300 ease-in-out select-none overflow-hidden pt-safe pb-safe",
        menuOpen ? "translate-x-0 shadow-[20px_0_50px_rgba(0,0,0,0.8)]" : "-translate-x-full lg:translate-x-0"
      )}>
        {/* Logo / Brand (fixed header) */}
        <div className="flex items-center justify-between mb-6 shrink-0">
          <Link href="/" className="flex items-center gap-3 group active:scale-95 transition-all">
            <div className="w-10 h-10 bg-gradient-to-tr from-[#EC4899] via-[#8B5CF6] to-[#00F0FF] rounded-[14px] flex items-center justify-center shadow-[0_0_25px_rgba(236,72,153,0.4)] group-hover:shadow-[0_0_35px_rgba(0,240,255,0.6)] transition-all">
              <Disc className="w-6 h-6 text-white animate-[spin_8s_linear_infinite]" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <h1 className="text-2xl font-black tracking-tight text-white">Sargam.</h1>
              {/* Brand Equalizer Motif */}
              <div className="flex items-end gap-0.5 h-3">
                <span className="w-0.5 bg-[#EC4899] animate-[bounce_1s_infinite_100ms] h-full" />
                <span className="w-0.5 bg-[#8B5CF6] animate-[bounce_1s_infinite_300ms] h-2/3" />
                <span className="w-0.5 bg-[#00F0FF] animate-[bounce_1s_infinite_200ms] h-4/5" />
              </div>
            </div>
          </Link>

          <button
            onClick={() => setMenuOpen(false)}
            className="lg:hidden p-2 rounded-lg text-white/50 hover:text-white active:scale-90 transition-all min-w-[38px] min-h-[38px] flex items-center justify-center"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Navigation (never overlaps pinned footer) */}
        <div className="flex-1 overflow-y-auto min-h-0 custom-scrollbar pr-1 space-y-6 sm:space-y-8 pb-4">
          <div>
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-white/30 mb-3 sm:mb-4 px-2">Discover</p>
            <nav className="space-y-1 sm:space-y-1.5">
              <SidebarBtn icon={<Home className="w-5 h-5" />} label="Home" active={activeTab === 'home'} onClick={() => { setActiveTab('home'); setMenuOpen(false); }} />
              <SidebarBtn icon={<Compass className="w-5 h-5" />} label="Explore" active={activeTab === 'explore'} onClick={() => { setActiveTab('explore'); setMenuOpen(false); }} />
              <SidebarBtn icon={<Search className="w-5 h-5" />} label="Search" active={activeTab === 'search'} onClick={() => { setActiveTab('search'); setMenuOpen(false); }} />
              <SidebarBtn icon={<Disc className="w-5 h-5" />} label="Moods & Genres" active={activeTab === 'genres'} onClick={() => { setActiveTab('genres'); setMenuOpen(false); }} />
              {isAdmin && (
                <Link href="/admin" onClick={() => setMenuOpen(false)} className="w-full flex items-center gap-3 py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl sm:rounded-2xl font-bold text-xs sm:text-sm text-pink-400 bg-pink-500/10 border border-pink-500/20 hover:bg-pink-500/20 active:scale-[0.98] transition-all">
                  <User className="w-5 h-5 text-pink-400" />
                  <span>Admin Dashboard</span>
                </Link>
              )}
            </nav>
          </div>

          <div>
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-white/30 mb-3 sm:mb-4 px-2">Library</p>
            <nav className="space-y-1 sm:space-y-1.5">
              <SidebarBtn icon={<Heart className="w-5 h-5 text-[#EC4899]" />} label="Liked Songs" active={activeTab === 'liked'} onClick={() => { setActiveTab('liked'); setMenuOpen(false); }} />
              <SidebarBtn icon={<FolderHeart className="w-5 h-5" />} label="Playlists" active={activeTab === 'playlists'} onClick={() => { setActiveTab('playlists'); setMenuOpen(false); }} />
              <SidebarBtn icon={<Heart className="w-5 h-5" />} label="Favorites" active={activeTab === 'favorites'} count={favoritesCount} onClick={() => { setActiveTab('favorites'); setMenuOpen(false); }} />
              <SidebarBtn icon={<Download className="w-5 h-5" />} label="Downloads" active={activeTab === 'downloads'} count={downloadsCount} onClick={() => { setActiveTab('downloads'); setMenuOpen(false); }} />
            </nav>
          </div>
        </div>

        {/* Pinned Footer Actions (always visible for all users) */}
        <div className="mt-auto shrink-0 border-t border-white/10 pt-3 space-y-2.5">
          {/* Show Download APK / Install App ONLY in browser (hidden inside installed APK / TWA / standalone PWA) */}
          {!isAppInstalled && (
            <>
              {/* Android mobile: Direct APK download */}
              <a
                href="https://github.com/harshit-agarwal92/webharmonium/releases/download/v1.0.0/Sargam.apk"
                download="Sargam.apk"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="flex lg:hidden w-full py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl items-center justify-center gap-2 text-xs font-bold text-white bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] shadow-md active:scale-95 transition-all duration-300 min-h-[42px]"
              >
                <Monitor className="w-4 h-4 text-white" />
                Download APK
              </a>

              {/* Desktop / iOS: Keep PWA Install option intact */}
              <button
                onClick={() => { setShowInstallModal(false); triggerInstallModal(); setMenuOpen(false); }}
                className="hidden lg:flex w-full py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl items-center justify-center gap-2 text-xs font-bold text-white bg-gradient-to-r from-white/5 to-white/5 hover:from-[#EC4899]/20 hover:to-[#8B5CF6]/20 border border-white/5 hover:border-[#8B5CF6]/40 active:scale-95 transition-all duration-300 min-h-[42px]"
              >
                <Monitor className="w-4 h-4 text-[#8B5CF6]" />
                Install App
              </button>
            </>
          )}

          {/* Always-visible Profile link/card for guests, users, and admins */}
          {!user ? (
            <div className="space-y-2">
              <Link
                href="/profile"
                onClick={() => setMenuOpen(false)}
                className="w-full py-2.5 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold text-white flex items-center gap-2.5 transition-colors min-h-[42px]"
              >
                <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4 text-white/70" />
                </div>
                <span className="truncate">Profile</span>
              </Link>
              <button
                onClick={() => { setShowAuthModal(true); setMenuOpen(false); }}
                className="w-full py-3 px-4 bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-[0_0_20px_rgba(139,92,246,0.3)] hover:shadow-[0_0_30px_rgba(236,72,153,0.5)] active:scale-95 transition-all duration-300 min-h-[42px]"
              >
                Sign In
              </button>
            </div>
          ) : (
            <div className="relative">
              <div className="w-full py-2 px-2.5 bg-[#15101f] border border-white/10 rounded-xl text-xs font-bold text-white flex items-center justify-between gap-2 min-h-[44px]">
                <Link
                  href="/profile"
                  onClick={() => { setShowUserDropdown(false); setMenuOpen(false); }}
                  className="flex items-center gap-2.5 flex-1 min-w-0 hover:opacity-90 transition-opacity"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#EC4899] to-[#8B5CF6] flex items-center justify-center shrink-0 overflow-hidden">
                    {user.photoURL ? (
                      <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="block truncate leading-tight">{user.displayName || user.email?.split('@')[0]}</span>
                    <span className="block text-[10px] font-medium text-white/45 leading-tight">View Profile</span>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setShowUserDropdown(!showUserDropdown)}
                  aria-label="Account menu"
                  className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition-colors shrink-0"
                >
                  <ChevronRight className={cn("w-4 h-4 transition-transform", showUserDropdown && "rotate-90")} />
                </button>
              </div>

              <AnimatePresence>
                {showUserDropdown && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute bottom-full left-0 right-0 mb-2 p-2 bg-[#111] border border-white/10 rounded-xl shadow-2xl z-50"
                  >
                    <Link href="/profile" onClick={() => { setShowUserDropdown(false); setMenuOpen(false); }} className="w-full text-left px-3 py-2 text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors flex items-center gap-2">Profile</Link>
                    {isAdmin && (
                      <Link href="/admin" onClick={() => { setShowUserDropdown(false); setMenuOpen(false); }} className="block w-full text-left px-3 py-2 text-xs font-medium text-pink-400 hover:bg-pink-500/10 rounded-lg transition-colors">Admin Dashboard</Link>
                    )}
                    <div className="h-[1px] bg-white/10 my-1"></div>
                    <button onClick={() => { logout(); setShowUserDropdown(false); setMenuOpen(false); }} className="w-full text-left px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">Log out</button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </aside>
    </>
  );
});

const SidebarBtn = React.memo(function SidebarBtn({ icon, label, active, count, onClick }: { icon: React.ReactNode; label: string; active: boolean; count?: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center justify-between py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl sm:rounded-2xl font-bold text-xs sm:text-sm transition-all duration-200 group active:scale-[0.98]",
        active
          ? "bg-gradient-to-r from-[#EC4899]/20 via-[#8B5CF6]/15 to-transparent text-white border-l-4 border-[#EC4899] shadow-[0_0_20px_rgba(236,72,153,0.25)]"
          : "text-white/50 hover:text-white hover:bg-white/5 border-l-4 border-transparent"
      )}
    >
      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className={cn(
          "transition-transform duration-200 group-hover:scale-110 shrink-0",
          active ? "text-[#EC4899]" : "text-white/40 group-hover:text-white"
        )}>
          {icon}
        </div>
        <span className="tracking-tight">{label}</span>
      </div>

      {count !== undefined && count > 0 && (
        <span className={cn(
          "text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full font-bold",
          active ? "bg-[#8B5CF6] text-white" : "bg-white/10 text-white/60 group-hover:bg-white/20"
        )}>
          {count}
        </span>
      )}
    </button>
  );
});

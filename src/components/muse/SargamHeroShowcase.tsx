'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, Heart, Sparkles, Music2, ArrowRight, ListPlus, Download } from 'lucide-react';
import { SafeCoverImage } from '@/components/SafeCoverImage';
import { FeaturedPlaylistCard } from '@/components/muse/FeaturedPlaylistCard';
import { usePlaylistPicker } from '@/context/PlaylistPickerContext';
import { cn } from '@/lib/utils';

interface SargamHeroShowcaseProps {
  heroTrack: any | null;
  playlists: any[];
  chartTracks: any[];
  currentTrackId?: string | null;
  isPlaying: boolean;
  favorites: any[];
  onPlayTrack: (song: any, queue?: any[]) => void;
  onToggleFavorite: (song: any, e: React.MouseEvent) => void;
  onQuickSearch: (query: string) => void;
  onOpenHarmonium: () => void;
}

const APK_DOWNLOAD_URL =
  'https://github.com/harshit-agarwal92/webharmonium/releases/latest/download/SARGAM.apk';

const MOOD_CHIPS = [
  'AUR',
  'Arijit Singh',
  'Bollywood Hits',
  'Lo-Fi Chill',
  'Punjabi Vibes',
  'Classical',
];

export const SargamHeroShowcase = React.memo(function SargamHeroShowcase({
  heroTrack,
  playlists,
  chartTracks,
  currentTrackId,
  isPlaying,
  favorites,
  onPlayTrack,
  onToggleFavorite,
  onQuickSearch,
  onOpenHarmonium,
}: SargamHeroShowcaseProps) {
  const { openPlaylistPicker } = usePlaylistPicker();
  const heroTitle = heroTrack?.title || heroTrack?.name || 'Discover Your Sound';
  const heroArtist = heroTrack?.artist || 'Stream live music & play the virtual harmonium';
  const heroCover = heroTrack?.coverUrl || heroTrack?.image || '';
  const isHeroActive = Boolean(heroTrack?.id && currentTrackId === heroTrack.id);

  return (
    <div className="space-y-8 sm:space-y-10 mb-10 sm:mb-14">
      {/* HYBRID HERO BANNER — Ref Image 2 editorial layout + Ref Image 1 magenta/violet glow */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative rounded-[28px] overflow-hidden border border-white/10 bg-[#120e19] shadow-[0_24px_60px_rgba(0,0,0,0.55)] min-h-[250px] sm:min-h-[290px] flex items-center"
      >
        {/* Magenta / Violet Radial Ambient Glow (Ref Image 1) */}
        <div className="pointer-events-none absolute -top-24 -left-16 w-[440px] h-[340px] rounded-full bg-[#EC4899]/25 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 w-[380px] h-[300px] rounded-full bg-[#7C3AED]/25 blur-[110px]" />

        {/* Right-side bleeding artwork (Ref Image 2) */}
        {heroCover && (
          <div className="pointer-events-none absolute inset-y-0 right-0 w-full sm:w-[58%] md:w-[52%] overflow-hidden">
            <SafeCoverImage
              src={heroCover}
              alt={heroTitle}
              loading="eager"
              className="opacity-55 sm:opacity-80 scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#120e19] via-[#120e19]/80 sm:via-[#120e19]/55 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#120e19] via-transparent to-[#120e19]/30" />
          </div>
        )}

        {/* Left Content */}
        <div className="relative z-10 p-6 sm:p-8 md:p-10 max-w-xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[10px] font-black uppercase tracking-[0.2em] text-white/90">
            <Sparkles className="w-3 h-3 text-[#EC4899]" />
            <span>Trending Now · Sargam</span>
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-white leading-[1.08] line-clamp-2 drop-shadow-md">
              {heroTitle}
            </h1>
            <p className="text-xs sm:text-sm text-white/65 font-medium mt-2 truncate">
              {heroArtist}
              {heroTrack?.album && heroTrack.album !== 'Single' ? ` • ${heroTrack.album}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={() => heroTrack && onPlayTrack(heroTrack, chartTracks.length > 0 ? chartTracks : [heroTrack])}
              disabled={!heroTrack}
              className="inline-flex items-center gap-3 pl-5 pr-2 py-2 rounded-full bg-white text-black font-black text-xs sm:text-sm hover:scale-[1.03] active:scale-95 transition-all shadow-[0_10px_30px_rgba(255,255,255,0.2)] disabled:opacity-50 cursor-pointer"
            >
              <span>{isHeroActive && isPlaying ? 'Playing' : 'Play now'}</span>
              <span className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center">
                {isHeroActive && isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </span>
            </button>

            <button
              onClick={onOpenHarmonium}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-white font-bold text-xs sm:text-sm backdrop-blur-md transition-all cursor-pointer"
            >
              <Music2 className="w-4 h-4 text-[#EC4899]" />
              <span>Play Harmonium</span>
            </button>

            <a
              href={APK_DOWNLOAD_URL}
              download="SARGAM.apk"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] hover:opacity-95 text-white font-bold text-xs sm:text-sm shadow-[0_10px_25px_rgba(236,72,153,0.3)] active:scale-95 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download APK</span>
            </a>
          </div>
        </div>
      </motion.section>

      {/* MOOD / QUICK DISCOVERY BAR (Ref Image 1 vibe) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar-on-mobile">
        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/35 mr-1 shrink-0">
          Quick Vibe
        </span>
        {MOOD_CHIPS.map((chip) => (
          <button
            key={chip}
            onClick={() => onQuickSearch(chip)}
            className="px-3.5 py-1.5 rounded-full bg-white/[0.05] hover:bg-gradient-to-r hover:from-[#EC4899]/30 hover:to-[#8B5CF6]/30 border border-white/10 hover:border-[#EC4899]/40 text-xs font-semibold text-white/80 hover:text-white transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* PLAYLIST FOR YOU (Ref Image 2 editorial rounded cards) */}
      {playlists.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg sm:text-xl font-black tracking-tight text-white">Playlist for you</h3>
            <button
              onClick={() => onQuickSearch('Top Hits')}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-white/45 hover:text-white transition-colors cursor-pointer"
            >
              <span>See all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar-on-mobile snap-x snap-mandatory">
            {playlists.map((pl, idx) => (
              <div key={pl.id || idx} className="snap-start shrink-0">
                <FeaturedPlaylistCard
                  playlist={pl}
                  onClick={() => onQuickSearch(pl.query_or_playlist_id || pl.query || pl.title)}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* NEW CHARTS LIST ROWS (Ref Image 2 sleek horizontal rows) */}
      {chartTracks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-baseline gap-2">
              <h3 className="text-lg sm:text-xl font-black tracking-tight text-white">New Charts</h3>
              <span className="text-xs font-semibold text-white/35">({chartTracks.length})</span>
            </div>
          </div>

          <div className="rounded-[22px] bg-[#100e16]/80 border border-white/[0.06] divide-y divide-white/[0.05] overflow-hidden">
            {chartTracks.slice(0, 6).map((song, idx) => {
              const isActive = Boolean(song?.id && currentTrackId === song.id);
              const isFav = favorites.some((f) => String(f.id) === String(song.id));
              const title = song.title || song.name || 'Unknown Track';

              return (
                <div
                  key={song.id || `${title}-${idx}`}
                  onClick={() => onPlayTrack(song, chartTracks)}
                  className={cn(
                    'flex items-center gap-3.5 px-3.5 sm:px-5 py-3 cursor-pointer transition-colors group',
                    isActive ? 'bg-[#EC4899]/10' : 'hover:bg-white/[0.04]'
                  )}
                >
                  <span className={cn(
                    'w-5 text-center text-xs font-black shrink-0',
                    isActive ? 'text-[#EC4899]' : 'text-white/30'
                  )}>
                    {idx + 1}
                  </span>

                  <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#1a1624] shrink-0 relative border border-white/10">
                    <SafeCoverImage src={song.coverUrl || song.image} alt={title} />
                    <div className={cn(
                      'absolute inset-0 bg-black/45 flex items-center justify-center transition-opacity',
                      isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    )}>
                      {isActive && isPlaying ? (
                        <Pause className="w-4 h-4 text-white fill-current" />
                      ) : (
                        <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className={cn(
                      'text-xs sm:text-sm font-bold truncate',
                      isActive ? 'text-[#EC4899]' : 'text-white'
                    )}>
                      {title}
                    </p>
                    <p className="text-[11px] text-white/45 truncate">{song.artist || 'Unknown Artist'}</p>
                  </div>

                  <span className="hidden md:block text-[11px] text-white/35 truncate max-w-[160px] shrink-0">
                    {song.album && song.album !== 'Single' ? song.album : (song.source || 'Sargam').toUpperCase()}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openPlaylistPicker(song);
                    }}
                    className="p-2 rounded-full hover:bg-white/10 text-white/45 hover:text-white transition-colors shrink-0 cursor-pointer"
                    title="Add to Playlist"
                    aria-label="Add to Playlist"
                  >
                    <ListPlus className="w-4 h-4" />
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(song, e);
                    }}
                    className="p-2 rounded-full hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                    aria-label="Toggle favorite"
                  >
                    <Heart className={cn('w-4 h-4', isFav ? 'fill-[#EC4899] text-[#EC4899]' : 'text-white/35 hover:text-white')} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
});

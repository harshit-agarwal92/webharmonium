'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, ListPlus, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SafeCoverImage } from '@/components/SafeCoverImage';
import { usePlaylistPicker } from '@/context/PlaylistPickerContext';

interface PremiumMusicCardProps {
  song: any;
  onClick: (song: any, queue?: any[]) => void;
  onFav: (song: any, e: React.MouseEvent) => void;
  onDl: (song: any, e: React.MouseEvent) => void;
  contextQueue?: any[];
  isFav: boolean;
  isActive?: boolean;
  isPlaying?: boolean;
}

export const PremiumMusicCard = React.memo(function PremiumMusicCard({
  song, onClick, onFav, isFav, isActive = false, isPlaying = false, contextQueue
}: PremiumMusicCardProps) {
  const { openPlaylistPicker } = usePlaylistPicker();
  const title = song?.title || song?.name || 'Unknown Track';
  const artist = song?.artist || 'Unknown Artist';
  const cover = song?.coverUrl || song?.image || '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={cn(
        "w-36 sm:w-44 md:w-48 p-2.5 sm:p-3 rounded-[20px] border shrink-0 group select-none cursor-pointer overflow-hidden transition-all duration-200 ease-out active:scale-[0.97] hover:-translate-y-1",
        isActive
          ? "bg-[#241335] border-[#EC4899]/60 shadow-md md:shadow-[0_10px_35px_rgba(236,72,153,0.22)]"
          : "bg-[#121116] border-white/[0.06] hover:border-[#8B5CF6]/40 hover:bg-[#181620]"
      )}
      onClick={() => onClick(song, contextQueue)}
    >
      {/* Cover Artwork Container — locked 1:1 aspect ratio */}
      <div className="relative aspect-square w-full rounded-[14px] overflow-hidden mb-2.5 bg-[#1b1724]">
        <SafeCoverImage
          src={cover}
          alt={title}
          className={cn(
            "transition-transform duration-500 ease-out group-hover:scale-105",
            isActive && isPlaying ? "scale-[1.03]" : ""
          )}
        />

        {/* Subtle bottom scrim for depth */}
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />

        {/* Heart Icon Overlay */}
        <button
          onClick={(e) => { e.stopPropagation(); onFav(song, e); }}
          className="absolute top-2 right-2 z-20 p-1.5 rounded-full bg-black/70 md:bg-black/55 md:backdrop-blur-md text-white/80 hover:text-[#EC4899] active:scale-90 transition-transform w-8 h-8 flex items-center justify-center border border-white/10"
          aria-label="Favorite song"
        >
          <Heart className={cn("w-3.5 h-3.5", isFav ? "fill-[#EC4899] text-[#EC4899]" : "text-white")} />
        </button>

        {/* Circular Play / Pause Button */}
        <div className={cn(
          "absolute inset-0 bg-black/30 transition-opacity duration-200 flex items-center justify-center",
          isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        )}>
          <div className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center shadow-[0_8px_25px_rgba(0,0,0,0.45)] transform scale-90 group-hover:scale-100 transition-transform duration-200">
            {isActive && isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </div>
        </div>

        {/* Live Animated Equalizer Badge */}
        {isActive && (
          <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/80 md:bg-black/75 md:backdrop-blur-md border border-[#EC4899]/40 text-white text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5">
            {isPlaying ? (
              <div className="flex items-end gap-0.5 h-2.5">
                <span className="w-0.5 bg-[#EC4899] animate-[bounce_0.8s_infinite_100ms] h-full" />
                <span className="w-0.5 bg-[#A855F7] animate-[bounce_0.8s_infinite_300ms] h-2/3" />
                <span className="w-0.5 bg-[#00F0FF] animate-[bounce_0.8s_infinite_200ms] h-4/5" />
              </div>
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-white/50" />
            )}
            <span>{isPlaying ? 'Playing' : 'Paused'}</span>
          </div>
        )}
      </div>

      {/* Track info details */}
      <div className="px-0.5 min-w-0">
        <div className="flex items-start justify-between gap-1.5">
          <h4 className="text-xs sm:text-sm font-bold text-white truncate flex-1 leading-snug tracking-tight" title={title}>
            {title}
          </h4>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openPlaylistPicker(song);
            }}
            className="p-1 rounded-lg text-white/45 hover:text-white hover:bg-white/10 active:scale-90 transition-colors shrink-0"
            title="Add to Playlist"
            aria-label="Add to Playlist"
          >
            <ListPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>

        <p className="text-[10px] sm:text-xs text-white/45 truncate mt-0.5 font-medium">
          {artist}
        </p>
      </div>
    </motion.div>
  );
});

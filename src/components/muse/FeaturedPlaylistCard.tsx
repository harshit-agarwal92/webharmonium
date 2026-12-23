'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Play } from 'lucide-react';
import { SafeCoverImage } from '@/components/SafeCoverImage';

interface FeaturedPlaylistCardProps {
  playlist: any;
  onClick: () => void;
}

export const FeaturedPlaylistCard = React.memo(function FeaturedPlaylistCard({
  playlist,
  onClick,
}: FeaturedPlaylistCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="relative w-64 sm:w-72 h-44 rounded-[22px] overflow-hidden cursor-pointer shrink-0 border border-white/10 group shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:border-[#EC4899]/40 transition-all duration-300 bg-[#14111a]"
    >
      <SafeCoverImage
        src={playlist.image || playlist.banner_url || playlist.cover_url}
        alt={playlist.title || 'Playlist'}
        className="group-hover:scale-105 transition-transform duration-700 ease-out"
      />

      {/* Editorial dark + subtle magenta tint overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#09080c]/95 via-[#09080c]/35 to-transparent pointer-events-none" />
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-tr from-[#EC4899]/20 via-transparent to-[#8B5CF6]/20 transition-opacity duration-500 pointer-events-none" />

      {/* Top-left pill badge (inspired by Ref Image 1) */}
      <span className="absolute top-3 left-3 z-10 text-[9px] font-black uppercase tracking-widest text-white bg-black/45 backdrop-blur-md border border-white/15 px-2.5 py-1 rounded-full">
        {playlist.badge || 'Curated'}
      </span>

      {/* Bottom info + circular play button (inspired by Ref Image 2) */}
      <div className="absolute bottom-3.5 left-4 right-3.5 z-10 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-lg font-extrabold text-white tracking-tight leading-tight truncate drop-shadow">
            {playlist.title}
          </h4>
          {(playlist.subtitle || playlist.query) && (
            <p className="text-[11px] text-white/60 font-medium truncate mt-0.5">
              {playlist.subtitle || playlist.query}
            </p>
          )}
        </div>
        <div className="w-9 h-9 rounded-full bg-white/95 text-black flex items-center justify-center shrink-0 shadow-lg group-hover:scale-110 transition-transform">
          <Play className="w-4 h-4 fill-current ml-0.5" />
        </div>
      </div>
    </motion.div>
  );
});

'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Play, AlertCircle, RefreshCw } from 'lucide-react';
import { SafeCoverImage } from '@/components/SafeCoverImage';

interface HorizontalScrollSectionProps {
  title: string;
  items: any[];
  onPlay: (item: any) => void;
  emptyMessage?: string;
  error?: string | null;
  onRetry?: () => void;
}

export function HorizontalScrollSection({ 
  title, 
  items, 
  onPlay, 
  emptyMessage = "Nothing to show yet.",
  error,
  onRetry
}: HorizontalScrollSectionProps) {
  if (error) {
    return (
      <div className="w-full mt-8">
        <h3 className="text-sm font-black text-white/50 uppercase tracking-widest mb-4 px-2">{title}</h3>
        <div className="h-32 rounded-3xl bg-red-500/10 border border-red-500/20 flex flex-col items-center justify-center gap-2 p-4 text-center">
          <div className="flex items-center gap-2 text-red-400 text-xs font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-1 px-3 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="w-full mt-8">
        <h3 className="text-sm font-black text-white/50 uppercase tracking-widest mb-4 px-2">{title}</h3>
        <div className="h-32 rounded-3xl bg-white/5 border border-white/5 flex items-center justify-center">
          <p className="text-xs text-white/40 font-bold uppercase tracking-widest">{emptyMessage}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full mt-8">
      <h3 className="text-sm font-black text-white uppercase tracking-widest mb-4 px-2 flex items-center gap-2">
        {title}
      </h3>
      <div className="flex overflow-x-auto gap-4 pb-4 px-2 custom-scrollbar snap-x snap-mandatory">
        {items.map((item, idx) => (
          <motion.div
            key={item.id || idx}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.05 }}
            className="flex-shrink-0 w-32 snap-start group cursor-pointer"
            onClick={() => onPlay(item)}
          >
            <div className="w-32 h-32 rounded-2xl overflow-hidden relative shadow-lg mb-3">
              <SafeCoverImage
                src={item.image}
                videoId={item.videoId}
                alt={item.name || 'Song'}
                className="group-hover:scale-110 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                 <div className="w-10 h-10 rounded-full bg-masti-pink text-white flex items-center justify-center shadow-[0_0_20px_rgba(255,0,127,0.5)]">
                    <Play className="w-4 h-4 translate-x-[2px] fill-current" />
                 </div>
              </div>
            </div>
            <h4 className="text-xs font-bold text-white truncate">{item.name}</h4>
            <p className="text-[10px] text-white/50 truncate uppercase font-bold mt-1">{item.artist || 'Unknown'}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

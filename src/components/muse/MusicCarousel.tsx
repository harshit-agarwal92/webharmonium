'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Star, Sparkles, RefreshCw, AudioLines, Sparkle } from 'lucide-react';
import { cn } from '@/lib/utils';
export type BadgeType = 'TOP CHART' | 'JIOSAAVN' | 'AI PICK' | 'NEW' | 'SARGAM' | 'MASTI' | 'DEFAULT';

interface MusicCarouselProps {
  title: string;
  subtitle?: string;
  badge?: BadgeType;
  icon?: React.ReactNode;
  loading: boolean;
  items: any[];
  renderItem: (item: any, index: number) => React.ReactNode;
  skeletonType?: 'music' | 'playlist';
  onReload?: () => void;
  onLoadMore?: () => void;
}

export const MusicCarousel = React.memo(function MusicCarousel({
  title, subtitle, badge, icon, loading, items, renderItem, skeletonType = 'music', onReload, onLoadMore
}: MusicCarouselProps) {
  
  const getBadgeConfig = (b?: BadgeType) => {
    switch(b) {
      case 'TOP CHART': return { color: 'bg-[#00F0FF]', text: 'text-black font-black' };
      case 'JIOSAAVN': return { color: 'bg-[#EC4899]', text: 'text-white' };
      case 'AI PICK': return { color: 'bg-indigo-500', text: 'text-white' };
      case 'NEW': return { color: 'bg-emerald-500', text: 'text-white' };
      case 'SARGAM':
      case 'MASTI': return { color: 'bg-gradient-to-r from-[#EC4899] to-[#00F0FF]', text: 'text-white font-black' };
      default: return null;
    }
  };

  const badgeConfig = getBadgeConfig(badge);

  return (
    <section className="mb-8 sm:mb-14 w-full overflow-hidden">
      <div className="flex flex-col gap-1 mb-3 sm:mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            {icon && (
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/5 flex items-center justify-center border border-white/10 shadow-[0_0_15px_rgba(255,255,255,0.05)] shrink-0">
                {icon}
              </div>
            )}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">{title}</h3>
              {badgeConfig && (
                <span className={cn("text-[8px] sm:text-[9px] font-black px-2 sm:px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-md", badgeConfig.color, badgeConfig.text)}>
                  {badge}
                </span>
              )}
            </div>
          </div>
          {onReload && (
            <button 
              onClick={onReload} 
              className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-white/40 hover:text-white flex items-center gap-1.5 transition-colors p-1"
            >
              <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} /> <span className="hidden xs:inline">Reload</span>
            </button>
          )}
        </div>
        {subtitle && (
          <p className="text-[11px] sm:text-xs text-white/40 font-medium pl-0 sm:pl-11">{subtitle}</p>
        )}
      </div>

      <div className="flex gap-3 sm:gap-6 overflow-x-auto overscroll-x-contain pb-4 sm:pb-6 no-scrollbar-on-mobile touch-momentum scroll-smooth snap-x snap-mandatory pt-1 sm:pt-2 px-1">
        {loading && items.length === 0 ? (
          // Shimmer Skeleton Cards
          [1, 2, 3, 4, 5, 6].map(idx => (
            <div 
              key={`skeleton-${idx}`} 
              className={cn(
                "rounded-2xl bg-[#111] border border-white/5 shrink-0 overflow-hidden relative p-2.5 sm:p-3",
                skeletonType === 'music' ? "w-36 sm:w-44 md:w-48 h-56 sm:h-64" : "w-64 sm:w-72 md:w-80 h-40 sm:h-44"
              )}
            >
              <div className="w-full h-32 sm:h-40 rounded-xl bg-gradient-to-r from-white/5 via-white/10 to-white/5 animate-pulse mb-3" />
              <div className="w-3/4 h-3 rounded-full bg-white/10 animate-pulse mb-2" />
              <div className="w-1/2 h-2 rounded-full bg-white/5 animate-pulse" />
            </div>
          ))
        ) : (
          <>
            {items.map((item, index) => (
              <div key={`carousel-item-${item.id || index}`} className="snap-start shrink-0">
                {renderItem(item, index)}
              </div>
            ))}
            {onLoadMore && items.length > 0 && (
              <div className="snap-start shrink-0 flex items-center justify-center w-28 sm:w-36 md:w-48 h-56 sm:h-64 pr-4">
                <button 
                  onClick={onLoadMore} 
                  className="flex flex-col items-center gap-3 text-white/50 hover:text-white transition-colors group p-3 active:scale-95"
                >
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border border-white/10 bg-white/5 flex items-center justify-center group-hover:bg-white/10 group-hover:border-white/20 transition-all shadow-md">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-white/70 group-hover:text-white">
                      <path d="m9 18 6-6-6-6"/>
                    </svg>
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-center">View All</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
});

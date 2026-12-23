'use client';

import React, { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

// Local default cover stored in /public/default-cover.svg (never 404s, zero network dependency)
export const DEFAULT_COVER_PATH = '/default-cover.svg';
export const DEFAULT_COVER_DATA_URI = DEFAULT_COVER_PATH;

export function sanitizeCoverUrl(raw?: string | null, videoId?: string | null): string {
  // Always prefer the official YouTube thumbnail when a videoId is supplied
  if ((!raw || raw.includes('unsplash.com')) && videoId) {
    return `https://i.ytimg.com/vi/${encodeURIComponent(videoId.trim())}/hqdefault.jpg`;
  }

  if (!raw || typeof raw !== 'string') return '';
  let url = raw.trim();
  if (!url) return '';

  // Reject broken/truncated Unsplash URLs and known dead provider placeholders
  if (
    url.includes('/images/cover//') ||
    url.includes('artist-default-music.png') ||
    url === 'null' ||
    url === 'undefined' ||
    (url.includes('images.unsplash.com/photo-') && !url.includes('fit=crop'))
  ) {
    return videoId ? `https://i.ytimg.com/vi/${encodeURIComponent(videoId.trim())}/hqdefault.jpg` : '';
  }

  // Upgrade insecure HTTP to HTTPS to prevent mixed-content blocking
  if (url.startsWith('http://')) {
    url = 'https://' + url.slice('http://'.length);
  }

  if (url.includes(' ')) {
    url = url.replace(/ /g, '%20');
  }

  return url;
}

interface SafeCoverImageProps {
  src?: string | null;
  videoId?: string | null;
  alt?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function SafeCoverImage({
  src,
  videoId,
  alt = 'Track Artwork',
  className,
  loading = 'lazy',
}: SafeCoverImageProps) {
  const sanitized = sanitizeCoverUrl(src, videoId);
  const [failed, setFailed] = useState(false);

  // Reset error state whenever the image URL changes
  useEffect(() => {
    setFailed(false);
  }, [sanitized]);

  const finalSrc = !sanitized || failed ? DEFAULT_COVER_PATH : sanitized;

  return (
    <img
      src={finalSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        if (!failed) setFailed(true);
      }}
      className={cn('w-full h-full object-cover object-center select-none', className)}
    />
  );
}

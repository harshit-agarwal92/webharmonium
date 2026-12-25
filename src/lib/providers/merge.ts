import { SongResult } from './types';

export function normalizeUnicodeString(str: string): string {
  if (!str) return '';
  // Preserve Unicode letters (including Hindi / Devanagari script \u0900-\u097F) and Unicode numbers
  return str
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** Normalize string while preserving word boundaries as single spaces */
export function normalizeWords(str: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normalize title by stripping bracketed/parenthetical suffixes & punctuation */
export function normalizeTitle(str: string): string {
  if (!str) return '';
  return normalizeWords(
    str
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\{[^}]*\}/g, ' ')
  );
}

export function getMatchKey(song: SongResult): string {
  const cleanName = normalizeUnicodeString(song.name || '');
  const primaryArtist = song.artist ? song.artist.split(',')[0].split('&')[0] : '';
  const cleanArtist = normalizeUnicodeString(primaryArtist);

  if (!cleanName && !cleanArtist) {
    return String(song.id || song.url || Math.random());
  }
  return `${cleanName}|${cleanArtist}`;
}

const SOURCE_PRIORITY: Record<string, number> = {
  saavn: 1,
  deezer: 2,
  spotify: 3,
};

function getPriority(source: string): number {
  return SOURCE_PRIORITY[source?.toLowerCase()] || 99;
}

export function mergeResults(resultsSets: SongResult[][]): SongResult[] {
  const combined = resultsSets.flat().filter(Boolean);
  const uniqueById = new Map<string, SongResult>();
  const uniqueByKey = new Map<string, SongResult>();

  for (const song of combined) {
    const idKey = song.id ? String(song.id) : '';
    const matchKey = (song.name || song.artist) ? getMatchKey(song) : idKey;

    if (idKey && uniqueById.has(idKey)) {
      const existing = uniqueById.get(idKey)!;
      if (getPriority(song.source) < getPriority(existing.source)) {
        uniqueById.set(idKey, song);
        uniqueByKey.set(matchKey, song);
      }
      continue;
    }

    const existing = uniqueByKey.get(matchKey);
    if (existing) {
      if (getPriority(song.source) < getPriority(existing.source)) {
        if (existing.id) uniqueById.delete(String(existing.id));
        uniqueByKey.set(matchKey, song);
        if (idKey) uniqueById.set(idKey, song);
      }
    } else {
      uniqueByKey.set(matchKey, song);
      if (idKey) uniqueById.set(idKey, song);
    }
  }

  return Array.from(uniqueByKey.values());
}

export interface SearchGroupBucket {
  artists: SongResult[];
  songs: SongResult[];
  related: SongResult[];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWordMatch(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  const tokens = haystack.split(' ');
  const qTokens = needle.split(' ');
  if (qTokens.length === 1) {
    return tokens.includes(qTokens[0]);
  }
  const pattern = new RegExp(`(^|\\s)${escapeRegExp(needle)}(\\s|$)`, 'i');
  return pattern.test(haystack);
}

const VARIANT_KEYWORDS = [
  'remix',
  'bgm',
  'karaoke',
  'instrumental',
  'cover',
  'lofi',
  'lo fi',
  'slowed',
  'reverb',
  'mashup',
  'version',
  'ringtone',
  'status',
  'unplugged',
  '8d',
  'sped up',
  'nightcore',
  'dj',
];

const TRAILING_NUMBER_REGEX = /\b\d+(?:\.\d+)?\s*$/;

function getVariantPenalty(titleRaw: string, queryNormalized: string): number {
  const titleNorm = normalizeWords(titleRaw || '');
  if (!titleNorm) return 0;

  let penalty = 0;

  for (const kw of VARIANT_KEYWORDS) {
    if (queryNormalized.includes(kw)) continue;
    const pattern = new RegExp(`(^|\\s)${escapeRegExp(kw)}(\\s|$)`, 'i');
    if (pattern.test(titleNorm)) {
      penalty += 40;
      break;
    }
  }

  // Penalize trailing numbers (e.g. "Jeene Laga Hoon 2", "Part 2") unless query has a digit
  if (!/\d/.test(queryNormalized) && TRAILING_NUMBER_REGEX.test(titleNorm)) {
    penalty += 40;
  }

  return penalty;
}

function getPopularityBonus(song: SongResult): number {
  const meta = song as unknown as {
    playCount?: number | string;
    play_count?: number | string;
    viewCount?: number | string;
    views?: number | string;
    trendingScore?: number;
  };
  const raw =
    Number(meta.playCount ?? meta.play_count ?? meta.viewCount ?? meta.views ?? 0) ||
    Number(meta.trendingScore ?? 0) * 1000;
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  // Normalized 0..15 tie-breaker so official/high-play tracks beat low-play knockoffs
  return Math.min(15, Number((Math.log10(raw + 1) * 2).toFixed(2)));
}

/**
 * Deterministic relevance scorer (typing only the song name surfaces the exact original #1):
 *   +100 exact normalized title match (brackets/punctuation stripped)
 *   +50  all query tokens appear in title
 *   -40  remix/bgm/karaoke/instrumental/cover/lofi/slowed/reverb/mashup/version/trailing numbers (unless requested)
 *   +0..15 normalized popularity/play-count/views tie-breaker
 */
export function scoreSongRelevance(song: SongResult, rawQuery: string): { score: number; bucket: 'artists' | 'songs' | 'related' } {
  const q = normalizeTitle(rawQuery);
  if (!q) return { score: 0, bucket: 'songs' };

  const qTokens = q.split(' ').filter(Boolean);
  const titleClean = normalizeTitle(song.name || '');
  const titleFull = normalizeWords(song.name || '');
  const titleTokens = titleFull.split(' ').filter(Boolean);
  const fullArtist = normalizeWords(song.artist || '');
  const artistParts = (song.artist || '')
    .split(/,|&|\bfeat\.?\b|\bft\.?\b/i)
    .map((a) => normalizeWords(a))
    .filter(Boolean);

  let score = 0;
  let bucket: 'artists' | 'songs' | 'related' = 'related';
  let matchedTitle = false;

  const hasAllTokens = qTokens.length > 0 && qTokens.every((tok) => titleTokens.includes(tok));
  const matchedTokenCount = qTokens.filter((tok) => titleTokens.includes(tok)).length;

  // 1. Exact normalized title match (+100)
  if (titleClean === q || titleFull === q) {
    score += 100;
    bucket = 'songs';
    matchedTitle = true;
  } else if (hasAllTokens) {
    // 2. All query tokens appear in title (+50)
    score += 50;
    if (titleClean.startsWith(q) || titleFull.startsWith(q)) {
      score += 15;
    }
    bucket = 'songs';
    matchedTitle = true;
  } else if (titleClean.startsWith(q) && q.length >= 3) {
    score += 30;
    bucket = 'songs';
    matchedTitle = true;
  } else if (matchedTokenCount > 0) {
    score += Math.round((matchedTokenCount / qTokens.length) * 20);
    bucket = 'related';
  }

  // 3. Artist match
  if (artistParts.some((a) => a === q)) {
    score += 45;
    if (!matchedTitle) bucket = 'artists';
  } else if (artistParts.some((a) => hasWordMatch(a, q))) {
    score += 30;
    if (!matchedTitle) bucket = 'artists';
  } else if (fullArtist.includes(q)) {
    score += 10;
    if (!matchedTitle) bucket = 'related';
  }

  // 4. Variant / knockoff penalty (-40) unless explicitly requested in query
  const penalty = getVariantPenalty(song.name || '', q);
  if (penalty > 0) {
    score -= penalty;
    bucket = 'related';
  }

  // 5. Normalized popularity/play-count/views tie-breaker + tiny direct-audio tie-breaker
  score += getPopularityBonus(song);
  score += Math.max(0, 3 - getPriority(song.source));

  return { score: Number(score.toFixed(2)), bucket };
}

export interface ScoredSearchEntry {
  song: SongResult;
  score: number;
  bucket: 'artists' | 'songs' | 'related';
}

export function rankAndGroupSearchResults(
  songs: SongResult[],
  rawQuery: string
): { results: SongResult[]; groups: SearchGroupBucket; scored: ScoredSearchEntry[] } {
  const deduped = mergeResults([songs]);
  const q = normalizeTitle(rawQuery);

  if (!q) {
    const scored = deduped.map((song) => ({ song, score: 0, bucket: 'songs' as const }));
    return {
      results: deduped,
      groups: { artists: [], songs: deduped, related: [] },
      scored,
    };
  }

  const scored = deduped
    .map((song) => {
      const { score, bucket } = scoreSongRelevance(song, rawQuery);
      return { song, score, bucket };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const groups: SearchGroupBucket = {
    artists: [],
    songs: [],
    related: [],
  };

  for (const entry of scored) {
    groups[entry.bucket].push(entry.song);
  }

  return {
    results: scored.map((entry) => entry.song),
    groups,
    scored,
  };
}

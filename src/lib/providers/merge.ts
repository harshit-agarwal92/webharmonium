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

/**
 * Scores relevance so exact / word-boundary artist matches (e.g. "AUR")
 * rank strictly above partial substring matches (e.g. "Aura", "Ambient Aura",
 * or "Tu Pyar Hai Kisi Aur Ka").
 */
export function scoreSongRelevance(song: SongResult, rawQuery: string): { score: number; bucket: 'artists' | 'songs' | 'related' } {
  const q = normalizeWords(rawQuery);
  if (!q) return { score: 0, bucket: 'songs' };

  const title = normalizeWords(song.name || '');
  const fullArtist = normalizeWords(song.artist || '');
  const artistParts = (song.artist || '')
    .split(/,|&|\bfeat\.?\b|\bft\.?\b/i)
    .map((a) => normalizeWords(a))
    .filter(Boolean);

  let score = 0;
  let bucket: 'artists' | 'songs' | 'related' = 'related';

  // 1. Exact artist match (highest priority: "aur" -> artist "AUR")
  if (artistParts.some((a) => a === q)) {
    score += 1000;
    bucket = 'artists';
  } else if (artistParts.some((a) => hasWordMatch(a, q))) {
    // 2. Word-boundary artist match (e.g. "AUR Music" or "Shikayat - AUR")
    score += 800;
    bucket = 'artists';
  } else if (artistParts.some((a) => a.startsWith(q))) {
    // 3. Artist prefix match
    score += 400;
    bucket = 'related';
  } else if (fullArtist.includes(q)) {
    score += 120;
    bucket = 'related';
  }

  // 4. Title matches
  if (title === q) {
    score += 900;
    if (bucket !== 'artists') bucket = 'songs';
  } else if (hasWordMatch(title, q)) {
    score += 550;
    if (bucket !== 'artists') bucket = 'songs';
  } else if (title.startsWith(q)) {
    score += 220;
    if (bucket !== 'artists') bucket = 'related';
  } else if (title.includes(q)) {
    // Substring match like "Aura" when searching "aur"
    score += 60;
  }

  // Small tie-breaker favoring Saavn > Deezer > Spotify for playable URLs
  score += Math.max(0, 10 - getPriority(song.source));

  return { score, bucket };
}

export function rankAndGroupSearchResults(
  songs: SongResult[],
  rawQuery: string
): { results: SongResult[]; groups: SearchGroupBucket } {
  const deduped = mergeResults([songs]);
  const q = normalizeWords(rawQuery);

  if (!q) {
    return {
      results: deduped,
      groups: { artists: [], songs: deduped, related: [] },
    };
  }

  const scored = deduped
    .map((song) => {
      const { score, bucket } = scoreSongRelevance(song, rawQuery);
      return { song, score, bucket };
    })
    .filter((entry) => entry.score > 10)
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
  };
}

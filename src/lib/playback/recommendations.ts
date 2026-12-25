import { normalizeUnicodeString, normalizeWords } from '@/lib/providers/merge';

export interface RecommendableTrack {
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly artist: string;
  readonly album?: string;
  readonly genre?: string;
  readonly mood?: string;
  readonly language?: string;
  readonly tags?: readonly string[];
  readonly playCount?: number;
  readonly play_count?: number;
  readonly viewCount?: number;
  readonly trendingScore?: number;
  readonly source: string;
  readonly image: string;
  readonly coverUrl: string;
  readonly url: string;
  readonly audioUrl: string;
  readonly duration: number;
  readonly videoId?: string;
}

const MOOD_KEYWORDS: Record<string, string[]> = {
  sad: ['sad', 'dard', 'bewafa', 'tanha', 'alone', 'heartbreak', 'broken', 'judai', 'rona', 'yaad', 'alvida', 'tujhe bhula', 'gham', 'tears'],
  romantic: ['romantic', 'love', 'pyar', 'pyaar', 'ishq', 'mohabbat', 'dil', 'sanam', 'tum', 'tere', 'tera', 'saath', 'humsafar', 'jeene laga', 'kesariya', 'raabta', 'jaan', 'valentines'],
  lofi: ['lofi', 'lo fi', 'chill', 'calm', 'relax', 'ambient', 'sleep', 'study', 'rain', 'slowed', 'reverb', 'soft'],
  party: ['party', 'dance', 'club', 'dj', 'bass', 'bhangra', 'beat', 'disco', 'nach', 'nachle', 'item', 'remix', 'hype', 'turnt'],
  devotional: ['bhajan', 'aarti', 'mantra', 'chalisa', 'shiv', 'krishna', 'ram', 'hanuman', 'sai', 'devi', 'qawwali', 'sufi', 'allah', 'maula'],
  classical: ['raag', 'raga', 'classical', 'harmonium', 'sitar', 'tabla', 'ghazal', 'hindustani', 'carnatic', 'instrumental'],
  acoustic: ['acoustic', 'unplugged', 'live', 'guitar', 'piano', 'cover'],
  retro: ['90s', '80s', 'classic', 'old', 'retro', 'evergreen', 'golden', 'kishore', 'lata', 'rafi', 'asha'],
  hiphop: ['rap', 'hip hop', 'hiphop', 'trap', 'drill', 'freestyle', 'cypher', 'bars'],
};

const LANGUAGE_KEYWORDS: Record<string, string[]> = {
  punjabi: ['punjabi', 'jatt', 'sidhu', 'diljit', 'karan aujla', 'ap dhillon', 'shubh', 'bhangra', 'mundeya', 'kudi', 'yaar', 'pind'],
  hindi: ['hindi', 'bollywood', 'arijit', 'shreya', 'atif', 'sonu', 'jubin', 'darshan', 'neha', 'pritam', 'a r rahman', 'ramaiya', 'aashiqui', 'pyar', 'ishq', 'dil', 'tum', 'tere'],
  english: ['english', 'pop', 'billboard', 'global', 'taylor', 'weeknd', 'drake', 'justin', 'ed sheeran', 'dua lipa', 'coldplay'],
  tamil: ['tamil', 'kollywood', 'anirudh', 'yuvan', 'ilayaraja'],
  telugu: ['telugu', 'tollywood', 'thaman', 'dsp'],
};

function getTrackTextBlob(track: Partial<RecommendableTrack>): string {
  return normalizeWords(
    [
      track.title || track.name || '',
      track.artist || '',
      track.album || '',
      track.genre || '',
      track.mood || '',
      ...(Array.isArray(track.tags) ? track.tags : []),
    ].join(' ')
  );
}

export function getPrimaryArtist(artist?: string): string {
  if (!artist) return '';
  const first = artist.split(/,|&|\bfeat\.?\b|\bft\.?\b/i)[0] || '';
  return normalizeWords(first);
}

export function getArtistTokens(artist?: string): Set<string> {
  if (!artist) return new Set();
  const tokens = artist
    .split(/,|&|\bfeat\.?\b|\bft\.?\b/i)
    .map((a) => normalizeWords(a))
    .filter((a) => a.length >= 2);
  return new Set(tokens);
}

const BASE_TITLE_NOISE_REGEX =
  /\b(?:remix|bgm|karaoke|instrumental|lofi|lo\s*fi|slowed|reverb|mashup|version|ver|reprise|unplugged|acoustic|cover|sad\s*version|female\s*version|male\s*version|extended|radio\s*edit|edit|flip|bootleg|title\s*track|full\s*song|full\s*video|official\s*video|official\s*audio|lyric(?:s|al)?|audio|video|ost|dj|8d|sped\s*up|nightcore|ringtone|status|part|pt|vol|volume|episode|ep|chapter|track)\b/gi;

/**
 * Strips bracketed suffixes, dash/pipe subtitles, remix/version/reprise keywords,
 * and trailing numbers so variants like "Dhadak (Title Track)", "Dhadak - Remix",
 * "Dhadak Part 2", and "Dhadak Reprise" all collapse to the same base key: "dhadak".
 */
export function getBaseTitleKey(rawTitle?: string): string {
  if (!rawTitle) return '';
  let cleaned = rawTitle
    .toLowerCase()
    .normalize('NFC')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .split(/\s+[-–—|]\s+/)[0] || '';

  cleaned = cleaned
    .replace(BASE_TITLE_NOISE_REGEX, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\b\d+(?:\.\d+)?\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Compact key ignoring spaces for strict duplicate catching
  return cleaned.replace(/\s+/g, '') || normalizeUnicodeString(rawTitle);
}

export function getTrackDedupKey(track: { id?: string; title?: string; name?: string; artist?: string }): string {
  const cleanTitle = normalizeUnicodeString(track.title || track.name || '');
  const cleanArtist = normalizeUnicodeString(getPrimaryArtist(track.artist));
  if (!cleanTitle && !cleanArtist) return String(track.id || '');
  return `${cleanTitle}|${cleanArtist}`;
}

export function inferMoodTags(track: Partial<RecommendableTrack>): Set<string> {
  const blob = getTrackTextBlob(track);
  const found = new Set<string>();

  if (track.mood) found.add(normalizeWords(track.mood));
  if (track.genre) found.add(normalizeWords(track.genre));
  if (Array.isArray(track.tags)) {
    for (const tag of track.tags) {
      const norm = normalizeWords(tag);
      if (norm) found.add(norm);
    }
  }

  for (const [mood, keywords] of Object.entries(MOOD_KEYWORDS)) {
    if (keywords.some((kw) => blob.includes(kw))) {
      found.add(mood);
    }
  }

  return found;
}

export function inferLanguage(track: Partial<RecommendableTrack>): string {
  if (track.language) return normalizeWords(track.language);
  const blob = getTrackTextBlob(track);

  // Detect Devanagari script for Hindi
  if (/[\u0900-\u097F]/.test(track.title || track.name || '')) return 'hindi';

  for (const [lang, keywords] of Object.entries(LANGUAGE_KEYWORDS)) {
    if (keywords.some((kw) => blob.includes(kw))) {
      return lang;
    }
  }
  return '';
}

function getPopularityScore(track: Partial<RecommendableTrack>): number {
  const raw =
    Number(track.playCount ?? track.play_count ?? track.viewCount ?? 0) ||
    Number(track.trendingScore ?? 0) * 1000;
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(15, Number((Math.log10(raw + 1) * 2).toFixed(2)));
}

function getTokenSimilarity(seed: Partial<RecommendableTrack>, candidate: Partial<RecommendableTrack>): number {
  const stopWords = new Set(['the', 'and', 'for', 'from', 'with', 'feat', 'ft', 'song', 'official', 'video', 'audio', 'full', 'single', 'music']);
  const toSet = (s: string) =>
    new Set(
      normalizeWords(s)
        .split(' ')
        .filter((t) => t.length >= 3 && !stopWords.has(t))
    );

  const a = toSet(`${seed.title || seed.name || ''} ${seed.album || ''}`);
  const b = toSet(`${candidate.title || candidate.name || ''} ${candidate.album || ''}`);
  if (a.size === 0 || b.size === 0) return 0;

  let shared = 0;
  for (const tok of a) {
    if (b.has(tok)) shared += 1;
  }
  const union = a.size + b.size - shared;
  return union > 0 ? shared / union : 0;
}

/**
 * Scores a candidate track for the auto-play recommendation queue:
 *   1. Shared mood / genre tags (+45 each)
 *   2. Language match (+22)
 *   3. Related / same artist (+18 related, +15 primary — balanced for variety)
 *   4. Token similarity (+15 * Jaccard)
 *   5. Popularity / play count bonus (+0..15)
 */
export function scoreRecommendation(
  seed: RecommendableTrack,
  candidate: RecommendableTrack,
  seedMoods: Set<string>,
  seedArtists: Set<string>,
  seedLang: string
): number {
  let score = 0;

  // 1. Shared mood / genre tags
  const candMoods = inferMoodTags(candidate);
  let sharedMoods = 0;
  for (const mood of seedMoods) {
    if (candMoods.has(mood)) sharedMoods += 1;
  }
  score += sharedMoods * 45;

  // 2. Language consistency
  if (seedLang && inferLanguage(candidate) === seedLang) {
    score += 22;
  }

  // 3. Same or related artist (kept moderate so artist variety stays strong)
  const seedPrimary = getPrimaryArtist(seed.artist);
  const candPrimary = getPrimaryArtist(candidate.artist);
  if (seedPrimary && candPrimary && seedPrimary === candPrimary) {
    score += 15;
  } else {
    const candArtists = getArtistTokens(candidate.artist);
    for (const a of seedArtists) {
      if (candArtists.has(a)) {
        score += 18;
        break;
      }
    }
  }

  // 4. Token similarity
  score += getTokenSimilarity(seed, candidate) * 15;

  // 5. Popularity / play count tie-breaker
  score += getPopularityScore(candidate);

  return Number(score.toFixed(2));
}

/**
 * Reorders a scored list lightly to avoid consecutive songs from the exact
 * same primary artist when other strong candidates are available.
 */
function diversifyByArtist<T extends RecommendableTrack>(
  ranked: Array<{ track: T; score: number }>,
  seedPrimaryArtist: string
): T[] {
  const pool = [...ranked];
  const result: T[] = [];
  let prevArtist = seedPrimaryArtist;

  while (pool.length > 0) {
    let pickIdx = pool.findIndex((entry) => getPrimaryArtist(entry.track.artist) !== prevArtist);
    if (pickIdx === -1) pickIdx = 0;
    const [picked] = pool.splice(pickIdx, 1);
    result.push(picked.track);
    prevArtist = getPrimaryArtist(picked.track.artist);
  }

  return result;
}

/**
 * Builds a deduplicated, session-history-filtered smart queue seeded by `seed`.
 * Excludes:
 *   - current track id & already-played session ids
 *   - same normalized base title (e.g. multiple "Dhadak" versions/remixes/parts)
 *   - exact title|primaryArtist duplicates
 */
export function buildSmartQueue<T extends RecommendableTrack>(
  seed: T,
  candidates: T[],
  playedHistoryIds: Set<string>,
  maxItems = 25
): T[] {
  const seedMoods = inferMoodTags(seed);
  const seedArtists = getArtistTokens(seed.artist);
  const seedLang = inferLanguage(seed);
  const seedPrimary = getPrimaryArtist(seed.artist);
  const seedKey = getTrackDedupKey(seed);
  const seedBaseTitle = getBaseTitleKey(seed.title || seed.name);

  const seenIds = new Set<string>([seed.id, ...playedHistoryIds]);
  const seenKeys = new Set<string>(seedKey ? [seedKey] : []);
  const seenBaseTitles = new Set<string>(seedBaseTitle ? [seedBaseTitle] : []);

  const ranked: Array<{ track: T; score: number }> = [];

  for (const cand of candidates) {
    if (!cand || !cand.id) continue;
    if (seenIds.has(cand.id)) continue;

    const key = getTrackDedupKey(cand);
    if (key && seenKeys.has(key)) continue;

    const baseTitle = getBaseTitleKey(cand.title || cand.name);
    if (baseTitle && seenBaseTitles.has(baseTitle)) continue;

    seenIds.add(cand.id);
    if (key) seenKeys.add(key);
    if (baseTitle) seenBaseTitles.add(baseTitle);

    const score = scoreRecommendation(seed, cand, seedMoods, seedArtists, seedLang);
    ranked.push({ track: cand, score });
  }

  ranked.sort((a, b) => b.score - a.score);
  return diversifyByArtist(ranked, seedPrimary).slice(0, maxItems);
}

/**
 * Generates a natural search query to refill recommendations from primary/fallback APIs.
 */
export function buildRecommendationQuery(seed: RecommendableTrack): string {
  const primaryArtist = getPrimaryArtist(seed.artist);
  const moods = Array.from(inferMoodTags(seed));
  const lang = inferLanguage(seed);

  if (primaryArtist && moods.length > 0) {
    return `${primaryArtist} ${moods[0]} songs`.trim();
  }
  if (primaryArtist) {
    return `${primaryArtist} ${lang || ''} hit songs`.replace(/\s+/g, ' ').trim();
  }
  if (moods.length > 0) {
    return `${lang || 'hindi'} ${moods[0]} songs`.replace(/\s+/g, ' ').trim();
  }
  return `${seed.title} similar songs`.trim();
}

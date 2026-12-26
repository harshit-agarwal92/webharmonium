import type { SargamTrack } from '@/types/music';

function normalizeWords(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const BASE_TITLE_NOISE =
  /\b(?:remix|bgm|karaoke|instrumental|lofi|lo\s*fi|slowed|reverb|mashup|version|ver|reprise|unplugged|acoustic|cover|extended|edit|dj|8d|ringtone|status|part|pt|vol|volume)\b/gi;

export function getBaseTitleKey(rawTitle?: string): string {
  if (!rawTitle) return '';
  const cleaned = rawTitle
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .split(/\s+[-–—|]\s+/)[0]
    .replace(BASE_TITLE_NOISE, ' ')
    .replace(/\b\d+(?:\.\d+)?\b/g, ' ')
    .replace(/[^\p{L}\p{N}]/gu, '');
  return cleaned || normalizeWords(rawTitle).replace(/\s+/g, '');
}

function getPrimaryArtist(artist?: string): string {
  return normalizeWords((artist || '').split(/,|&|\bfeat\.?\b|\bft\.?\b/i)[0] || '');
}

const MOOD_KEYWORDS: Record<string, string[]> = {
  sad: ['sad', 'dard', 'bewafa', 'tanha', 'alone', 'heartbreak', 'judai', 'yaad', 'alvida'],
  romantic: ['romantic', 'love', 'pyar', 'pyaar', 'ishq', 'mohabbat', 'dil', 'tum', 'tere', 'jeene laga', 'kesariya'],
  lofi: ['lofi', 'lo fi', 'chill', 'calm', 'ambient', 'rain', 'slowed', 'soft'],
  party: ['party', 'dance', 'club', 'dj', 'bass', 'bhangra', 'beat', 'nach'],
};

function inferMoods(track: SargamTrack): Set<string> {
  const blob = normalizeWords(`${track.title} ${track.artist} ${track.album} ${track.genre || ''} ${track.mood || ''}`);
  const out = new Set<string>();
  if (track.mood) out.add(normalizeWords(track.mood));
  if (track.genre) out.add(normalizeWords(track.genre));
  for (const [mood, words] of Object.entries(MOOD_KEYWORDS)) {
    if (words.some((w) => blob.includes(w))) out.add(mood);
  }
  return out;
}

/**
 * Builds a deduplicated smart auto-play queue excluding the current track,
 * already-played IDs, and same-base-title variants/remixes.
 */
export function buildSmartQueue(
  seed: SargamTrack,
  candidates: SargamTrack[],
  playedIds: Set<string>,
  maxItems = 25
): SargamTrack[] {
  const seedMoods = inferMoods(seed);
  const seedArtist = getPrimaryArtist(seed.artist);
  const seenIds = new Set<string>([seed.id, ...playedIds]);
  const seenTitles = new Set<string>([getBaseTitleKey(seed.title)]);

  const scored: Array<{ track: SargamTrack; score: number }> = [];

  for (const cand of candidates) {
    if (!cand?.id || seenIds.has(cand.id)) continue;
    const baseKey = getBaseTitleKey(cand.title);
    if (baseKey && seenTitles.has(baseKey)) continue;

    seenIds.add(cand.id);
    if (baseKey) seenTitles.add(baseKey);

    let score = 0;
    const candMoods = inferMoods(cand);
    for (const m of seedMoods) {
      if (candMoods.has(m)) score += 45;
    }
    if (seedArtist && getPrimaryArtist(cand.artist) === seedArtist) score += 15;
    if (cand.source === 'saavn') score += 5;
    if (cand.playCount && cand.playCount > 0) {
      score += Math.min(15, Math.log10(cand.playCount + 1) * 2);
    }
    scored.push({ track: cand, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxItems).map((x) => x.track);
}

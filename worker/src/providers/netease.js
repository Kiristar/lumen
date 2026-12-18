import { cleanTitle, toSimpleCjk, scoreCandidate, normalizeLyricsPayload } from '../matching.js';

const NE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Referer: 'https://music.163.com/',
};

async function fetchJson(url, init = {}, timeoutMs = 6000) {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(to);
  }
}

export async function fetchNetEase(query) {
  const clean = cleanTitle(query.track || '');
  const artist = query.artists?.[0] || '';
  if (!clean) return null;

  const keyword = toSimpleCjk(`${clean} ${artist}`).trim();
  const searchData = await fetchJson('https://music.163.com/api/cloudsearch/pc', {
    method: 'POST',
    headers: {
      ...NE_HEADERS,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ s: keyword, type: '1', limit: '8', offset: '0' }),
  });

  const songs = searchData?.result?.songs;
  if (!Array.isArray(songs) || !songs.length) return null;

  const scored = [];
  for (let i = 0; i < songs.length; i++) {
    const s = songs[i];
    const cand = {
      id: s.id,
      name: s.name || '',
      aliases: [...(s.alia || []), ...(s.tns || [])],
      artists: (s.ar || []).flatMap(a => [a.name, ...(a.alias || []), ...(a.tns || [])]).filter(Boolean),
      displayArtists: (s.ar || []).map(a => a.name).filter(Boolean),
      album: s.al?.name || '',
      duration: s.dt ? Math.round(s.dt / 1000) : 0,
    };
    const score = scoreCandidate(cand, query, i);
    if (score >= 55) scored.push({ cand, score });
  }

  if (!scored.length) return null;
  scored.sort((a, b) => b.score - a.score);

  // Try top 2 qualifying candidates in case the #1 candidate lacks synced lyrics
  let bestPlain = null;
  for (const { cand, score } of scored.slice(0, 2)) {
    const lyData = await fetchJson(`https://music.163.com/api/song/lyric?id=${encodeURIComponent(cand.id)}&lv=-1&tv=-1`, {
      headers: NE_HEADERS,
    });
    if (!lyData) continue;
    if (lyData.nolyric) continue;
    if (lyData.uncollected) continue;

    const norm = normalizeLyricsPayload(lyData?.lrc?.lyric, lyData?.tlyric?.lyric);
    if (!norm) continue;

    const result = {
      source: 'netease',
      sourceLabel: '網易雲音樂',
      ...norm,
      score,
      matched: {
        id: String(cand.id),
        name: cand.name,
        artists: cand.displayArtists,
        duration: cand.duration,
        score: Math.round(score),
      },
    };
    if (norm.synced || norm.instrumental) return result;
    if (norm.plain && !bestPlain) bestPlain = result;
  }

  return bestPlain;
}

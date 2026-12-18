import { cleanTitle, toSimpleCjk, scoreCandidate, normalizeLyricsPayload } from '../matching.js';

const QQ_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Referer: 'https://y.qq.com/',
};

async function fetchJson(url, timeoutMs = 6000) {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: QQ_HEADERS, signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(to);
  }
}

export async function fetchQQMusic(query) {
  const clean = cleanTitle(query.track || '');
  const artist = query.artists?.[0] || '';
  if (!clean) return null;

  const keyword = toSimpleCjk(`${clean} ${artist}`).trim();
  const searchUrl = `https://c.y.qq.com/soso/fcgi-bin/client_search_cp?w=${encodeURIComponent(keyword)}&format=json&p=1&n=8`;
  const searchData = await fetchJson(searchUrl);
  const list = searchData?.data?.song?.list;
  if (!Array.isArray(list) || !list.length) return null;

  const scored = [];
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (!s.songmid) continue;
    const singers = (s.singer || []).map(x => x.name).filter(Boolean);
    const cand = {
      mid: s.songmid,
      name: s.songname || '',
      aliases: s.songname_hilight ? [] : [],
      artists: singers,
      album: s.albumname || '',
      duration: Number(s.interval) || 0,
    };
    const score = scoreCandidate(cand, query, i);
    if (score >= 55) scored.push({ cand, score });
  }

  if (!scored.length) return null;
  scored.sort((a, b) => b.score - a.score);

  let bestPlain = null;
  for (const { cand, score } of scored.slice(0, 2)) {
    const lyUrl = `https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=${encodeURIComponent(cand.mid)}&format=json&nobase64=1`;
    const lyData = await fetchJson(lyUrl);
    if (!lyData || lyData.retcode !== 0) continue;

    const norm = normalizeLyricsPayload(lyData.lyric, lyData.trans);
    if (!norm) continue;

    const result = {
      source: 'qqmusic',
      sourceLabel: 'QQ 音樂',
      ...norm,
      score,
      matched: {
        mid: cand.mid,
        name: cand.name,
        artists: cand.artists,
        duration: cand.duration,
        score: Math.round(score),
      },
    };
    if (norm.synced || norm.instrumental) return result;
    if (norm.plain && !bestPlain) bestPlain = result;
  }

  return bestPlain;
}

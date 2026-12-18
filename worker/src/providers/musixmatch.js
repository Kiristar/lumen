import { cleanTitle, normalizeLyricsPayload } from '../matching.js';

const MXM_BASE = 'https://api.musixmatch.com/ws/1.1';
const MXM_TRUNCATED_RE = /this lyrics is not for commercial use|\*{5,}/i;

async function mxmCall(method, params, apiKey, timeoutMs = 6000) {
  const q = new URLSearchParams({ ...params, apikey: apiKey, format: 'json' });
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${MXM_BASE}/${method}?${q}`, { signal: ctrl.signal });
    if (!res.ok) return null;
    const j = await res.json();
    const code = j?.message?.header?.status_code;
    if (code !== 200) return null;
    return j?.message?.body || null;
  } catch {
    return null;
  } finally {
    clearTimeout(to);
  }
}

/**
 * Official Musixmatch Pro API provider (enabled when env.MUSIXMATCH_API_KEY is configured).
 * Prioritizes exact ISRC lookup via `track.subtitle.get`, then falls back to `matcher.subtitle.get`.
 */
export async function fetchMusixmatch(query, apiKey) {
  if (!apiKey) return null;

  const isrc = (query.isrc || '').trim();
  const track = cleanTitle(query.track || '');
  const artist = (query.artists?.[0] || '').trim();
  const dur = Number(query.duration) || 0;

  let subtitleBody = null;
  let matchScore = 100;

  // 1. Exact ISRC synced subtitle lookup
  if (isrc) {
    const body = await mxmCall('track.subtitle.get', {
      track_isrc: isrc,
      subtitle_format: 'lrc',
    }, apiKey);
    subtitleBody = body?.subtitle?.subtitle_body || null;
    if (subtitleBody) matchScore = 120;
  }

  // 2. Track + artist + duration matcher synced subtitle lookup
  if (!subtitleBody && track && artist) {
    const params = {
      q_track: track,
      q_artist: artist,
      subtitle_format: 'lrc',
    };
    if (dur > 0) {
      params.f_subtitle_length = String(Math.round(dur));
      params.f_subtitle_length_max_deviation = '6';
    }
    const body = await mxmCall('matcher.subtitle.get', params, apiKey);
    subtitleBody = body?.subtitle?.subtitle_body || null;
    if (subtitleBody) matchScore = 105;
  }

  if (subtitleBody && !MXM_TRUNCATED_RE.test(subtitleBody)) {
    const norm = normalizeLyricsPayload(subtitleBody, null);
    if (norm && (norm.synced || norm.instrumental)) {
      return {
        source: 'musixmatch',
        sourceLabel: 'Musixmatch',
        ...norm,
        score: matchScore,
        matched: { name: query.track, artists: query.artists, isrc: isrc || undefined },
      };
    }
  }

  // 3. Plain lyrics fallback (reject 30% free-tier truncated stubs)
  if (track && artist) {
    const body = await mxmCall('matcher.lyrics.get', {
      q_track: track,
      q_artist: artist,
      ...(isrc ? { track_isrc: isrc } : {}),
    }, apiKey);
    const plain = body?.lyrics?.lyrics_body || '';
    if (plain && !MXM_TRUNCATED_RE.test(plain)) {
      const norm = normalizeLyricsPayload(plain, null);
      if (norm && (norm.plain || norm.instrumental)) {
        return {
          source: 'musixmatch',
          sourceLabel: 'Musixmatch',
          ...norm,
          score: 70,
          matched: { name: query.track, artists: query.artists, isrc: isrc || undefined },
        };
      }
    }
  }

  return null;
}

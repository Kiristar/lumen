import { fetchMusixmatch } from './providers/musixmatch.js';
import { fetchNetEase } from './providers/netease.js';
import { fetchQQMusic } from './providers/qqmusic.js';

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean);
  const allowOrigin = allowed.includes('*') ? '*' : (allowed.includes(origin) ? origin : allowed[0] || '*');
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Lumen-Key',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
  });
}

function pickBestResult(candidates) {
  const valid = candidates.filter(Boolean);
  if (!valid.length) return null;

  const rankValue = r => {
    let v = r.score || 0;
    if (r.synced) v += 100;
    else if (r.instrumental) v += 60;
    else if (r.plain) v += 25;
    // Prefer bilingual translation when synced match quality is close
    if (r.synced && r.hasTranslation) v += 12;
    return v;
  };

  valid.sort((a, b) => rankValue(b) - rankValue(a));
  return valid[0];
}

export async function aggregateLyrics(query, env = {}) {
  // 1. Official Musixmatch Pro API (if configured) — supports exact ISRC lookup
  if (env.MUSIXMATCH_API_KEY) {
    const mxm = await fetchMusixmatch(query, env.MUSIXMATCH_API_KEY);
    if (mxm && (mxm.synced || mxm.instrumental)) return mxm;
  }

  // 2. Parallel query NetEase Cloud Music + QQ Music with strict matching
  const settled = await Promise.allSettled([
    fetchNetEase(query),
    fetchQQMusic(query),
  ]);
  const results = settled
    .filter(s => s.status === 'fulfilled' && s.value)
    .map(s => s.value);

  const best = pickBestResult(results);
  if (best) return best;

  return {
    source: 'none',
    sourceLabel: '',
    synced: null,
    plain: null,
    instrumental: false,
    hasTranslation: false,
  };
}

export default {
  async fetch(request, env, ctx) {
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== 'GET') {
      return jsonResponse({ error: 'Method not allowed' }, 405, cors);
    }

    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/health') {
      return jsonResponse({
        ok: true,
        service: 'lumen-lyrics-proxy',
        providers: [
          ...(env.MUSIXMATCH_API_KEY ? ['musixmatch'] : []),
          'netease',
          'qqmusic',
        ],
      }, 200, cors);
    }

    if (url.pathname !== '/lyrics') {
      return jsonResponse({ error: 'Not found' }, 404, cors);
    }

    // Optional shared key check
    const requiredKey = (env.ACCESS_KEY || '').trim();
    if (requiredKey) {
      const provided = request.headers.get('X-Lumen-Key') || url.searchParams.get('key') || '';
      if (provided !== requiredKey) {
        return jsonResponse({ error: 'Unauthorized' }, 401, cors);
      }
    }

    const track = (url.searchParams.get('track') || '').trim();
    const artistParam = (url.searchParams.get('artist') || '').trim();
    const artistsParam = (url.searchParams.get('artists') || '').trim();
    const album = (url.searchParams.get('album') || '').trim();
    const duration = Number(url.searchParams.get('duration')) || 0;
    const isrc = (url.searchParams.get('isrc') || '').trim();
    const trackId = (url.searchParams.get('trackId') || '').trim();
    const noCache = url.searchParams.get('nocache') === '1';

    if (!track && !isrc) {
      return jsonResponse({ error: 'Missing required parameter: track or isrc' }, 400, cors);
    }

    const artists = artistsParam
      ? artistsParam.split('|').map(s => s.trim()).filter(Boolean)
      : (artistParam ? [artistParam] : []);

    // Edge cache lookup (keyed without secret `key` param)
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const cacheKeyUrl = new URL(url.origin + '/lyrics');
    cacheKeyUrl.searchParams.set('v', '2');
    if (trackId) cacheKeyUrl.searchParams.set('trackId', trackId);
    if (isrc) cacheKeyUrl.searchParams.set('isrc', isrc);
    cacheKeyUrl.searchParams.set('track', track);
    cacheKeyUrl.searchParams.set('artists', artists.join('|'));
    if (duration) cacheKeyUrl.searchParams.set('duration', String(Math.round(duration)));
    const cacheKey = new Request(cacheKeyUrl.toString(), { method: 'GET' });

    if (cache && !noCache) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const hit = new Response(cached.body, cached);
        for (const [k, v] of Object.entries(cors)) hit.headers.set(k, v);
        hit.headers.set('X-Lumen-Cache', 'HIT');
        return hit;
      }
    }

    const result = await aggregateLyrics({ trackId, isrc, track, artists, album, duration }, env);
    const ttl = result.source === 'none' ? 43200 : 604800; // 12h for misses, 7d for hits
    const payload = {
      source: result.source,
      sourceLabel: result.sourceLabel,
      synced: result.synced || null,
      plain: result.plain || null,
      instrumental: !!result.instrumental,
      hasTranslation: !!result.hasTranslation,
      matched: result.matched || null,
    };

    const resp = jsonResponse(payload, 200, {
      ...cors,
      'Cache-Control': `public, max-age=${ttl}`,
      'X-Lumen-Cache': 'MISS',
    });

    if (cache && ctx?.waitUntil) {
      ctx.waitUntil(cache.put(cacheKey, resp.clone()));
    }

    return resp;
  },
};

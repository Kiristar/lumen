import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'Expected inline <script> in index.html');
const scriptCode = scriptMatch[1];

function createStubElement(tag = 'div') {
  const classes = new Set();
  return {
    tagName: tag.toUpperCase(),
    dataset: {},
    style: {
      setProperty() {},
      removeProperty() {},
    },
    children: [],
    classList: {
      add(...xs) { xs.forEach(x => classes.add(x)); },
      remove(...xs) { xs.forEach(x => classes.delete(x)); },
      toggle(x, force) {
        if (force === undefined) {
          if (classes.has(x)) { classes.delete(x); return false; }
          classes.add(x); return true;
        }
        if (force) classes.add(x); else classes.delete(x);
        return !!force;
      },
      contains(x) { return classes.has(x); },
    },
    textContent: '',
    innerHTML: '',
    hidden: false,
    clientHeight: 600,
    scrollHeight: 600,
    offsetWidth: 600,
    offsetHeight: 40,
    offsetTop: 0,
    value: '',
    lastElementChild: { textContent: '' },
    setAttribute() {},
    removeAttribute() {},
    append() {},
    prepend() {},
    remove() {},
    replaceChildren() {},
    addEventListener() {},
    querySelector() { return createStubElement(); },
    closest() { return null; },
    getContext() {
      return {
        fillRect() {},
        drawImage() {},
        getImageData() { return { data: new Uint8ClampedArray(16) }; },
        createRadialGradient() { return { addColorStop() {} }; },
        createLinearGradient() { return { addColorStop() {} }; },
        fillText() {},
      };
    },
    toDataURL() { return 'data:image/jpeg;base64,'; },
  };
}

function loadLumen(customFetch) {
  const elements = new Map();
  const getEl = sel => {
    if (!elements.has(sel)) elements.set(sel, createStubElement());
    return elements.get(sel);
  };
  const storage = new Map();
  const win = {
    top: null,
    self: null,
    innerWidth: 1280,
    innerHeight: 800,
    location: { origin: 'https://example.github.io', pathname: '/lumen/', href: 'https://example.github.io/lumen/', host: 'example.github.io', hash: '' },
    history: { replaceState() {} },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k),
    },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {},
    requestAnimationFrame() { return 1; },
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    performance: { now: () => 10000 },
    crypto: {
      getRandomValues: arr => arr.fill(1),
      subtle: null,
    },
    Image: class { set src(_) {} },
    EventSource: class { close() {} },
    URL,
    URLSearchParams,
    TextEncoder,
    TextDecoder,
    AbortController,
    btoa,
    atob,
    fetch: customFetch || (async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '' })),
    navigator: {},
    document: {
      documentElement: createStubElement('html'),
      head: createStubElement('head'),
      body: createStubElement('body'),
      hidden: false,
      title: '',
      fonts: null,
      querySelector: getEl,
      createElement: tag => createStubElement(tag),
      createDocumentFragment: () => createStubElement('frag'),
      createTextNode: () => ({}),
      addEventListener() {},
    },
  };
  win.top = win;
  win.self = win;
  win.window = win;
  win.globalThis = win;

  vm.runInNewContext(scriptCode, win, { filename: 'index.html' });
  return { Lumen: win.Lumen, appEl: getEl('#app'), srcLabel: getEl('#srcLabel') };
}

test('fixed LRCLIB scoreRec strictly rejects wrong title or wrong artist even with syncedLyrics', () => {
  const { Lumen } = loadLumen();
  const sig = { name: 'Blinding Lights', artists: ['The Weeknd'], album: 'After Hours', dur: 200 };

  // Previously this scored 100 - 30 - 25 = 45 >= 40 and caused wrong lyrics!
  const totallyWrong = {
    trackName: 'Completely Different Song',
    artistName: 'Some Random Artist',
    duration: 200,
    syncedLyrics: '[00:01.00]Wrong lyrics',
  };
  assert.ok(Lumen.scoreRec(totallyWrong, sig) < 0, 'Must reject totally wrong track');

  // Wrong artist with same short title -> must reject
  const wrongArtist = {
    trackName: 'Blinding Lights',
    artistName: 'Piano Cover Band',
    duration: 200,
    syncedLyrics: '[00:01.00]Wrong artist',
  };
  assert.ok(Lumen.scoreRec(wrongArtist, sig) < 0, 'Must reject wrong artist');

  // Cover version -> must reject
  const cover = {
    trackName: 'Blinding Lights (Karaoke Cover)',
    artistName: 'The Weeknd',
    duration: 200,
    syncedLyrics: '[00:01.00]Cover',
  };
  assert.ok(Lumen.scoreRec(cover, sig) < 0, 'Must reject karaoke cover');

  // Exact match -> high positive score
  const exact = {
    trackName: 'Blinding Lights',
    artistName: 'The Weeknd',
    albumName: 'After Hours',
    duration: 200,
    syncedLyrics: '[00:12.00]Yeah',
  };
  assert.ok(Lumen.scoreRec(exact, sig) >= 100, 'Exact match should score >= 100');
});

test('anti-dropout grace state machine holds active track across brief 204 glitches and recovers', () => {
  const { Lumen, appEl } = loadLumen();
  const track = { id: 't1', name: '晴天', artists: [{ name: 'Jay Chou' }], album: { name: '葉惠美' }, duration_ms: 269000 };

  // Start active playback at t = 10000
  Object.assign(Lumen.pb, { key: 't1', item: track, type: 'track', playing: true, progress: 60000, at: 10000, duration: 269000 });
  Lumen.resetEmptyGrace();

  // Simulate 4 brief empty polls over 8 seconds (well within 15s / 5-streak grace window)
  for (let i = 0; i < 4; i++) {
    const delay = Lumen.handleEmptyPlayback(12000 + i * 2000);
    assert.equal(Lumen.pb.item?.id, 't1', `Track must stay active on transient empty poll #${i + 1}`);
    assert.equal(delay, 2000, 'Should re-poll rapidly (2s) during grace window instead of 7s');
    assert.equal(appEl.classList.contains('net-syncing'), true);
  }

  // Once sustained empty exceeds >= 5 polls AND >= 15s (at t = 28000, elapsed = 16000ms), transition to idle
  const idleDelay = Lumen.handleEmptyPlayback(28000);
  assert.equal(Lumen.pb.item, null, 'Should transition to idle after sustained empty period');
  assert.equal(idleDelay, 7000, 'Idle poll interval returns to 7s');
  assert.equal(appEl.classList.contains('net-syncing'), false);
});

test('findLyrics uses configured proxy first and falls back to LRCLIB when proxy returns none', async () => {
  const calls = [];
  const fakeFetch = async url => {
    calls.push(String(url));
    if (String(url).startsWith('https://proxy.example/lyrics')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          source: 'qqmusic',
          sourceLabel: 'QQ 音樂',
          synced: '[00:05.00]故事的小黃花',
          plain: null,
          instrumental: false,
        }),
      };
    }
    return { ok: false, status: 404, json: async () => null };
  };

  const { Lumen } = loadLumen(fakeFetch);
  Lumen.prefs.proxyUrl = 'https://proxy.example';
  const res = await Lumen.findLyrics({ id: 'tr1', isrc: 'TWK970300103', name: '晴天', artists: ['Jay Chou'], album: '葉惠美', dur: 269 });
  assert.equal(res.source, 'qqmusic');
  assert.equal(res.sourceLabel, 'QQ 音樂');
  assert.ok(res.synced.includes('故事的小黃花'));
  assert.equal(calls.length, 1, 'Should not call LRCLIB when proxy returns synced lyrics');
  assert.ok(calls[0].includes('isrc=TWK970300103'), 'Should forward Spotify ISRC to proxy');
});

test('findLyrics falls back to LRCLIB when proxy returns none or fails', async () => {
  const fakeFetch = async url => {
    const u = String(url);
    if (u.startsWith('https://proxy.example/lyrics')) {
      return { ok: true, status: 200, json: async () => ({ source: 'none', synced: null, plain: null, instrumental: false }) };
    }
    if (u.startsWith('https://lrclib.net/api/get')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          trackName: 'Rare Indie Track',
          artistName: 'Indie Band',
          duration: 180,
          syncedLyrics: '[00:10.00]Hello world',
        }),
      };
    }
    return { ok: false, status: 404, json: async () => null };
  };

  const { Lumen } = loadLumen(fakeFetch);
  Lumen.prefs.proxyUrl = 'https://proxy.example';
  const res = await Lumen.findLyrics({ id: 'tr2', isrc: '', name: 'Rare Indie Track', artists: ['Indie Band'], album: 'EP', dur: 180 });
  assert.equal(res.source, 'lrclib');
  assert.equal(res.sourceLabel, 'LRCLIB');
  assert.ok(res.synced.includes('Hello world'));
});

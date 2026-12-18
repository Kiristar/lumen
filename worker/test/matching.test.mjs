import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toSimpleCjk,
  cleanTitle,
  scoreCandidate,
  normalizeLyricsPayload,
  isArtistMatch,
  isTitleMatch,
} from '../src/matching.js';
import worker from '../src/index.js';

test('toSimpleCjk normalizes Traditional Chinese song titles & artists', () => {
  assert.equal(toSimpleCjk('說好不哭'), '说好不哭');
  assert.equal(toSimpleCjk('紅豆'), '红豆');
  assert.equal(toSimpleCjk('周杰倫'), '周杰伦');
  assert.equal(toSimpleCjk('陳奕迅'), '陈奕迅');
});

test('isArtistMatch maps Spotify English artist names to CJK names', () => {
  assert.equal(isArtistMatch(['Jay Chou'], ['周杰伦']).ok, true);
  assert.equal(isArtistMatch(['Faye Wong'], ['王菲']).ok, true);
  assert.equal(isArtistMatch(['Kenshi Yonezu'], ['米津玄師']).ok, true);
  assert.equal(isArtistMatch(['Jay Chou'], ['RyaVocal']).ok, false);
});

test('isTitleMatch rejects unrelated short/long titles while accepting cleaned variants', () => {
  assert.equal(isTitleMatch('說好不哭 (with 五月天阿信)', '说好不哭 (with 五月天阿信)').ok, true);
  assert.equal(isTitleMatch('Blinding Lights - Single Version', 'Blinding Lights').ok, true);
  assert.equal(isTitleMatch('光', '流光溢彩的夜晚').ok, false);
  assert.equal(isTitleMatch('晴天', '七里香').ok, false);
});

test('scoreCandidate accepts original studio track and rejects covers/piano/wrong duration', () => {
  const query = {
    track: '說好不哭',
    artists: ['Jay Chou'],
    album: '說好不哭',
    duration: 222,
  };

  // Original on QQ Music
  const originalScore = scoreCandidate({
    name: '说好不哭 (with 五月天阿信)',
    artists: ['周杰伦'],
    album: '说好不哭（with 五月天阿信）',
    duration: 222,
  }, query, 0);
  assert.ok(originalScore >= 75, `expected >= 75, got ${originalScore}`);

  // NetEase cover by random uploader -> MUST reject
  const coverScore = scoreCandidate({
    name: '说好不哭',
    artists: ['黑胶放映厅'],
    album: '说好不哭',
    duration: 220,
  }, query, 0);
  assert.equal(coverScore, -Infinity);

  // Piano cover mentioning original artist -> MUST reject
  const pianoScore = scoreCandidate({
    name: '说好不哭 (钢琴版) [原唱: 周杰伦]',
    artists: ['贵族钢琴轻音乐'],
    album: '钢琴轻音乐',
    duration: 214,
  }, query, 1);
  assert.equal(pianoScore, -Infinity);

  // Duration mismatch > 6s -> MUST reject
  const wrongDur = scoreCandidate({
    name: '说好不哭',
    artists: ['周杰伦'],
    album: '说好不哭',
    duration: 245,
  }, query, 0);
  assert.equal(wrongDur, -Infinity);

  // Live version penalized heavily compared to studio version
  const liveScore = scoreCandidate({
    name: '说好不哭 (Live 演唱会)',
    artists: ['周杰伦'],
    album: '嘉年华演唱会',
    duration: 220,
  }, query, 1);
  assert.ok(liveScore < originalScore - 20);
});

test('normalizeLyricsPayload merges bilingual translation lines and decodes HTML entities', () => {
  const main = `[00:00.00]作词 : Max Martin
[00:12.50]I&apos;ve been tryna call
[00:16.20]I&apos;ve been on my own for long enough`;
  const trans = `[00:00.00]
[00:12.52]我一直在给你打电话
[00:16.20]我独自一人太久了`;

  const res = normalizeLyricsPayload(main, trans);
  assert.equal(res.instrumental, false);
  assert.equal(res.hasTranslation, true);
  assert.ok(res.synced.includes("[00:12.50]I've been tryna call\n[00:12.50]我一直在给你打电话"));
  assert.ok(res.synced.includes("[00:16.20]I've been on my own for long enough\n[00:16.20]我独自一人太久了"));
});

test('normalizeLyricsPayload detects instrumental placeholder lyrics', () => {
  const res = normalizeLyricsPayload('[00:00.00]纯音乐，请欣赏', '');
  assert.equal(res.instrumental, true);
  assert.equal(res.synced, null);
});

test('worker /health and ACCESS_KEY auth work properly', async () => {
  const healthRes = await worker.fetch(new Request('https://example.workers.dev/health'), {
    ALLOWED_ORIGINS: '*',
    MUSIXMATCH_API_KEY: 'dummy',
  });
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.deepEqual(health.providers, ['musixmatch', 'netease', 'qqmusic']);

  const unauthRes = await worker.fetch(new Request('https://example.workers.dev/lyrics?track=test'), {
    ACCESS_KEY: 'secret123',
  });
  assert.equal(unauthRes.status, 401);

  const missingParam = await worker.fetch(new Request('https://example.workers.dev/lyrics', {
    headers: { 'X-Lumen-Key': 'secret123' },
  }), {
    ACCESS_KEY: 'secret123',
  });
  assert.equal(missingParam.status, 400);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { attachSceneSequence, beatForTime, TEAROOM_ENTRY_BEATS, TEAROOM_ENTRY_PLAYBACK_RATE, TEAROOM_IDLE_ANNOUNCE, TEAROOM_ENTRY_ANNOUNCE } from './motion.mjs';

class TrackedTarget extends EventTarget {
  handlers = new Map();
  addEventListener(name, fn, options) {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set());
    this.handlers.get(name).add(fn);
    super.addEventListener(name, fn, options);
  }
  removeEventListener(name, fn, options) {
    this.handlers.get(name)?.delete(fn);
    super.removeEventListener(name, fn, options);
  }
  count() { return [...this.handlers.values()].reduce((n, values) => n + values.size, 0); }
  fire(name) { this.dispatchEvent(new Event(name)); }
  capture(name) { return [...(this.handlers.get(name) || [])]; }
}

class FakeVideo extends TrackedTarget {
  tagName = 'VIDEO';
  attributes = new Map();
  currentSrc = '';
  currentTime = 0;
  duration = NaN;
  paused = true;
  ended = false;
  error = null;
  readyState = 0;
  playCalls = 0;
  loadCalls = 0;
  pauseCalls = 0;
  nextPlay = null;
  constructor(document) { super(); this.ownerDocument = document; }
  get src() { return this.attributes.get('src') || ''; }
  set src(value) { this.attributes.set('src', new URL(value, this.ownerDocument.baseURI).href); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  load() {
    ++this.loadCalls;
    this.currentSrc = this.src;
    this.currentTime = 0;
    this.duration = NaN;
    this.paused = true;
    this.ended = false;
    this.error = null;
    this.readyState = this.src ? 1 : 0;
  }
  play() {
    ++this.playCalls;
    this.currentSrc = this.src;
    this.duration = 8.04;
    this.readyState = 4;
    this.paused = false;
    return this.nextPlay || Promise.resolve();
  }
  pause() { ++this.pauseCalls; this.paused = true; }
}

class FakeCanvas extends TrackedTarget {
  hidden = true;
  width = 0;
  height = 0;
  draws = 0;
  offsetWidth = 720;
  classes = new Set();
  classList = {
    add: name => this.classes.add(name),
    remove: name => this.classes.delete(name),
    contains: name => this.classes.has(name)
  };
  getContext() { return { drawImage: () => { this.draws++; } }; }
  fireTransitionEnd(propertyName = 'opacity') {
    const event = new Event('transitionend');
    event.propertyName = propertyName;
    this.dispatchEvent(event);
  }
}

function fixture(matches = false, hold = true) {
  const reduced = new TrackedTarget(); reduced.matches = matches;
  const document = new TrackedTarget(); document.hidden = false;
  document.baseURI = 'https://fixture.invalid/journey/index.html';
  document.defaultView = { matchMedia(query) { assert.equal(query, '(prefers-reduced-motion: reduce)'); return reduced; } };
  const video = new FakeVideo(document), poster = { tagName: 'IMG', ownerDocument: document, src: '' };
  const states = [], completions = [], beats = [];
  const frameHold = hold ? new FakeCanvas() : null;
  video.videoWidth = 720; video.videoHeight = 1280;
  let callback;
  video.requestVideoFrameCallback = fn => { callback = fn; return 1; };
  video.cancelVideoFrameCallback = () => { callback = null; };
  video.presentFrame = () => { const fn = callback; callback = null; fn?.(); };
  const player = attachSceneSequence(video, poster, {
    frameHold,
    onState: value => states.push(value),
    onComplete: value => completions.push(value),
    onBeat: value => beats.push(value)
  });
  return { video, poster, reduced, document, states, completions, beats, player, frameHold };
}

const clip = (id, loop = false) => ({ id, src: `${id}.mp4`, poster: `${id}.jpg`, loop });
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function finish(video) {
  video.currentTime = video.duration;
  video.paused = true;
  video.ended = true;
  video.fire('pause'); video.fire('ended');
}

test('fixture: scene sequence preserves frame across video switches, controls dynamic muted audio and supports optional beat callbacks', async () => {
  const { video, poster, states, completions, beats, frameHold, player } = fixture(false, true);
  const sampleBeats = [
    { id: 'beat1', from: 0.4, to: 8.066, caption: '第一句', announce: '第一幕' },
    { id: 'beat2', from: 8.8, to: 15.167, caption: '第二句', announce: '第二幕' },
    { id: 'beat3', from: 15.9, caption: '', announce: '尾聲' }
  ];
  // 1. Static poster scene (no video src, stays muted, never traps frameHold)
  player.setScene({ id: 'home-static', src: null, poster: 'cover-tea-fan-poster.jpg', loop: false, preserveFrame: true, muted: true });
  assert.equal(video.autoplay, false);
  assert.equal(video.muted, true);
  assert.equal(video.defaultMuted, true);
  assert.equal(video.playsInline, true);
  assert.equal(video.preload, 'none');
  assert.equal(video.playbackRate, 1);
  assert.equal(frameHold.hidden, true);
  assert.equal(await player.play(), false);
  assert.equal(poster.src, 'https://fixture.invalid/journey/cover-tea-fan-poster.jpg');

  // 1b. Looping muted fan cover scene sets loop=true, muted=true, autoplay=true and plays
  player.setScene({ id: 'home', src: 'cover-tea-fan-loop.mp4', poster: 'cover-tea-fan-poster.jpg', loop: true, preserveFrame: false, muted: true });
  assert.equal(video.loop, true);
  assert.equal(video.muted, true);
  assert.equal(video.autoplay, true);
  assert.equal(await player.play(), true);
  assert.equal(video.hidden, false);
  assert.equal(states.at(-1).state, 'playing');

  // 2. Entry video with unmuted native Cantonese audio & dynamic setMuted toggle
  player.setScene({ id: 'entry', src: 'entry-intro-v26.mp4', poster: 'entry-intro-v26-poster.jpg', loop: false, preserveFrame: false, playbackRate: TEAROOM_ENTRY_PLAYBACK_RATE, muted: false, beats: sampleBeats });
  assert.equal(video.loop, false);
  assert.equal(video.autoplay, false);
  assert.equal(video.playbackRate, TEAROOM_ENTRY_PLAYBACK_RATE);
  assert.equal(video.defaultPlaybackRate, TEAROOM_ENTRY_PLAYBACK_RATE);
  assert.equal(video.muted, false);
  assert.equal(video.defaultMuted, false);
  assert.equal(video.getAttribute('muted'), null);
  assert.equal(beats.at(-1).beat.id, 'beat0');
  assert.equal(beats.at(-1).beat.caption, '');

  assert.equal(await player.play(), true);
  assert.equal(video.muted, false);
  assert.equal(video.hidden, false);
  assert.equal(states.at(-1).state, 'playing');
  assert.equal(player.setMuted(true), true);
  assert.equal(video.muted, true);
  assert.equal(video.getAttribute('muted'), '');
  assert.equal(player.setMuted(false), true);
  assert.equal(video.muted, false);
  assert.equal(video.getAttribute('muted'), null);

  // Beat callback fires at boundaries and clears in gaps
  video.currentTime = 0.2; video.fire('timeupdate');
  assert.equal(beats.length, 1);
  video.currentTime = 0.4; video.fire('timeupdate');
  assert.equal(beats.at(-1).beat.id, 'beat1');
  video.currentTime = 8.066; video.fire('timeupdate');
  assert.equal(beats.at(-1).beat.id, 'beat1-gap');
  assert.equal(beats.at(-1).beat.caption, '');
  video.currentTime = 8.8; video.fire('timeupdate');
  assert.equal(beats.at(-1).beat.id, 'beat2');
  video.currentTime = 15.9; video.fire('timeupdate');
  assert.equal(beats.at(-1).beat.id, 'beat3');
  assert.equal(beats.at(-1).beat.caption, '');

  // 3. Natural end -> video-to-video preserveFrame soft fade-out -> static desk poster resets muted=true
  finish(video); video.fire('ended');
  assert.deepEqual(completions, [{ id: 'entry', reason: 'ended' }]);
  player.setScene({ id: 'ritual', src: 'tea-ritual-ink.mp4', poster: 'seat-end-v26.jpg', loop: false, preserveFrame: true });
  assert.equal(video.muted, true);
  assert.equal(video.playbackRate, 1);
  assert.equal(frameHold.hidden, false);
  assert.equal(frameHold.classList.contains('is-fading'), false);
  assert.equal(frameHold.draws, 1);
  await player.play();
  assert.equal(frameHold.hidden, false, 'hold stays until new video paints its first frame');
  video.presentFrame();
  assert.equal(frameHold.classList.contains('is-fading'), true, 'soft fade-out begins once first frame is painted');
  assert.deepEqual(states.at(-1), { id: 'ritual', state: 'playing' });
  frameHold.fireTransitionEnd('transform');
  assert.equal(frameHold.hidden, false, 'ignores unrelated property transitionend');
  frameHold.fireTransitionEnd('opacity');
  assert.equal(frameHold.hidden, true);
  assert.equal(frameHold.count(), 0);

  player.setScene({ id: 'desk', src: null, poster: 'seat-end-v26.jpg', loop: false, preserveFrame: true });
  assert.equal(video.muted, true);
  assert.equal(frameHold.hidden, true, 'static poster scene never traps frameHold');
  assert.equal(poster.src, 'https://fixture.invalid/journey/seat-end-v26.jpg');
  // Re-setting a scene with the same poster URL does not redundantly reassign poster.src
  let posterWrites = 0;
  let currentPoster = poster.src;
  Object.defineProperty(poster, 'src', {
    get() { return currentPoster; },
    set(v) { posterWrites++; currentPoster = v; }
  });
  player.setScene({ id: 'desk2', src: null, poster: 'seat-end-v26.jpg', loop: false });
  assert.equal(posterWrites, 0, 'skips redundant poster.src reassignment when already set');
  player.destroy();
  assert.equal(frameHold.width, 0);
});

test('fixture: skip cancels entry playback, clears frame-hold and notifies once', async () => {
  const { video, states, completions, frameHold, player } = fixture(false, true);
  const pending = deferred();
  player.setScene({ id: 'home', src: 'tea-door-idle.mp4', poster: 'tea-door.jpg', loop: true });
  await player.play();
  player.setScene({ id: 'entry', src: 'tea-entry-walkin.mp4', poster: 'tea-door.jpg', loop: false, preserveFrame: true, beats: TEAROOM_ENTRY_BEATS });
  video.nextPlay = pending.promise;
  const result = player.play();
  assert.equal(player.skip(), true);
  assert.equal(player.skip(), false);
  pending.resolve();
  assert.equal(await result, false);
  assert.equal(frameHold.hidden, true);
  assert.equal(video.src, '');
  assert.equal(states.at(-1).state, 'skipped');
  assert.deepEqual(completions, [{ id: 'entry', reason: 'skipped' }]);
  player.destroy();
});

test('fixture: initial and dynamic reduced motion unload video, clear frame-hold and never assign src', async () => {
  const { video, reduced, states, player } = fixture(true, true);
  player.setScene(clip('home', true));
  assert.equal(video.autoplay, false);
  assert.equal(await player.play(), false);
  assert.equal(video.src, ''); assert.equal(video.playCalls, 0);
  assert.equal(states.at(-1).state, 'reduced');
  reduced.matches = false; reduced.fire('change');
  assert.equal(await player.play(), true);
  assert.equal(video.autoplay, true);
  assert.equal(video.hidden, false);
  reduced.matches = true; reduced.fire('change');
  assert.equal(video.autoplay, false);
  assert.equal(video.src, ''); assert.equal(video.hidden, true);
  assert.equal(states.at(-1).state, 'reduced');
  player.destroy();
});

test('fixture: blocked autoplay, media error and 12s stalled load degrade safely without sticking controls', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const name of ['NotAllowedError', 'NotSupportedError']) {
    const { video, states, frameHold, player } = fixture(false, true);
    player.setScene(clip('entry'));
    const pending = deferred(); video.nextPlay = pending.promise;
    const p = player.play();
    pending.reject(Object.assign(new Error('fixture'), { name }));
    assert.equal(await p, false);
    assert.equal(states.at(-1).state, name === 'NotAllowedError' ? 'blocked' : 'error');
    assert.equal(video.hidden, true);
    assert.equal(frameHold.hidden, true);
    player.destroy();
  }
  const { video, states, frameHold, player } = fixture(false, true);
  player.setScene(clip('home', true)); await player.play();
  const slow = deferred(); video.nextPlay = slow.promise;
  player.setScene({ ...clip('entry'), preserveFrame: true });
  const p = player.play();
  t.mock.timers.tick(11999); assert.equal(states.at(-1).state, 'loading');
  t.mock.timers.tick(1); assert.equal(states.at(-1).state, 'error');
  assert.equal(video.src, ''); assert.equal(frameHold.hidden, true);
  slow.resolve(); assert.equal(await p, false);
  player.destroy();
});

test('fixture: visibilitychange pauses and cancels pending reveal; visible again waits for explicit play', async () => {
  const { video, document, frameHold, states, player } = fixture(false, true);
  player.setScene(clip('entry')); await player.play();
  player.setScene({ ...clip('desk', true), preserveFrame: true }); await player.play();
  document.hidden = true; document.fire('visibilitychange');
  video.presentFrame();
  assert.equal(video.paused, true);
  assert.equal(frameHold.hidden, false);
  assert.equal(states.at(-1).state, 'paused');
  document.hidden = false; document.fire('visibilitychange');
  assert.equal(video.paused, true, 'does not auto-play without explicit caller resume');
  await player.play(); video.presentFrame();
  assert.equal(frameHold.classList.contains('is-fading'), true);
  frameHold.fireTransitionEnd('opacity');
  assert.equal(frameHold.hidden, true);
  assert.equal(states.at(-1).state, 'playing');
  player.destroy();
});

test('fixture: soft fade-out cleans up via fallback timer, handles mid-fade re-entry/skip/reduced-motion/destroy without leaking listeners', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { video, reduced, frameHold, player } = fixture(false, true);
  player.setScene(clip('home', true)); await player.play();
  player.setScene({ ...clip('entry'), preserveFrame: true }); await player.play();
  video.presentFrame();
  assert.equal(frameHold.classList.contains('is-fading'), true);
  assert.equal(frameHold.count(), 1);
  // Fallback timeout hides and removes transitionend listener if CSS transitionend never fires
  t.mock.timers.tick(339);
  assert.equal(frameHold.hidden, false);
  t.mock.timers.tick(1);
  assert.equal(frameHold.hidden, true);
  assert.equal(frameHold.classList.contains('is-fading'), false);
  assert.equal(frameHold.width, 0);
  assert.equal(frameHold.count(), 0);

  // Re-entry mid-fade cancels old timer & keeps new captured frame intact
  player.setScene({ ...clip('desk', true), preserveFrame: true }); await player.play();
  video.presentFrame();
  assert.equal(frameHold.classList.contains('is-fading'), true);
  t.mock.timers.tick(120);
  player.setScene({ ...clip('entry2'), preserveFrame: true });
  assert.equal(frameHold.hidden, false, 'new captured frame stays visible');
  assert.equal(frameHold.classList.contains('is-fading'), false);
  assert.equal(frameHold.count(), 0, 'old transitionend listener removed before new fade');
  t.mock.timers.tick(300);
  assert.equal(frameHold.hidden, false, 'stale fade timer from previous scene must not hide new hold');

  // Mid-fade skip cleans up immediately
  await player.play(); video.presentFrame();
  assert.equal(frameHold.count(), 1);
  assert.equal(player.skip(), true);
  assert.equal(frameHold.hidden, true);
  assert.equal(frameHold.count(), 0);

  // Mid-fade reduced-motion toggle cleans up immediately
  player.setScene(clip('home', true)); await player.play();
  player.setScene({ ...clip('desk', true), preserveFrame: true }); await player.play();
  video.presentFrame();
  assert.equal(frameHold.count(), 1);
  reduced.matches = true; reduced.fire('change');
  assert.equal(frameHold.hidden, true);
  assert.equal(frameHold.count(), 0);

  // Mid-fade destroy cleans up all listeners and timers
  reduced.matches = false; reduced.fire('change');
  player.setScene(clip('home', true)); await player.play();
  player.setScene({ ...clip('desk', true), preserveFrame: true }); await player.play();
  video.presentFrame();
  assert.equal(frameHold.count(), 1);
  player.destroy();
  assert.equal(frameHold.hidden, true);
  assert.equal(frameHold.width, 0);
  assert.equal(frameHold.count(), 0);
  t.mock.timers.tick(500);
});

test('fixture: invalid or cross-origin media descriptors fail closed before disturbing active playback', async () => {
  const { video, states, player } = fixture(false, false);
  player.setScene(clip('home', true)); await player.play();
  const src = video.src, loads = video.loadCalls;
  for (const invalid of [
    { ...clip('bad'), id: '' }, { ...clip('bad'), loop: 'false' },
    { ...clip('bad'), muted: 'true' },
    { ...clip('bad'), src: 'https://other.invalid/a.mp4' },
    { ...clip('bad'), src: 'javascript:alert(1)' },
    { ...clip('bad'), poster: 'data:image/svg+xml,<svg/>' },
    { ...clip('bad'), src: 'data:text/html;base64,AA==' },
    { ...clip('bad'), src: 'https://name:secret@fixture.invalid/a.mp4' }
  ]) assert.throws(() => player.setScene(invalid), TypeError);
  assert.equal(video.src, src); assert.equal(video.loadCalls, loads);
  assert.equal(states.at(-1).state, 'playing');
  player.destroy();
});

test('fixture: unavailable canvas context and fallback rAF reveal work safely; remount/destroy remove all listeners', async () => {
  const { video, poster, document, reduced, frameHold, player } = fixture(false, true);
  player.setScene(clip('entry')); await player.play();
  frameHold.getContext = () => { throw new Error('no context'); };
  player.setScene({ ...clip('desk', true), preserveFrame: true }); await player.play();
  assert.equal(frameHold.hidden, true); assert.equal(video.hidden, false);

  // Fallback rAF path when requestVideoFrameCallback is absent
  let pending;
  video.requestVideoFrameCallback = undefined;
  document.defaultView.requestAnimationFrame = fn => { pending = fn; return 1; };
  document.defaultView.cancelAnimationFrame = () => { pending = null; };
  const hold2 = { hidden: true, width: 0, height: 0, getContext: () => ({ drawImage() {} }) };
  const next = attachSceneSequence(video, poster, { frameHold: hold2, onState() {}, onComplete() {} });
  next.setScene(clip('entry')); await next.play();
  next.setScene({ ...clip('desk', true), preserveFrame: true }); await next.play();
  pending(); assert.equal(hold2.hidden, false);
  pending(); assert.equal(hold2.hidden, true);

  next.destroy();
  assert.equal(video.count() + document.count() + reduced.count(), 0);
  assert.equal(next.setScene(clip('later')), false);
});

test('v0.26 entry disables legacy Temple Street beats, updates announcements and validates beatForTime/playbackRate', () => {
  assert.equal(TEAROOM_ENTRY_PLAYBACK_RATE, 1);
  assert.deepEqual(TEAROOM_ENTRY_BEATS, []);
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 5), null);
  assert.match(TEAROOM_IDLE_ANNOUNCE, /玄手持展開嘅黑金摺扇.*灰狐九爺.*冒煙熱茶/);
  assert.doesNotMatch(TEAROOM_IDLE_ANNOUNCE, /雕花木門|合起嘅黑金摺扇/);
  assert.equal(TEAROOM_ENTRY_ANNOUNCE, '開始播放玄與九爺30秒粵語開場影片，附內嵌繁體中文字幕。');
  const fixtureBeats = [
    { id: 'b1', from: 0.5, to: 2.0, caption: 'A', announce: 'A' },
    { id: 'b2', from: 3.0, caption: '', announce: 'B' }
  ];
  assert.equal(beatForTime(fixtureBeats, 0).id, 'beat0');
  assert.equal(beatForTime(fixtureBeats, 0.5).id, 'b1');
  assert.equal(beatForTime(fixtureBeats, 2.0).id, 'b1-gap');
  assert.equal(beatForTime(fixtureBeats, 3.0).id, 'b2');
  const { player } = fixture(false, false);
  assert.throws(() => player.setScene({ id: 'bad', src: 'entry-intro-v26.mp4', poster: 'cover-tea-fan-poster.jpg', loop: false, playbackRate: 0 }), TypeError);
  assert.throws(() => player.setScene({ id: 'bad2', src: 'entry-intro-v26.mp4', poster: 'cover-tea-fan-poster.jpg', loop: false, playbackRate: 5 }), TypeError);
});

test('source boundary: no form, chart, router, storage, polling, DOM creation or data/blob URLs', () => {
  const source = readFileSync(new URL('./motion.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /calculateZiwei|\.submit\s*\(|\.click\s*\(|innerHTML|setInterval|localStorage|sessionStorage|indexedDB|fetch\s*\(|XMLHttpRequest|sendBeacon|history\.|location\s*[.=]/);
  assert.doesNotMatch(source, /createElement|appendChild|toDataURL|createObjectURL/);
  assert.equal((source.match(/setTimeout\(/g) || []).length, 2);
});

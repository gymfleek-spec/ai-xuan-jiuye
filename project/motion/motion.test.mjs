import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  attachLoopVideo,
  attachSceneSequence,
  beatForTime,
  selectEntryStartTime,
  TEAROOM_ENTRY_BEATS,
  TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS,
  TEAROOM_ENTRY_HAS_EMBEDDED_SUBTITLES,
  TEAROOM_ENTRY_MAX_DURATION_MS,
  TEAROOM_ENTRY_PLAYBACK_RATE,
  TEAROOM_ENTRY_STALL_TIMEOUT_MS,
  TEAROOM_RITUAL_ANNOUNCE,
  TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS,
  TEAROOM_RITUAL_MAX_DURATION_MS,
  TEAROOM_RITUAL_STALL_TIMEOUT_MS,
  TEAROOM_SEAT_LOOP_PRELOAD_AT_S,
  TEAROOM_SKIP_FADE_MS,
  TEAROOM_SKIP_HANDOFF_TIMEOUT_MS,
  TEAROOM_IDLE_ANNOUNCE,
  TEAROOM_ENTRY_ANNOUNCE,
  TEAROOM_SEAT_ANNOUNCE,
  TEAROOM_FALLBACK_SEAT_ANNOUNCE
} from './motion.mjs';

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
  classes = new Set();
  classList = {
    add: name => this.classes.add(name),
    remove: name => this.classes.delete(name),
    contains: name => this.classes.has(name)
  };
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
  const states = [], completions = [], beats = [], audioFallbacks = [];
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
    onBeat: value => beats.push(value),
    onAudioFallback: value => audioFallbacks.push(value)
  });
  return { video, poster, reduced, document, states, completions, beats, audioFallbacks, player, frameHold };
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

test('Plan A push-tea entry: 6s first-frame timeout, 2.5s mid-playback stall protection, opaque cut (no ghosting), muted autoplay fallback, and single-fire completion', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  // 1. First-frame load survives 1.5s cold-cache wait and only triggers timeout at 6s, unloading, muting and clearing frame-hold
  {
    const { video, states, completions, frameHold, player } = fixture(false, true);
    player.setScene({ id: 'home', src: 'cover-tea-fan-loop.mp4', poster: 'cover-tea-fan-poster.jpg', loop: true });
    await player.play();
    const slow = deferred();
    video.nextPlay = slow.promise;
    player.setScene({
      id: 'entry',
      src: 'entry-push-tea.mp4',
      poster: 'cover-tea-fan-poster.jpg',
      loop: false,
      preserveFrame: true,
      holdFade: false,
      muted: false,
      firstFrameTimeoutMs: TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS,
      stallTimeoutMs: TEAROOM_ENTRY_STALL_TIMEOUT_MS
    });
    assert.equal(frameHold.hidden, false, 'captures live cover frame before switching');
    const p = player.play();
    t.mock.timers.tick(1500);
    assert.equal(completions.length, 0, '1500ms cold-cache load must not trigger premature timeout');
    assert.equal(states.at(-1).state, 'loading');
    t.mock.timers.tick(4499);
    assert.equal(completions.length, 0, '5999ms load must still await first frame');
    t.mock.timers.tick(1);
    assert.deepEqual(completions, [{ id: 'entry', reason: 'timeout' }]);
    assert.equal(states.at(-1).state, 'timeout');
    assert.equal(video.src, '');
    assert.equal(video.muted, true, 'timeout cuts audio cleanly');
    assert.equal(frameHold.hidden, true);
    assert.equal(player.skip(), false, 'subsequent skip after timeout is ignored');
    slow.resolve();
    assert.equal(await p, false);
    assert.equal(completions.length, 1);
    player.destroy();
  }

  // 1b. Cold-cache first frame arriving after 1500ms (e.g. 2200ms) plays cleanly without timing out
  {
    const { video, states, completions, frameHold, player } = fixture(false, true);
    player.setScene({ id: 'home', src: 'cover-tea-fan-loop.mp4', poster: 'cover-tea-fan-poster.jpg', loop: true });
    await player.play();
    const cold = deferred();
    video.nextPlay = cold.promise;
    player.setScene({
      id: 'entry',
      src: 'entry-push-tea.mp4',
      poster: 'cover-tea-fan-poster.jpg',
      loop: false,
      preserveFrame: true,
      holdFade: false,
      muted: false,
      firstFrameTimeoutMs: TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS,
      stallTimeoutMs: TEAROOM_ENTRY_STALL_TIMEOUT_MS,
      maxDurationMs: TEAROOM_ENTRY_MAX_DURATION_MS
    });
    const p = player.play();
    t.mock.timers.tick(2200);
    assert.equal(completions.length, 0, '2200ms cold-cache TTFB + decode stays within 6000ms window');
    cold.resolve();
    assert.equal(await p, true);
    video.presentFrame();
    assert.equal(frameHold.hidden, true);
    assert.equal(states.at(-1).state, 'playing');
    assert.equal(completions.length, 0);
    player.destroy();
  }

  // 2. holdFade: false performs instant opaque swap on first decoded frame (zero translucent ghosting) + stall protection after 2.5s freeze
  {
    const { video, completions, frameHold, player } = fixture(false, true);
    player.setScene({ id: 'home', src: 'cover-tea-fan-loop.mp4', poster: 'cover-tea-fan-poster.jpg', loop: true });
    await player.play();
    player.setScene({
      id: 'entry',
      src: 'entry-push-tea.mp4',
      poster: 'cover-tea-fan-poster.jpg',
      loop: false,
      preserveFrame: true,
      holdFade: false,
      muted: false,
      firstFrameTimeoutMs: TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS,
      stallTimeoutMs: TEAROOM_ENTRY_STALL_TIMEOUT_MS,
      maxDurationMs: TEAROOM_ENTRY_MAX_DURATION_MS
    });
    await player.play();
    assert.equal(frameHold.hidden, false);
    video.presentFrame();
    assert.equal(frameHold.hidden, true, 'instant opaque swap clears hold immediately with zero alpha fade');
    assert.equal(frameHold.classList.contains('is-fading'), false);

    // Normal progress resets stall timer
    t.mock.timers.tick(2000);
    video.currentTime = 2.0;
    video.fire('timeupdate');
    t.mock.timers.tick(2000);
    assert.equal(completions.length, 0);

    // Frozen currentTime for 2.5s triggers stall timeout once
    video.fire('timeupdate');
    t.mock.timers.tick(500);
    assert.deepEqual(completions, [{ id: 'entry', reason: 'timeout' }]);
    assert.equal(video.muted, true);
    finish(video);
    assert.equal(completions.length, 1, 'late ended after timeout cannot double-complete');
    player.destroy();
  }

  // 3. Unmuted autoplay rejection (NotAllowedError) falls back to muted playback without blocking
  {
    const { video, states, audioFallbacks, completions, player } = fixture(false, false);
    player.setScene({
      id: 'entry',
      src: 'entry-push-tea.mp4',
      poster: 'cover-tea-fan-poster.jpg',
      loop: false,
      muted: false,
      allowMutedFallback: true,
      beats: TEAROOM_ENTRY_BEATS
    });
    let attempt = 0;
    video.play = () => {
      ++video.playCalls;
      ++attempt;
      if (attempt === 1) return Promise.reject(Object.assign(new Error('blocked sound'), { name: 'NotAllowedError' }));
      video.currentSrc = video.src;
      video.duration = 6.5;
      video.readyState = 4;
      video.paused = false;
      return Promise.resolve();
    };
    assert.equal(await player.play(), true);
    assert.equal(video.muted, true);
    assert.equal(states.at(-1).state, 'playing');
    assert.deepEqual(audioFallbacks, [{ id: 'entry' }]);
    finish(video);
    assert.deepEqual(completions, [{ id: 'entry', reason: 'ended' }]);
    assert.equal(player.skip(), false, 'skip after ended cannot fire twice');
    player.destroy();
  }
  // 4. Full 29.92s HD entry playback completes naturally without tripping 38s maxDuration ceiling, while exceeding 38s still times out
  {
    const { video, completions, player } = fixture(false, true);
    player.setScene({ id: 'home', src: 'cover-tea-fan-loop.mp4', poster: 'cover-tea-fan-poster.jpg', loop: true });
    await player.play();
    player.setScene({
      id: 'entry',
      src: 'entry-push-tea.mp4',
      poster: 'cover-tea-fan-poster.jpg',
      loop: false,
      preserveFrame: true,
      holdFade: false,
      muted: false,
      firstFrameTimeoutMs: TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS,
      stallTimeoutMs: TEAROOM_ENTRY_STALL_TIMEOUT_MS,
      maxDurationMs: TEAROOM_ENTRY_MAX_DURATION_MS
    });
    await player.play();
    video.duration = 29.917;
    video.presentFrame();
    for (let s = 1; s <= 29; s++) {
      t.mock.timers.tick(1000);
      video.currentTime = s;
      video.fire('timeupdate');
    }
    assert.equal(completions.length, 0, '29s active playback must not be cut off by maxDuration ceiling');
    finish(video);
    assert.deepEqual(completions, [{ id: 'entry', reason: 'ended' }]);
    assert.equal(player.skip(), false, 'single-completion lock after full 29.92s playback');
    player.destroy();
  }

  // 5. Runaway entry playback exceeding 38000ms maxDuration triggers timeout once
  {
    const { video, completions, player } = fixture(false, false);
    player.setScene({
      id: 'entry',
      src: 'entry-push-tea.mp4',
      poster: 'cover-tea-fan-poster.jpg',
      loop: false,
      muted: false,
      firstFrameTimeoutMs: TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS,
      stallTimeoutMs: TEAROOM_ENTRY_STALL_TIMEOUT_MS,
      maxDurationMs: TEAROOM_ENTRY_MAX_DURATION_MS
    });
    await player.play();
    video.duration = 45;
    for (let s = 1; s <= 37; s++) {
      t.mock.timers.tick(1000);
      video.currentTime = s;
      video.fire('timeupdate');
    }
    assert.equal(completions.length, 0);
    t.mock.timers.tick(1000);
    assert.deepEqual(completions, [{ id: 'entry', reason: 'timeout' }]);
    assert.equal(video.muted, true);
    player.destroy();
  }
});

test('Plan A HD 29.92s entry disables web subtitle overlay to prevent double subtitles, raises max duration to 38s, and validates bounds', () => {
  assert.equal(TEAROOM_ENTRY_PLAYBACK_RATE, 1);
  assert.equal(TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS, 6000);
  assert.equal(TEAROOM_ENTRY_STALL_TIMEOUT_MS, 2500);
  assert.equal(TEAROOM_ENTRY_MAX_DURATION_MS, 38000);
  assert.equal(TEAROOM_ENTRY_HAS_EMBEDDED_SUBTITLES, true);
  assert.equal(TEAROOM_SEAT_LOOP_PRELOAD_AT_S, 18);
  assert.equal(TEAROOM_SKIP_HANDOFF_TIMEOUT_MS, 800);
  assert.equal(TEAROOM_SKIP_FADE_MS, 220);
  assert.equal(TEAROOM_ENTRY_BEATS.length, 0);
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 0), null);
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 15), null);
  assert.match(TEAROOM_IDLE_ANNOUNCE, /玄手持展開嘅黑金摺扇.*灰狐九爺.*冒煙熱茶/);
  assert.doesNotMatch(TEAROOM_IDLE_ANNOUNCE, /雕花木門|合起嘅黑金摺扇/);
  assert.match(TEAROOM_ENTRY_ANNOUNCE, /石級行落九巷.*青花熱茶/);
  assert.doesNotMatch(TEAROOM_ENTRY_ANNOUNCE, /30秒|廟街/);
  assert.match(TEAROOM_SEAT_ANNOUNCE, /青花熱茶已經推到你面前/);
  assert.match(TEAROOM_FALLBACK_SEAT_ANNOUNCE, /九巷茶室暖燈下/);
  assert.equal(selectEntryStartTime(12.3, []), 0);
  assert.equal(selectEntryStartTime(1.25, [{ coverPhase: 0.0, entryStart: 0 }, { coverPhase: 0.5, entryStart: 0.25 }], 2.5), 0.25);
  const { player } = fixture(false, false);
  assert.throws(() => player.setScene({ id: 'bad', src: 'entry-push-tea.mp4', poster: 'cover-tea-fan-poster.jpg', loop: false, playbackRate: 0 }), TypeError);
  assert.throws(() => player.setScene({ id: 'bad2', src: 'entry-push-tea.mp4', poster: 'cover-tea-fan-poster.jpg', loop: false, playbackRate: 5 }), TypeError);
  assert.throws(() => player.setScene({ id: 'bad3', src: 'entry-push-tea.mp4', poster: 'cover-tea-fan-poster.jpg', loop: false, firstFrameTimeoutMs: 0 }), TypeError);
});

test('Phase 1 v0.28.0: attachLoopVideo preloads silently, hands off at 0ms on first painted frame, survives visibility toggle without reload, and enforces zero MP4 on reduced motion', async () => {
  const rafQueue = [];
  const reduced = Object.assign(new TrackedTarget(), { matches: false });
  const document = Object.assign(new TrackedTarget(), {
    baseURI: 'https://fixture.invalid/journey/page.html',
    hidden: false,
    defaultView: {
      matchMedia: () => reduced,
      requestAnimationFrame: fn => { rafQueue.push(fn); return rafQueue.length; },
      cancelAnimationFrame: id => { rafQueue[id - 1] = null; }
    }
  });
  const videoB = new FakeVideo(document);
  let pendingRvfc = null;
  videoB.requestVideoFrameCallback = fn => { pendingRvfc = fn; return 1; };
  videoB.cancelVideoFrameCallback = () => { pendingRvfc = null; };
  let visibleCalls = 0, errorCalls = 0;
  const loop = attachLoopVideo(videoB, {
    onVisible: () => { visibleCalls++; },
    onError: () => { errorCalls++; }
  });

  // Initial state: hidden, zero src, not preloaded/active
  assert.equal(videoB.hidden, true);
  assert.equal(videoB.src, '');
  assert.equal(loop.isPreloaded(), false);
  assert.equal(loop.isActive(), false);
  assert.throws(() => loop.preload('https://evil.invalid/loop.mp4'), TypeError);

  // 1. Background preload sets preload=auto, muted, loop, hidden=false, opacity 0 (no is-visible)
  const loadsBefore = videoB.loadCalls;
  assert.equal(loop.preload('seat-watching-loop.mp4'), true);
  assert.equal(loop.isPreloaded(), true);
  assert.equal(loop.isActive(), false);
  assert.equal(videoB.hidden, false);
  assert.equal(videoB.muted, true);
  assert.equal(videoB.loop, true);
  assert.equal(videoB.preload, 'auto');
  assert.equal(videoB.classList.contains('is-visible'), false);
  assert.equal(videoB.loadCalls, loadsBefore + 1);
  // Idempotent preload does not reload
  assert.equal(loop.preload('seat-watching-loop.mp4'), true);
  assert.equal(videoB.loadCalls, loadsBefore + 1);

  // 2. Activate plays without reloading, flips is-visible at 0ms on rVFC, and notifies onVisible on next animation frame
  assert.equal(await loop.activate('seat-watching-loop.mp4'), true);
  assert.equal(videoB.loadCalls, loadsBefore + 1, 'activate reuses preloaded stream without reloading');
  assert.equal(videoB.playCalls, 1);
  assert.equal(videoB.classList.contains('is-visible'), false, 'waits for first decoded frame before revealing');
  assert.equal(visibleCalls, 0);
  pendingRvfc();
  assert.equal(videoB.classList.contains('is-visible'), true, '0ms flip to opacity:1 on first painted frame');
  assert.equal(loop.isVisible(), true);
  assert.equal(visibleCalls, 0, 'defers releasing Video A until next animation frame');
  rafQueue.shift()();
  assert.equal(visibleCalls, 1, 'onVisible fires on next frame after Video B is composited');

  // 3. Re-activating same loop across consult steps never reloads or resets currentTime
  videoB.currentTime = 3.5;
  assert.equal(await loop.activate('seat-watching-loop.mp4'), true);
  assert.equal(videoB.loadCalls, loadsBefore + 1);
  assert.equal(videoB.currentTime, 3.5);

  // 4. Visibility toggle pauses on hidden without unloading/resetting, resumes on return
  document.hidden = true;
  document.fire('visibilitychange');
  assert.equal(videoB.paused, true);
  assert.equal(videoB.currentTime, 3.5);
  assert.equal(videoB.classList.contains('is-visible'), true);
  document.hidden = false;
  document.fire('visibilitychange');
  assert.equal(videoB.paused, false);
  assert.equal(videoB.loadCalls, loadsBefore + 1);

  // 5. Dynamic reduced-motion unloads immediately and blocks further loads (0 MP4 requests)
  reduced.matches = true;
  reduced.fire('change');
  assert.equal(videoB.hidden, true);
  assert.equal(videoB.src, '');
  assert.equal(loop.isActive(), false);
  assert.equal(loop.isPreloaded(), false);
  const loadsAtReduced = videoB.loadCalls;
  assert.equal(loop.preload('seat-watching-loop.mp4'), false);
  assert.equal(await loop.activate('seat-watching-loop.mp4'), false);
  assert.equal(videoB.src, '');
  assert.equal(videoB.loadCalls, loadsAtReduced);
  assert.equal(errorCalls, 0);

  loop.destroy();
  assert.equal(videoB.count() + document.count() + reduced.count(), 0);
});

test('Phase 1 v0.28.0: onProgress fires cleanly for t>=18s preload (suppressed while waiting/stalled) and skip preserveFrame + releaseHold uses 220ms fade', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const reduced = Object.assign(new TrackedTarget(), { matches: false });
  const document = Object.assign(new TrackedTarget(), {
    baseURI: 'https://fixture.invalid/journey/page.html',
    hidden: false,
    defaultView: {
      matchMedia: () => reduced,
      requestAnimationFrame: fn => { fn(); return 1; },
      cancelAnimationFrame() {}
    }
  });
  const video = new FakeVideo(document);
  video.videoWidth = 720; video.videoHeight = 1280;
  let frameCb = null;
  video.requestVideoFrameCallback = fn => { frameCb = fn; return 1; };
  video.cancelVideoFrameCallback = () => { frameCb = null; };
  const poster = { tagName: 'IMG', ownerDocument: document, src: '' };
  const frameHold = new FakeCanvas();
  const progress = [], completions = [];
  const player = attachSceneSequence(video, poster, {
    frameHold,
    onState() {},
    onComplete: e => completions.push(e),
    onProgress: e => progress.push(e)
  });

  player.setScene({
    id: 'entry',
    src: 'entry-push-tea.mp4',
    poster: 'cover-tea-fan-poster.jpg',
    loop: false,
    muted: false,
    firstFrameTimeoutMs: TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS,
    stallTimeoutMs: TEAROOM_ENTRY_STALL_TIMEOUT_MS,
    maxDurationMs: TEAROOM_ENTRY_MAX_DURATION_MS
  });
  await player.play();
  video.duration = 29.917;
  // Waiting state suppresses onProgress
  video.fire('waiting');
  video.currentTime = 18.2;
  video.fire('timeupdate');
  assert.equal(progress.length, 0, 'waiting/loading state suppresses background preload trigger');
  // Resume playing -> onProgress fires cleanly
  video.fire('playing');
  assert.equal(progress.at(-1).currentTime, 18.2);
  // Stalled state suppresses same-time progress
  video.fire('stalled');
  video.fire('timeupdate');
  assert.equal(progress.length, 1);

  // Skip with preserveFrame captures current frame onto #scene-hold, cuts audio, survives desk setScene(keepHold:true), and fades out with 220ms skip class
  assert.equal(player.skip({ preserveFrame: true }), true);
  assert.deepEqual(completions, [{ id: 'entry', reason: 'skipped' }]);
  assert.equal(video.muted, true);
  assert.equal(video.src, '');
  assert.equal(frameHold.hidden, false, 'skip preserveFrame keeps live frame locked on canvas');
  assert.equal(frameHold.draws, 1);

  player.setScene({ id: 'desk', src: null, poster: 'seat-push-tea-end.jpg', loop: false, keepHold: true, muted: true });
  assert.equal(frameHold.hidden, false, 'keepHold preserves captured frame across desk transition');
  player.releaseHold(true);
  assert.equal(frameHold.classList.contains('is-skip-fade'), true, 'uses 220ms skip fade class');
  assert.equal(frameHold.classList.contains('is-fading'), true);
  t.mock.timers.tick(260);
  assert.equal(frameHold.hidden, true, 'clears hold cleanly after 220ms fade');
  assert.equal(frameHold.classList.contains('is-skip-fade'), false);

  player.destroy();
});

test('Phase 2 v0.29.0: waitForFirstFrame delays playing state until rVFC/double-rAF, protects 2.5s first-frame/stall timeouts, supports ritual muted fallback and unload() cuts audio at 0ms', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  assert.equal(TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS, 2500);
  assert.equal(TEAROOM_RITUAL_STALL_TIMEOUT_MS, 2500);
  assert.equal(TEAROOM_RITUAL_MAX_DURATION_MS, 9500);
  assert.match(TEAROOM_RITUAL_ANNOUNCE, /玄展開黑金摺扇/);

  // 1. waitForFirstFrame holds playing notification until first video frame is presented via rVFC, then unload() mutes/pauses/clears src immediately
  {
    const { video, states, completions, player } = fixture(false, true);
    player.setScene({
      id: 'ritual',
      src: 'tea-ritual-spell.mp4',
      poster: 'seat-push-tea-end.jpg',
      loop: false,
      preserveFrame: false,
      waitForFirstFrame: true,
      muted: false,
      allowMutedFallback: true,
      firstFrameTimeoutMs: TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS,
      stallTimeoutMs: TEAROOM_RITUAL_STALL_TIMEOUT_MS,
      maxDurationMs: TEAROOM_RITUAL_MAX_DURATION_MS
    });
    assert.equal(await player.play(), true);
    assert.equal(video.hidden, false, 'video element unhides underneath Video B so rVFC can fire');
    assert.equal(video.muted, false, 'inherits unmuted sound preference');
    assert.equal(states.at(-1).state, 'loading', 'does not emit playing before first decoded frame is painted');
    video.presentFrame();
    assert.deepEqual(states.at(-1), { id: 'ritual', state: 'playing' });
    // Instant unload (e.g. skip-ritual or 8.1s showBook) cuts audio, pauses, clears src and timers with 0ms leftover
    player.unload();
    assert.equal(video.muted, true);
    assert.equal(video.paused, true);
    assert.equal(video.src, '');
    assert.equal(video.hidden, true);
    t.mock.timers.tick(10000);
    assert.equal(completions.length, 0, 'unloaded ritual never fires stale timeout/ended completions');
    player.destroy();
  }

  // 2. Fallback double-rAF path when requestVideoFrameCallback is absent
  {
    const { video, document, states, player } = fixture(false, false);
    const rafs = [];
    video.requestVideoFrameCallback = undefined;
    document.defaultView.requestAnimationFrame = fn => { rafs.push(fn); return rafs.length; };
    document.defaultView.cancelAnimationFrame = id => { rafs[id - 1] = null; };
    player.setScene({
      id: 'ritual',
      src: 'tea-ritual-spell.mp4',
      poster: 'seat-push-tea-end.jpg',
      loop: false,
      waitForFirstFrame: true,
      muted: false,
      allowMutedFallback: true,
      firstFrameTimeoutMs: TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS,
      stallTimeoutMs: TEAROOM_RITUAL_STALL_TIMEOUT_MS
    });
    await player.play();
    assert.equal(states.at(-1).state, 'loading');
    rafs.shift()();
    assert.equal(states.at(-1).state, 'loading', 'waits for second rAF before announcing painted frame');
    rafs.shift()();
    assert.deepEqual(states.at(-1), { id: 'ritual', state: 'playing' });
    player.destroy();
  }

  // 3. 2.5s first-frame decode timeout degrades cleanly when rVFC never arrives
  {
    const { video, states, completions, player } = fixture(false, false);
    player.setScene({
      id: 'ritual',
      src: 'tea-ritual-spell.mp4',
      poster: 'seat-push-tea-end.jpg',
      loop: false,
      waitForFirstFrame: true,
      muted: false,
      allowMutedFallback: true,
      firstFrameTimeoutMs: TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS,
      stallTimeoutMs: TEAROOM_RITUAL_STALL_TIMEOUT_MS
    });
    await player.play();
    t.mock.timers.tick(2499);
    assert.equal(completions.length, 0);
    t.mock.timers.tick(1);
    assert.deepEqual(completions, [{ id: 'ritual', reason: 'timeout' }]);
    assert.equal(states.at(-1).state, 'timeout');
    assert.equal(video.muted, true);
    assert.equal(video.src, '');
    player.destroy();
  }

  // 4. NotAllowedError during unmuted ritual falls back to muted playback without blocking
  {
    const { video, states, audioFallbacks, player } = fixture(false, false);
    player.setScene({
      id: 'ritual',
      src: 'tea-ritual-spell.mp4',
      poster: 'seat-push-tea-end.jpg',
      loop: false,
      waitForFirstFrame: true,
      muted: false,
      allowMutedFallback: true,
      firstFrameTimeoutMs: TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS,
      stallTimeoutMs: TEAROOM_RITUAL_STALL_TIMEOUT_MS
    });
    let attempt = 0;
    video.play = () => {
      ++video.playCalls;
      ++attempt;
      if (attempt === 1) return Promise.reject(Object.assign(new Error('blocked'), { name: 'NotAllowedError' }));
      video.currentSrc = video.src;
      video.duration = 8.0;
      video.readyState = 4;
      video.paused = false;
      return Promise.resolve();
    };
    assert.equal(await player.play(), true);
    assert.equal(video.muted, true);
    assert.deepEqual(audioFallbacks, [{ id: 'ritual' }]);
    video.presentFrame();
    assert.deepEqual(states.at(-1), { id: 'ritual', state: 'playing' });
    player.destroy();
  }
});

test('Phase 4 v0.30.0: frameProgress tracks video.currentTime via rVFC/rAF, pauses on waiting, resumes accurately, and cleans up on unload/destroy', async () => {
  // 1. rVFC primary path: emits currentTime/mediaTime after first frame, stops on waiting, resumes on playing, cleans up on unload
  {
    const { video, document, states, player } = fixture(false, false);
    const progress = [];
    const trackedPlayer = attachSceneSequence(video, { tagName: 'IMG', ownerDocument: document, src: '' }, {
      onState: s => states.push(s),
      onComplete() {},
      onProgress: p => progress.push(p)
    });
    let rvfcId = 0;
    const rvfcQueue = new Map();
    video.requestVideoFrameCallback = fn => { const id = ++rvfcId; rvfcQueue.set(id, fn); return id; };
    video.cancelVideoFrameCallback = id => { rvfcQueue.delete(id); };
    const flushNextFrame = (mediaTime) => {
      const [id, fn] = [...rvfcQueue.entries()][0] || [];
      assert.ok(fn, 'expected scheduled rVFC');
      rvfcQueue.delete(id);
      video.currentTime = mediaTime;
      fn(0, { mediaTime });
    };

    trackedPlayer.setScene({
      id: 'ritual',
      src: 'tea-ritual-spell.mp4',
      poster: 'seat-push-tea-end.jpg',
      loop: false,
      waitForFirstFrame: true,
      frameProgress: true,
      muted: false,
      allowMutedFallback: true
    });
    await trackedPlayer.play();
    assert.equal(progress.length, 0, 'no progress before first frame');
    // First rVFC reveals first frame -> playing -> arms progress rVFC
    flushNextFrame(0.04);
    assert.equal(states.at(-1).state, 'playing');
    flushNextFrame(2.70);
    assert.equal(progress.at(-1).currentTime, 2.70);
    flushNextFrame(4.10);
    assert.equal(progress.at(-1).currentTime, 4.10);

    // Waiting cancels rVFC progress tracking until playing resumes
    video.fire('waiting');
    assert.equal(states.at(-1).state, 'loading');
    assert.equal(rvfcQueue.size, 0, 'waiting cancels active rVFC progress callback');
    video.currentTime = 5.50;
    video.fire('playing');
    assert.equal(states.at(-1).state, 'playing');
    assert.equal(progress.at(-1).currentTime, 5.50);
    assert.equal(rvfcQueue.size, 1, 'playing re-arms rVFC progress callback');

    trackedPlayer.unload();
    assert.equal(rvfcQueue.size, 0, 'unload cancels rVFC progress callback cleanly');
    trackedPlayer.destroy();
    player.destroy();
  }

  // 2. rAF fallback path when requestVideoFrameCallback is absent
  {
    const { video, document } = fixture(false, false);
    const rafQueue = new Map();
    let rafId = 0;
    video.requestVideoFrameCallback = undefined;
    document.defaultView.requestAnimationFrame = fn => { const id = ++rafId; rafQueue.set(id, fn); return id; };
    document.defaultView.cancelAnimationFrame = id => { rafQueue.delete(id); };
    const progress = [];
    const trackedPlayer = attachSceneSequence(video, { tagName: 'IMG', ownerDocument: document, src: '' }, {
      onState() {},
      onComplete() {},
      onProgress: p => progress.push(p)
    });
    trackedPlayer.setScene({
      id: 'ritual',
      src: 'tea-ritual-spell.mp4',
      poster: 'seat-push-tea-end.jpg',
      loop: false,
      waitForFirstFrame: true,
      frameProgress: true,
      muted: true
    });
    await trackedPlayer.play();
    const runRaf = () => {
      const [id, fn] = [...rafQueue.entries()][0] || [];
      assert.ok(fn, 'expected scheduled rAF');
      rafQueue.delete(id);
      fn(16);
    };
    runRaf(); // double-rAF #1
    runRaf(); // double-rAF #2 -> playing -> schedules progress rAF
    video.currentTime = 6.80;
    runRaf();
    assert.equal(progress.at(-1).currentTime, 6.80);
    trackedPlayer.destroy();
    assert.equal(rafQueue.size, 0, 'destroy cancels fallback rAF cleanly');
  }
});

test('source boundary: no form, chart, router, storage, polling, DOM creation or data/blob URLs', () => {
  const source = readFileSync(new URL('./motion.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /calculateZiwei|\.submit\s*\(|\.click\s*\(|innerHTML|setInterval|localStorage|sessionStorage|indexedDB|fetch\s*\(|XMLHttpRequest|sendBeacon|history\.|location\s*[.=]/);
  assert.doesNotMatch(source, /createElement|appendChild|toDataURL|createObjectURL/);
  assert.equal((source.match(/setTimeout\(/g) || []).length, 4);
});

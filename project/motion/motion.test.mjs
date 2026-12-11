import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { attachSceneSequence, beatForTime, TEAROOM_ENTRY_BEATS, TEAROOM_ENTRY_PLAYBACK_RATE } from './motion.mjs';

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

test('fixture: three-video tearoom sequence preserves frame across door -> entry -> seat switches, slows entry playbackRate, and syncs 4-segment inner monologue', async () => {
  const { video, poster, states, completions, beats, frameHold, player } = fixture(false, true);
  // 1. Threshold idle loop
  player.setScene({ id: 'home', src: 'tea-door-idle.mp4', poster: 'tea-door.jpg', loop: true });
  assert.equal(video.autoplay, false);
  assert.equal(video.muted, true);
  assert.equal(video.playsInline, true);
  assert.equal(video.preload, 'none');
  assert.equal(video.playbackRate, 1);
  assert.equal(await player.play(), true);
  assert.equal(video.loop, true);
  assert.equal(video.hidden, false);

  // 2. Click enter -> capture door frame -> play 24.00s pure Temple Street walk-in with 4-segment voice-synced subtitles
  player.setScene({ id: 'entry', src: 'tea-entry-walkin.mp4', poster: 'tea-door.jpg', loop: false, preserveFrame: true, playbackRate: TEAROOM_ENTRY_PLAYBACK_RATE, beats: TEAROOM_ENTRY_BEATS });
  assert.equal(video.playbackRate, TEAROOM_ENTRY_PLAYBACK_RATE);
  assert.equal(video.defaultPlaybackRate, TEAROOM_ENTRY_PLAYBACK_RATE);
  assert.equal(frameHold.hidden, false);
  assert.equal(frameHold.draws, 1);
  assert.equal(beats.at(-1).beat.id, 'beat0');
  assert.equal(beats.at(-1).beat.caption, '');

  await player.play();
  assert.equal(video.playbackRate, TEAROOM_ENTRY_PLAYBACK_RATE);
  assert.equal(frameHold.hidden, false, 'hold stays until new video paints its first frame');
  assert.equal(frameHold.classList.contains('is-fading'), false);
  video.presentFrame();
  assert.equal(frameHold.classList.contains('is-fading'), true, 'soft fade-out begins once first frame is painted');
  assert.equal(frameHold.hidden, false);
  assert.equal(states.at(-1).state, 'playing');
  frameHold.fireTransitionEnd('transform');
  assert.equal(frameHold.hidden, false, 'ignores unrelated property transitionend');
  frameHold.fireTransitionEnd('opacity');
  assert.equal(frameHold.hidden, true);
  assert.equal(frameHold.classList.contains('is-fading'), false);
  assert.equal(frameHold.count(), 0);

  // Timeupdate advances v027-v2 antique-office monologue at exact voice-synced timestamps and clears cleanly in gaps & at 29.947s
  video.currentTime = 0.2; video.fire('timeupdate');
  assert.equal(beats.length, 1);
  video.currentTime = 0.4; video.fire('timeupdate');
  assert.equal(beats.at(-1).beat.id, 'beat1');
  assert.equal(beats.at(-1).beat.caption, TEAROOM_ENTRY_BEATS[0].caption);
  video.currentTime = 8.066; video.fire('timeupdate');
  assert.equal(beats.at(-1).beat.id, 'beat1-gap');
  assert.equal(beats.at(-1).beat.caption, '');
  video.currentTime = 8.8; video.fire('timeupdate');
  assert.equal(beats.at(-1).beat.id, 'beat2');
  assert.equal(beats.at(-1).beat.caption, TEAROOM_ENTRY_BEATS[1].caption);
  video.currentTime = 15.9; video.fire('timeupdate');
  assert.equal(beats.at(-1).beat.id, 'beat3');
  assert.equal(beats.at(-1).beat.caption, TEAROOM_ENTRY_BEATS[2].caption);
  video.currentTime = 24.25; video.fire('timeupdate');
  assert.equal(beats.at(-1).beat.id, 'beat4');
  assert.equal(beats.at(-1).beat.caption, TEAROOM_ENTRY_BEATS[3].caption);
  video.currentTime = 29.947; video.fire('timeupdate');
  assert.equal(beats.at(-1).beat.id, 'beat5');
  assert.equal(beats.at(-1).beat.caption, '');

  // 3. Natural end -> capture final frame -> seamless soft-fade switch to seat idle loop (playbackRate resets to 1)
  finish(video); video.fire('ended');
  assert.deepEqual(completions, [{ id: 'entry', reason: 'ended' }]);
  player.setScene({ id: 'desk', src: 'tea-seat-idle.mp4', poster: 'tea-seat.jpg', loop: true, preserveFrame: true });
  assert.equal(video.playbackRate, 1);
  assert.equal(video.defaultPlaybackRate, 1);
  assert.equal(frameHold.hidden, false);
  assert.equal(frameHold.classList.contains('is-fading'), false);
  assert.equal(frameHold.draws, 2);
  assert.equal(poster.src, 'https://fixture.invalid/journey/tea-seat.jpg');
  await player.play();
  assert.equal(frameHold.hidden, false);
  video.presentFrame();
  assert.equal(frameHold.classList.contains('is-fading'), true);
  assert.deepEqual(states.at(-1), { id: 'desk', state: 'playing' });
  frameHold.fireTransitionEnd('opacity');
  assert.equal(frameHold.hidden, true);
  assert.equal(frameHold.count(), 0);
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
  assert.equal(await player.play(), false);
  assert.equal(video.src, ''); assert.equal(video.playCalls, 0);
  assert.equal(states.at(-1).state, 'reduced');
  reduced.matches = false; reduced.fire('change');
  assert.equal(await player.play(), true);
  assert.equal(video.hidden, false);
  reduced.matches = true; reduced.fire('change');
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

test('beatForTime resolves exact boundaries for v027-v2 antique-office monologue and validates playbackRate', () => {
  assert.equal(TEAROOM_ENTRY_PLAYBACK_RATE, 1);
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 0).id, 'beat0');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 0.39).id, 'beat0');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 0.4).id, 'beat1');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 8.065).id, 'beat1');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 8.066).id, 'beat1-gap');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 8.79).id, 'beat1-gap');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 8.8).id, 'beat2');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 15.166).id, 'beat2');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 15.167).id, 'beat2-gap');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 15.9).id, 'beat3');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 23.533).id, 'beat3');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 23.534).id, 'beat3-gap');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 24.25).id, 'beat4');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 29.946).id, 'beat4');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 29.947).id, 'beat5');
  assert.equal(beatForTime(TEAROOM_ENTRY_BEATS, 35.8).id, 'beat5');
  const { player } = fixture(false, false);
  assert.throws(() => player.setScene({ id: 'bad', src: 'tea-entry-walkin.mp4', poster: 'tea-door.jpg', loop: false, playbackRate: 0 }), TypeError);
  assert.throws(() => player.setScene({ id: 'bad2', src: 'tea-entry-walkin.mp4', poster: 'tea-door.jpg', loop: false, playbackRate: 5 }), TypeError);
});

test('source boundary: no form, chart, router, storage, polling, DOM creation or data/blob URLs', () => {
  const source = readFileSync(new URL('./motion.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /calculateZiwei|\.submit\s*\(|\.click\s*\(|innerHTML|setInterval|localStorage|sessionStorage|indexedDB|fetch\s*\(|XMLHttpRequest|sendBeacon|history\.|location\s*[.=]/);
  assert.doesNotMatch(source, /createElement|appendChild|toDataURL|createObjectURL/);
  assert.equal((source.match(/setTimeout\(/g) || []).length, 2);
});

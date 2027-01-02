import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const PLAN_A_BEATS = [];

function visit({ reduced = false } = {}) {
  const nodes = new Map(), events = {};
  const node = id => {
    if (nodes.has(id)) return nodes.get(id);
    const n = {
      id, dataset: {}, hidden: false, inert: false, open: false, disabled: false,
      scrollTop: 0, textContent: '', alt: '', children: [], handlers: {},
      addEventListener(k, fn) { this.handlers[k] = fn; },
      removeAttribute(k) { delete this[k]; delete this.dataset[k.replace('data-', '')]; delete this.dataset[k.replace('data-', '').replace(/-([a-z])/g, (_, c) => c.toUpperCase())]; },
      focus() {},
      replaceChildren(...kids) { this.children = kids; },
      append(k) { this.children.push(k); k.parentElement = this; },
      prepend(k) { this.children.unshift(k); k.parentElement = this; },
      showModal() { this.open = true; },
      close() { this.open = false; this.handlers.close?.(); },
      setAttribute(k, v) { this[k] = v; },
      getAttribute(k) { return this[k] ?? null; },
      play() { return Promise.resolve(); },
      pause() {},
      querySelectorAll() { return []; }
    };
    nodes.set(id, n);
    return n;
  };
  node('film-stage').dataset = {
    doorVideo: 'assets/cover-tea-fan-loop.mp4',
    entryVideo: 'assets/entry-push-tea.mp4',
    seatLoopVideo: 'assets/seat-watching-loop.mp4',
    ritualVideo: 'assets/tea-ritual-spell.mp4',
    doorPoster: 'assets/cover-tea-fan-poster.jpg',
    seatPoster: 'assets/seat-push-tea-end.jpg'
  };
  let callbacks, loopCallbacks, paint, deliver, opens = 0, plays = 0, pauses = 0, unloads = 0, skips = 0;
  let loopPreloaded = false, loopActive = false, loopVisible = false;
  const scenes = [], observed = [], mutedCalls = [], askCalls = [], skipCalls = [], releaseHoldCalls = [], ritualMediaEvents = [];
  const loopEvents = [];
  const motionMedia = { matches: reduced, addEventListener: (name, fn) => { events['motion-' + name] = fn; } };
  const document = {
    hidden: false,
    getElementById: id => {
      if (id === 'ritual-stage') return nodes.get('story-content')?.innerHTML?.includes('id="ritual-stage"') ? node(id) : null;
      if (id === 'ritual-sound') return nodes.get('story-content')?.innerHTML?.includes('id="ritual-sound"') ? node(id) : null;
      return id === 'entry-voice' ? null : node(id);
    },
    documentElement: { classList: { add() {} } },
    addEventListener: (name, fn) => { events[name] = fn; }
  };
  const source = readFileSync(new URL('./reader.mjs', import.meta.url), 'utf8').replace(/^import [\s\S]*?from ['"][^'"]+['"];\n/gm, '');
  runInNewContext(source, {
    document,
    window: { scrollTo() {} },
    setTimeout,
    clearTimeout,
    iztro: { version: '2.6.5' },
    TEAROOM_ENTRY_PLAYBACK_RATE: 1,
    TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS: 6000,
    TEAROOM_ENTRY_STALL_TIMEOUT_MS: 2500,
    TEAROOM_ENTRY_MAX_DURATION_MS: 38000,
    TEAROOM_ENTRY_HAS_EMBEDDED_SUBTITLES: true,
    TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS: 2500,
    TEAROOM_RITUAL_STALL_TIMEOUT_MS: 2500,
    TEAROOM_RITUAL_MAX_DURATION_MS: 9500,
    TEAROOM_SEAT_LOOP_PRELOAD_AT_S: 18,
    TEAROOM_SKIP_HANDOFF_TIMEOUT_MS: 800,
    TEAROOM_ENTRY_BEATS: PLAN_A_BEATS,
    TEAROOM_ENTRY_ANNOUNCE: '雨夜沿燈籠石級行落九巷，推開暖燈木門步入茶室，玄輕推青花熱茶，邀請你坐低揀一件心事。',
    TEAROOM_IDLE_ANNOUNCE: '雨夜九巷茶室暖燈下，玄手持展開嘅黑金摺扇坐喺木枱左邊微笑邀客，戴綠玉墜嘅灰狐九爺坐喺右邊木凳，枱前放住一杯冒煙熱茶。',
    TEAROOM_SEAT_ANNOUNCE: '青花熱茶已經推到你面前',
    TEAROOM_FALLBACK_SEAT_ANNOUNCE: '九巷茶室暖燈下靜態茶室',
    TEAROOM_RITUAL_ANNOUNCE: '玄展開黑金摺扇結印起卦',
    TOPIC_CODE: { 田宅: 'family' },
    READING_TOPICS: { 田宅: { label: '家庭' } },
    guardGrowthOffer: v => v,
    track: (name, payload = {}) => observed.push([name, JSON.parse(JSON.stringify(payload))]),
    matchMedia: () => motionMedia,
    addEventListener: (name, fn) => { events[name] = fn; },
    attachLoopVideo: (_video, cb) => {
      loopCallbacks = cb;
      return {
        preload(src) { loopPreloaded = true; loopEvents.push(['preload', src]); return true; },
        activate(src) { loopPreloaded = true; loopActive = true; loopEvents.push(['activate', src]); return Promise.resolve(true); },
        resume() { loopEvents.push(['resume']); return Promise.resolve(true); },
        pause() { loopEvents.push(['pause']); },
        unload() { loopPreloaded = false; loopActive = false; loopVisible = false; loopEvents.push(['unload']); },
        isPreloaded: () => loopPreloaded,
        isActive: () => loopActive,
        isVisible: () => loopVisible
      };
    },
    attachSceneSequence: (_video, _poster, cb) => {
      callbacks = cb;
      return {
        setScene(c) { scenes.push(c); return true; },
        play() { plays++; return Promise.resolve(true); },
        setMuted(m) { mutedCalls.push(m); return true; },
        pause() { pauses++; },
        unload() { unloads++; },
        releaseHold(fast) { releaseHoldCalls.push(Boolean(fast)); },
        skip(opts) { skips++; skipCalls.push(opts ? JSON.parse(JSON.stringify(opts)) : opts); callbacks.onComplete({ id: 'entry', reason: 'skipped' }); return true; }
      };
    },
    attachZiwei: (_dialog, _content, fn, done) => {
      paint = fn;
      deliver = done;
      const open = (skipIntro, introMode) => {
        opens++;
        askCalls.push({ skipIntro, introMode });
        paint('<h2 id="dialog-title">揀一件心事</h2>', 'rpg-topic');
      };
      open.onRitualMedia = event => { ritualMediaEvents.push(event); };
      return open;
    },
    attachResult: () => ({ show() {}, clear() {} })
  });
  return {
    node, events, scenes, observed, mutedCalls, askCalls, skipCalls, releaseHoldCalls, ritualMediaEvents, loopEvents, motionMedia, document,
    callbacks: () => callbacks,
    loopCallbacks: () => loopCallbacks,
    pick: k => {
      node('consult').dataset.phase = 'rpg-topic';
      node('story-content').handlers.click({ target: { closest: () => ({ dataset: { palace: k } }) } });
    },
    clickRitualSound: () => {
      node('story-content').handlers.click({ target: { closest: sel => sel.includes('ritual-sound-toggle') ? { dataset: { action: 'ritual-sound-toggle' } } : null } });
    },
    paint: (...v) => paint(...v),
    deliver: (...v) => deliver(...v),
    meet: () => {
      node('enter').handlers.click();
      callbacks.onComplete({ id: 'entry', reason: 'ended' });
    },
    count: () => ({ opens, plays, pauses, unloads, skips })
  };
}

test('Phase 1 v0.28.0 dual-video visit: zero cover preload -> t>=18s Video B preload -> 0ms ended handoff without DOM move -> continuous consult loop -> ritual & return home', () => {
  const f = visit();
  assert.equal(f.scenes[0].id, 'home');
  assert.equal(f.scenes[0].src, 'assets/cover-tea-fan-loop.mp4', 'cover plays seamless 1080p fan loop');
  assert.equal(f.scenes[0].poster, 'assets/cover-tea-fan-poster.jpg');
  assert.equal(f.scenes[0].loop, true);
  assert.equal(f.scenes[0].muted, true);
  assert.equal(f.count().plays, 1, 'cover loop auto-starts play when visible');
  assert.equal(f.loopEvents.filter(([e]) => e === 'preload' || e === 'activate').length, 0, 'cover phase triggers zero Video B preload');
  assert.equal(f.node('enter').disabled, false, 'CTA is clickable immediately without waiting for video download');
  assert.equal(f.node('invitation').inert, false);
  assert.equal(f.node('skip-entry').inert, true);
  assert.equal(f.node('beat-caption').hidden, true, 'zero subtitles before clicking CTA');
  assert.equal(f.node('beat-caption-text').textContent, '');
  // Cover sound toggle clarifies cover is silent and reflects entry preference
  assert.equal(f.node('sound-toggle').textContent, '入座聲：開');
  assert.equal(f.node('sound-toggle').getAttribute('aria-pressed'), 'true');
  assert.match(f.node('sound-toggle').getAttribute('aria-label'), /封面為靜音畫面/);

  f.node('enter').handlers.click();
  // Rapid second click while entering is ignored
  f.node('enter').handlers.click();
  assert.equal(f.observed.filter(([k]) => k === 'enter_room').length, 1);
  assert.equal(f.node('threshold').dataset.stage, 'entering');
  assert.equal(f.node('invitation').inert, true);
  assert.equal(f.node('skip-entry').inert, false, 'skip button is clickable from the very first moment');
  assert.equal(f.node('sound-toggle').textContent, '聲音：開');

  const entryScene = f.scenes.at(-1);
  assert.equal(entryScene.id, 'entry');
  assert.equal(entryScene.src, 'assets/entry-push-tea.mp4');
  assert.equal(entryScene.poster, 'assets/cover-tea-fan-poster.jpg');
  assert.equal(entryScene.preserveFrame, true, 'captures live cover frame without jumping to frame 0');
  assert.equal(entryScene.holdFade, false, 'uses instant opaque cut to eliminate double-fan ghosting');
  assert.equal(entryScene.allowMutedFallback, true, 'audio rejection falls back to muted playback without blocking');
  assert.equal(entryScene.firstFrameTimeoutMs, 6000);
  assert.equal(entryScene.stallTimeoutMs, 2500);
  assert.equal(entryScene.maxDurationMs, 38000);
  assert.equal(entryScene.muted, false);
  assert.equal(entryScene.beats, null, 'embedded-subtitle HD film disables web subtitle beats to eliminate double subtitles');
  assert.equal(f.node('beat-caption').hidden, true);
  assert.equal(f.node('beat-caption-text').textContent, '');
  assert.equal(f.node('scene-live').textContent, '雨夜沿燈籠石級行落九巷，推開暖燈木門步入茶室，玄輕推青花熱茶，邀請你坐低揀一件心事。');

  // Entry progress < 18s must NOT preload Video B; t >= 18.0s preloads once
  f.callbacks().onProgress({ id: 'entry', currentTime: 17.9, duration: 29.917 });
  assert.equal(f.loopEvents.filter(([e]) => e === 'preload').length, 0, 'does not preload Video B before 18s');
  f.callbacks().onProgress({ id: 'entry', currentTime: 18.0, duration: 29.917 });
  f.callbacks().onProgress({ id: 'entry', currentTime: 24.0, duration: 29.917 });
  assert.deepEqual(f.loopEvents.filter(([e]) => e === 'preload'), [['preload', 'assets/seat-watching-loop.mp4']]);

  // Even if onBeat fires during playback, web subtitle overlay stays hidden and empty (zero double subtitles)
  f.callbacks().onBeat({ id: 'entry', beat: { id: 'legacy', caption: '不應疊字', announce: '讀屏提示' } });
  assert.equal(f.node('beat-caption').hidden, true);
  assert.equal(f.node('beat-caption').getAttribute('aria-hidden'), 'true');
  assert.equal(f.node('beat-caption-text').textContent, '');
  assert.equal(f.node('scene-live').textContent, '讀屏提示');

  // Browser audio fallback updates toggle cleanly without blocking; user click tries unmuting
  f.callbacks().onAudioFallback({ id: 'entry' });
  assert.equal(f.node('sound-toggle').textContent, '聲音：關');
  assert.equal(f.node('sound-toggle').getAttribute('aria-pressed'), 'false');
  assert.equal(f.node('consult').open, false, 'audio fallback never blocks or kicks out playback');
  f.node('sound-toggle').handlers.click();
  assert.equal(f.node('sound-toggle').textContent, '聲音：開');
  assert.deepEqual(f.mutedCalls, [false]);

  // User mutes and unmutes during playback; web subtitle overlay stays suppressed (film has embedded subtitles)
  f.node('sound-toggle').handlers.click();
  assert.equal(f.node('sound-toggle').textContent, '聲音：關');
  assert.equal(f.node('beat-caption').hidden, true);
  assert.equal(f.node('beat-caption-text').textContent, '');
  f.node('sound-toggle').handlers.click();
  assert.equal(f.node('sound-toggle').textContent, '聲音：開');
  assert.deepEqual(f.mutedCalls, [false, true, false]);

  // Natural end activates Video B, keeps Video A on last frame until Video B paints first frame, and NEVER reparents #scene-media
  const scenesBeforeEnd = f.scenes.length;
  f.callbacks().onComplete({ id: 'entry', reason: 'ended' });
  // Duplicate ended/skip/timeout after seating cannot re-open consult
  f.callbacks().onComplete({ id: 'entry', reason: 'timeout' });
  f.callbacks().onComplete({ id: 'entry', reason: 'skipped' });
  assert.equal(f.count().opens, 1);
  assert.deepEqual(f.askCalls, [{ skipIntro: false, introMode: 'watched' }]);
  assert.equal(f.node('desk-scene').children.length, 0, 'zero DOM reparenting of #scene-media into #desk-scene');
  assert.equal(f.node('threshold').hidden, false, 'fixed backdrop stage remains visible underneath transparent #consult');
  assert.equal(f.node('threshold').dataset.stage, 'seated');
  assert.equal(f.node('scene-media').dataset.stage, 'seated');
  assert.equal(f.node('scene-media').dataset.consultPhase, 'rpg-topic');
  assert.equal(f.scenes.length, scenesBeforeEnd, 'Video A stays on last frame until Video B first frame is painted');
  assert.deepEqual(f.loopEvents.at(-1), ['activate', 'assets/seat-watching-loop.mp4']);
  assert.equal(f.node('beat-caption').hidden, true, 'captions hide once seated');
  assert.equal(f.node('skip-entry').inert, true);
  assert.equal(f.node('consult').open, true);

  // Next frame after Video B paints first frame -> Video A is cleanly released to desk
  f.loopCallbacks().onVisible();
  const deskScene = f.scenes.at(-1);
  assert.equal(deskScene.id, 'desk');
  assert.equal(deskScene.src, null);
  assert.equal(deskScene.poster, 'assets/seat-push-tea-end.jpg');
  assert.equal(deskScene.muted, true);

  const sceneCount = f.scenes.length;
  const loopCount = f.loopEvents.length;
  for (const phase of ['rpg-topic', 'rpg-situation', 'rpg-followup', 'rpg-bridge', 'career-setup']) {
    f.node('consult-body').scrollTop = 320;
    f.paint('<h2 id="dialog-title">下一步</h2>', phase);
    assert.equal(f.node('consult-body').scrollTop, 0);
    assert.equal(f.node('scene-media').dataset.consultPhase, phase);
    assert.equal(f.scenes.length, sceneCount, 'dialogue/intake steps never touch Video A');
    assert.equal(f.loopEvents.length, loopCount, 'dialogue/intake steps never reload, pause or reset Video B');
  }

  // Non-cinema ritual unloads Video B and pauses Video A
  const pausesBefore = f.count().pauses;
  f.paint('<h2 id="dialog-title">為你點星</h2>', 'career-ritual');
  assert.deepEqual(f.loopEvents.at(-1), ['unload']);
  assert.equal(f.count().pauses, pausesBefore + 1);
  const playsBefore = f.count().plays;
  f.events.visibilitychange();
  assert.equal(f.count().plays, playsBefore, 'non-cinema ritual stays paused on visibilitychange');

  f.paint('<section id="ritual-stage"><button id="ritual-sound" data-action="ritual-sound-toggle"></button><h2 id="dialog-title">起卦</h2></section>', 'career-ritual');
  const ritualScene = f.scenes.at(-1);
  assert.equal(ritualScene.id, 'ritual');
  assert.equal(ritualScene.src, 'assets/tea-ritual-spell.mp4');
  assert.equal(ritualScene.loop, false);
  assert.equal(ritualScene.waitForFirstFrame, true, 'ritual waits for first decoded frame before releasing Video B');
  assert.equal(ritualScene.muted, false, 'ritual inherits soundEnabled=true');
  assert.equal(ritualScene.allowMutedFallback, true, 'ritual allows muted fallback on autoplay restriction');
  assert.equal(ritualScene.firstFrameTimeoutMs, 2500);
  assert.equal(ritualScene.stallTimeoutMs, 2500);
  assert.equal(f.node('ritual-sound').textContent, '聲音：開');
  assert.equal(f.node('consult').dataset.ritual, 'cinema');
  assert.equal(f.node('scene-media').dataset.ritual, 'cinema');
  const cinemaPlays = f.count().plays;
  f.events.visibilitychange();
  assert.equal(f.count().plays, cinemaPlays + 1, 'cinema ritual resumes playback on visibilitychange');

  f.pick('田宅');
  const unloadsBeforeBook = f.count().unloads;
  f.deliver({
    chart: { fiveElementsClass: '土五局' },
    input: { year: 1995, month: 8, day: 15, time: '09:30', gender: 'male' },
    alias: '例', question: '', subject: '家庭', reply: '同盤', offer: true
  });
  assert.deepEqual(f.observed, [['enter_room', {}], ['topic_selected', { topic: 'family' }], ['chart_generated', { topic: 'family' }]]);
  assert.equal(f.node('top').hidden, false);
  assert.equal(f.node('threshold').hidden, true, 'reading view hides backdrop stage');
  assert.equal(f.count().pauses, pausesBefore + 2);
  assert.equal(f.count().unloads, unloadsBeforeBook + 1, 'showBook unloads ritual video immediately');
  assert.equal(f.mutedCalls.at(-1), true, 'showBook mutes ritual audio immediately (0ms leftover)');

  const playsBeforeFinish = f.count().plays;
  f.node('finish').handlers.click();
  assert.equal(f.node('desk-scene').children.length, 0);
  assert.equal(f.node('threshold').hidden, false);
  assert.equal(f.scenes.at(-1).id, 'home');
  assert.equal(f.scenes.at(-1).src, 'assets/cover-tea-fan-loop.mp4');
  assert.equal(f.scenes.at(-1).poster, 'assets/cover-tea-fan-poster.jpg');
  assert.equal(f.scenes.at(-1).loop, true);
  assert.equal(f.scenes.at(-1).muted, true);
  assert.equal(f.count().plays, playsBeforeFinish + 1);
  assert.equal(f.node('top').hidden, true);
  assert.equal(f.node('chart-label').textContent, '');
  assert.equal(f.node('invitation').inert, false);
  assert.equal(f.node('skip-entry').inert, true);
  assert.equal(f.node('sound-toggle').textContent, '入座聲：開');
});

test('leave-desk from consult unloads Video B and restores muted looping cover-tea-fan-loop.mp4', () => {
  const f = visit();
  f.meet();
  f.loopCallbacks().onVisible();
  assert.equal(f.node('consult').open, true);
  assert.equal(f.scenes.at(-1).id, 'desk');
  const playsBeforeLeave = f.count().plays;
  f.node('leave-desk').handlers.click();
  assert.equal(f.node('consult').open, false);
  assert.equal(f.node('threshold').hidden, false);
  assert.equal(f.node('threshold').dataset.stage, 'threshold');
  assert.equal(f.node('desk-scene').children.length, 0);
  assert.deepEqual(f.loopEvents.at(-1), ['unload']);
  assert.equal(f.scenes.at(-1).id, 'home');
  assert.equal(f.scenes.at(-1).src, 'assets/cover-tea-fan-loop.mp4');
  assert.equal(f.scenes.at(-1).poster, 'assets/cover-tea-fan-poster.jpg');
  assert.equal(f.scenes.at(-1).loop, true);
  assert.equal(f.scenes.at(-1).muted, true);
  assert.equal(f.count().plays, playsBeforeLeave + 1);
});

test('pre-muting on cover starts entry video muted without affecting muted cover loop', () => {
  const f = visit();
  f.node('sound-toggle').handlers.click();
  assert.equal(f.node('sound-toggle').textContent, '入座聲：關');
  assert.equal(f.node('sound-toggle').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(f.mutedCalls, [], 'cover loop stays muted without unnecessary setMuted calls');
  f.node('enter').handlers.click();
  assert.equal(f.scenes.at(-1).id, 'entry');
  assert.equal(f.scenes.at(-1).muted, true);
  assert.equal(f.node('sound-toggle').textContent, '聲音：關');
});

test('skip locks live frame, switches poster to seat-push-tea-end.jpg, activates Video B and fades hold in 220ms; timeout/error/blocked also stay in tearoom; reduced-motion fires zero MP4', async () => {
  // 1. Skip handoff: fast Video B decode triggers 220ms releaseHold immediately
  {
    const f = visit();
    f.node('enter').handlers.click();
    f.node('skip-entry').handlers.click();
    assert.deepEqual(f.skipCalls, [{ preserveFrame: true }]);
    assert.equal(f.node('consult').open, true);
    assert.equal(f.count().opens, 1);
    assert.deepEqual(f.askCalls, [{ skipIntro: false, introMode: 'fallback' }]);
    assert.equal(f.scenes.at(-1).id, 'desk');
    assert.equal(f.scenes.at(-1).poster, 'assets/seat-push-tea-end.jpg', 'skip never cuts back to open-fan cover poster');
    assert.equal(f.scenes.at(-1).keepHold, true);
    assert.deepEqual(f.loopEvents.at(-1), ['activate', 'assets/seat-watching-loop.mp4']);
    assert.equal(f.releaseHoldCalls.length, 0);
    f.loopCallbacks().onVisible();
    assert.deepEqual(f.releaseHoldCalls, [true], 'releases hold with 220ms skip fade as soon as Video B paints');
    f.node('leave-desk').handlers.click();
  }

  // 2. Skip handoff with slow network (>800ms): timeout releases hold to seat-push-tea-end.jpg without blocking
  {
    const f = visit();
    f.node('enter').handlers.click();
    f.node('skip-entry').handlers.click();
    assert.equal(f.releaseHoldCalls.length, 0);
    await new Promise(r => setTimeout(r, 860));
    assert.deepEqual(f.releaseHoldCalls, [true], '800ms timeout fades hold out to seat-push-tea-end.jpg');
    f.node('leave-desk').handlers.click();
  }

  // 3. Timeout, error, blocked stay on seat-push-tea-end.jpg + Video B in fallback mode
  for (const mode of ['timeout', 'error', 'blocked']) {
    const f = visit();
    f.node('enter').handlers.click();
    if (mode === 'timeout') f.callbacks().onComplete({ id: 'entry', reason: 'timeout' });
    else f.callbacks().onState({ id: 'entry', state: mode });
    assert.equal(f.node('consult').open, true, mode);
    assert.deepEqual(f.askCalls, [{ skipIntro: false, introMode: 'fallback' }], mode);
    assert.equal(f.scenes.at(-1).id, 'desk', mode);
    assert.equal(f.scenes.at(-1).poster, 'assets/seat-push-tea-end.jpg', mode);
    assert.deepEqual(f.loopEvents.at(-1), ['activate', 'assets/seat-watching-loop.mp4'], mode);
    assert.equal(f.node('skip-entry').inert, true, mode);
    assert.equal(f.node('beat-caption').hidden, true, mode);
  }

  // 4. Reduced motion: strictly zero Video B preload/activate, static seat-push-tea-end.jpg
  {
    const f = visit({ reduced: true });
    f.node('enter').handlers.click();
    f.callbacks().onProgress({ id: 'entry', currentTime: 20.0, duration: 29.917 });
    f.callbacks().onState({ id: 'entry', state: 'reduced' });
    assert.equal(f.node('consult').open, true);
    assert.deepEqual(f.askCalls, [{ skipIntro: false, introMode: 'fallback' }]);
    assert.equal(f.scenes.at(-1).poster, 'assets/seat-push-tea-end.jpg');
    assert.equal(f.loopEvents.filter(([e]) => e === 'preload' || e === 'activate').length, 0, 'reduced motion triggers zero Video B requests');
  }
});

test('visibilitychange, motion preference change, pagehide and persisted pageshow manage dual-video playback cleanly', () => {
  const f = visit();
  const homePlays = f.count().plays;
  f.document.hidden = true;
  f.events.visibilitychange();
  assert.equal(f.count().plays, homePlays);
  f.document.hidden = false;
  f.events.visibilitychange();
  assert.equal(f.count().plays, homePlays + 1, 'cover fan loop resumes when tab becomes visible');
  f.events['motion-change']();
  assert.equal(f.count().plays, homePlays + 2, 'cover fan loop responds to reduced-motion preference change');

  f.node('enter').handlers.click();
  const plays = f.count().plays;
  f.document.hidden = true;
  f.events.visibilitychange();
  assert.equal(f.count().plays, plays);
  f.document.hidden = false;
  f.events.visibilitychange();
  assert.equal(f.count().plays, plays + 1);
  f.events['motion-change']();
  assert.equal(f.count().plays, plays + 2);

  f.callbacks().onComplete({ id: 'entry', reason: 'ended' });
  f.loopCallbacks().onVisible();
  f.paint('<h2 id="dialog-title">生辰</h2>', 'career-setup');
  const deskPlays = f.count().plays;
  const resumesBefore = f.loopEvents.filter(([e]) => e === 'resume').length;
  f.events.visibilitychange();
  assert.equal(f.count().plays, deskPlays, 'consult visibilitychange does not restart Video A');
  assert.equal(f.loopEvents.filter(([e]) => e === 'resume').length, resumesBefore + 1, 'consult visibilitychange resumes Video B');

  const setsBeforeHide = f.scenes.length;
  f.events.pagehide();
  assert.equal(f.scenes.length, setsBeforeHide, 'pagehide pauses without calling setScene/poster reload');
  assert.equal(f.node('consult').open, false);
  assert.deepEqual(f.loopEvents.at(-1), ['unload']);
  f.events.pageshow({ persisted: true });
  assert.equal(f.scenes.length, setsBeforeHide + 1);
  assert.equal(f.scenes.at(-1).id, 'home');
  assert.equal(f.scenes.at(-1).src, 'assets/cover-tea-fan-loop.mp4');
  assert.equal(f.scenes.at(-1).loop, true);
});

test('Phase 1 v0.28.0 page and styles preserve strict CSP hygiene, locked copy, dual-video z-index stack, zero DOM move, 320x568 eye-line safe zone and responsive layout', () => {
  const html = readFileSync(new URL('./page.html', import.meta.url), 'utf8');
  const visitCss = readFileSync(new URL('./visit.css', import.meta.url), 'utf8');
  const growthCss = readFileSync(new URL('./growth.css', import.meta.url), 'utf8');
  const readerSrc = readFileSync(new URL('./reader.mjs', import.meta.url), 'utf8');
  const motionSrc = readFileSync(new URL('../motion/motion.mjs', import.meta.url), 'utf8');

  assert.doesNotMatch(html, /\sstyle=|\son[a-z]+=/i);
  assert.doesNotMatch(html, /@@(?:ARRIVAL|ENTRY|LOBBY|DOOR|TEA_WINDOW|TEA_ENTRY_AUDIO|TEA_ENTRY_POSTER|TEA_SEAT_VIDEO)@@|tea-door-idle|cover-tea-invite|entry-intro-v26|seat-end-v26|30秒|先見佛龕|推門入座|直接入座|entry-voice|雕花木門|合起嘅黑金摺扇|飲杯茶，開始睇盤|窗外落緊雨，熱茶啱啱斟好|睇清命盤，搵返方向。/);
  assert.doesNotMatch(readerSrc, /entry-voice|entryAudio(?!MutedByBrowser)|seatVideo|tea-door-idle|entry-intro-v26|seat-end-v26|推門入座|直接入座|30秒|deskScene\.append|stage\.prepend/);
  assert.doesNotMatch(motionSrc, /周圍燈火咁光|廟街夜雨|雕花木門|30秒/);
  assert.match(html, /id="scene-poster"[^>]*width="1080" height="1920"/);
  assert.match(html, /id="scene-video-a"[^>]*autoplay loop muted playsinline disablepictureinpicture disableremoteplayback/);
  assert.match(html, /id="scene-video-b"[^>]*loop muted playsinline disablepictureinpicture disableremoteplayback/);
  assert.match(html, /id="threshold"[^>]*data-embedded-subtitles="true"/);
  assert.match(html, /id="beat-caption"[^>]*hidden/);
  for (const copy of [
    '玄與九爺｜九巷茶室紫微斗數・睇清命盤方向',
    '九巷茶室 · 紫微斗數',
    '有啲事，你可能諗咗好耐。',
    '明明已經好努力，點解仲係差咁啲？',
    '免費睇吓我嘅命盤',
    '免費試讀 · 唔使登入或付款',
    '入座聲：開',
    '直接揀問題'
  ]) {
    assert.ok(html.includes(copy), 'missing Plan A copy: ' + copy);
  }
  for (const marker of ['@@TEA_DOOR_VIDEO@@', '@@TEA_ENTRY_VIDEO@@', '@@TEA_SEAT_LOOP_VIDEO@@', '@@TEA_RITUAL_VIDEO@@', '@@TEA_DOOR@@', '@@TEA_SEAT@@', '@@DESK@@', '@@SHARE_PORTRAIT@@', '@@BOOK_ART@@']) {
    assert.ok(html.includes(marker), 'missing ' + marker);
  }
  assert.match(visitCss, /\.beat-caption\[hidden\],#threshold:not\(\[data-stage="entering"\]\) \.beat-caption,#threshold\[data-embedded-subtitles="true"\] \.beat-caption\{display:none!important\}/);
  assert.match(visitCss, /@keyframes teaWarmBreath\{/);
  assert.match(visitCss, /\.btn-luopan-text\{font:700 clamp\(15px,4\.3vw,17px\)\/1\.25 var\(--min\);letter-spacing:\.08em;/);
  assert.match(visitCss, /\.art-img\{z-index:1\}/);
  assert.match(visitCss, /\.art-video,\.art-video--primary\{z-index:2;pointer-events:none\}/);
  assert.match(visitCss, /\.art-video--loop\{z-index:3;pointer-events:none;opacity:0\}/);
  assert.match(visitCss, /\.art-video--loop\.is-visible\{opacity:1\}/);
  assert.match(visitCss, /\.art-hold\{z-index:4;[^}]*transition:opacity \.3s ease-out\}/);
  assert.match(visitCss, /\.art-hold\.is-skip-fade\{transition:opacity \.22s ease-out\}/);
  assert.match(visitCss, /\.art-hold\.is-fading\{opacity:0\}/);
  assert.match(visitCss, /#consult::backdrop\{background:transparent\}/);
  assert.match(visitCss, /#consult\[data-phase="career-ritual"\]:not\(\[data-ritual="cinema"\]\) \.desk-art\{display:none\}/);
  const setupBodyRule = visitCss.match(/#consult\[data-phase="career-setup"\] \.consult-body\{[^}]*\}/)?.[0] || '';
  assert.match(setupBodyRule, /max-height:58dvh/);
  assert.match(setupBodyRule, /linear-gradient\(to bottom,rgba\(13,18,17,0\) 0%/);
  assert.doesNotMatch(setupBodyRule, /backdrop-filter/i);
  assert.match(visitCss, /\.profile-row\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(visitCss, /#consult #dialog-title:focus[^{]*\{outline:none\}/);
  assert.match(growthCss, /#purchase-title:focus\s*\{outline:none\}/);
  assert.match(visitCss, /#consult :focus-visible\{outline:/);
  const shortScreenBlock = visitCss.match(/@media\(max-height:600px\)\{[\s\S]*?\n\}/)?.[0] || '';
  assert.match(shortScreenBlock, /\.btn-luopan\{min-height:48px;/);
  assert.doesNotMatch(shortScreenBlock, /min-height:44px|font-size:12px|font-size:21px|font-size:11\.5px/);
  assert.match(visitCss, /\.ritual-actions\{\s*display:flex;align-items:center;gap:6px;flex-shrink:0;/);
  assert.match(visitCss, /\.ritual-sound,\.ritual-skip\{/);
  assert.match(shortScreenBlock, /translateY\(-7%\)/);
  assert.match(shortScreenBlock, /max-height:57dvh/);
  assert.match(shortScreenBlock, /\.ritual-bottom\{padding:24px 14px max\(12px,env\(safe-area-inset-bottom\)\);gap:6px\}/);
  assert.match(shortScreenBlock, /\.ritual-lead\{font-size:12\.5px;line-height:1\.35;letter-spacing:\.06em\}/);
  assert.match(shortScreenBlock, /\.ritual-phrases\{gap:5px\}/);
});

test('Phase 2 v0.29.0 cinema ritual: zero-flash Video B handoff, sound inheritance, allowMutedFallback, bidirectional sound toggle, instant audio cutoff on skip/book, and reduced-motion 0 MP4', () => {
  // 1. Entering cinema ritual from career-setup keeps Video B active until Video A emits playing (after rVFC/double-rAF)
  {
    const f = visit();
    f.meet();
    f.loopCallbacks().onVisible();
    f.paint('<h2 id="dialog-title">留低出生時間</h2>', 'career-setup');
    const unloadsBeforeRitual = f.loopEvents.filter(([e]) => e === 'unload').length;

    const ritualMeta = f.paint('<section id="ritual-stage"><button id="ritual-sound" data-action="ritual-sound-toggle"></button><h2 id="dialog-title">起卦</h2></section>', 'career-ritual');
    assert.equal(ritualMeta?.mediaDriven, true, 'cinema ritual paint returns mediaDriven handle for ended/first-frame reveal timing');
    assert.equal(typeof ritualMeta?.remainingMs, 'function');
    assert.equal(f.loopEvents.filter(([e]) => e === 'unload').length, unloadsBeforeRitual, 'must NOT unload Video B before Video A first frame is decoded');
    const ritualScene = f.scenes.at(-1);
    assert.equal(ritualScene.id, 'ritual');
    assert.equal(ritualScene.src, 'assets/tea-ritual-spell.mp4');
    assert.equal(ritualScene.waitForFirstFrame, true);
    assert.equal(ritualScene.muted, false);
    assert.equal(ritualScene.allowMutedFallback, true);
    assert.equal(ritualScene.firstFrameTimeoutMs, 2500);
    assert.equal(ritualScene.stallTimeoutMs, 2500);
    assert.equal(f.node('beat-caption').hidden, true, 'zero double subtitles during ritual');
    assert.equal(f.node('beat-caption-text').textContent, '');

    // Once Video A paints first frame -> onState playing -> Video B unloads with 0 flash and notifies ritual media playing
    f.callbacks().onState({ id: 'ritual', state: 'playing' });
    assert.equal(f.loopEvents.filter(([e]) => e === 'unload').length, unloadsBeforeRitual + 1, 'unloads Video B right after Video A paints first frame');
    assert.deepEqual(f.ritualMediaEvents, ['playing']);

    // When ritual video finishes full 8.00s -> onComplete ended notifies ziwei to open book cleanly
    f.callbacks().onComplete({ id: 'ritual', reason: 'ended' });
    assert.deepEqual(f.ritualMediaEvents, ['playing', 'ended']);

    // Browser blocks unmuted ritual -> onAudioFallback updates ritual sound toggle to 聲音：關; click re-enables sound
    f.callbacks().onAudioFallback({ id: 'ritual' });
    assert.equal(f.node('ritual-sound').textContent, '聲音：關');
    assert.equal(f.node('ritual-sound').getAttribute('aria-pressed'), 'false');
    f.clickRitualSound();
    assert.equal(f.node('ritual-sound').textContent, '聲音：開');
    assert.equal(f.node('ritual-sound').getAttribute('aria-pressed'), 'true');
    assert.equal(f.mutedCalls.at(-1), false);

    // User mutes during ritual -> syncs bidirectionally with soundEnabled (reflected on cover toggle after returning home)
    f.clickRitualSound();
    assert.equal(f.node('ritual-sound').textContent, '聲音：關');
    assert.equal(f.node('ritual-sound').getAttribute('aria-pressed'), 'false');
    assert.equal(f.mutedCalls.at(-1), true);
    assert.equal(f.node('sound-toggle').textContent, '入座聲：關');

    // Opening book (skip-ritual or 8.1s reveal) immediately mutes, pauses and unloads ritual video
    const pausesBefore = f.count().pauses;
    const unloadsBefore = f.count().unloads;
    f.deliver({
      chart: { fiveElementsClass: '水二局' },
      input: { year: 1995, month: 8, day: 15, time: '09:30', gender: 'male' },
      alias: '阿澄', question: '', subject: '家庭', reply: '同盤', offer: true
    });
    assert.equal(f.mutedCalls.at(-1), true);
    assert.equal(f.count().pauses, pausesBefore + 1);
    assert.equal(f.count().unloads, unloadsBefore + 1);
    assert.equal(f.node('top').hidden, false);

    // Returning home preserves muted preference synced from ritual toggle
    f.node('finish').handlers.click();
    assert.equal(f.node('sound-toggle').textContent, '入座聲：關');
  }

  // 2. Pre-muting on cover carries muted=true into ritual and initializes #ritual-sound to 聲音：關; timeout degrades smoothly without blocking showBook
  {
    const f = visit();
    f.node('sound-toggle').handlers.click();
    assert.equal(f.node('sound-toggle').textContent, '入座聲：關');
    f.meet();
    f.loopCallbacks().onVisible();
    const unloadsBefore = f.loopEvents.filter(([e]) => e === 'unload').length;
    f.paint('<section id="ritual-stage"><button id="ritual-sound" data-action="ritual-sound-toggle"></button><h2 id="dialog-title">起卦</h2></section>', 'career-ritual');
    assert.equal(f.scenes.at(-1).muted, true, 'ritual inherits pre-muted soundEnabled=false');
    assert.equal(f.node('ritual-sound').textContent, '聲音：關');
    assert.equal(f.node('ritual-sound').getAttribute('aria-pressed'), 'false');
    // Timeout degrades cleanly by unloading Video B onto static poster and notifying fallback without blocking showBook
    f.callbacks().onState({ id: 'ritual', state: 'timeout' });
    assert.equal(f.loopEvents.filter(([e]) => e === 'unload').length, unloadsBefore + 1);
    assert.deepEqual(f.ritualMediaEvents, ['fallback']);
    f.callbacks().onComplete({ id: 'ritual', reason: 'timeout' });
    assert.deepEqual(f.ritualMediaEvents, ['fallback', 'fallback']);
    f.deliver({
      chart: { fiveElementsClass: '火六局' },
      input: { year: 1995, month: 8, day: 15, time: '09:30', gender: 'male' },
      alias: '阿澄', question: '', subject: '家庭', reply: '同盤', offer: true
    });
    assert.equal(f.node('top').hidden, false);
  }

  // 3. prefers-reduced-motion: reduce strictly issues 0 MP4/audio requests on ritual
  {
    const f = visit({ reduced: true });
    f.meet();
    const scenesBefore = f.scenes.length;
    const playsBefore = f.count().plays;
    const meta = f.paint('<section id="ritual-stage"><button id="ritual-sound" data-action="ritual-sound-toggle"></button><h2 id="dialog-title">起卦</h2></section>', 'career-ritual');
    assert.equal(meta, undefined, 'reduced motion does not attach mediaDriven ritual timer');
    assert.equal(f.scenes.length, scenesBefore, 'reduced motion never sets ritual MP4 scene');
    assert.equal(f.count().plays, playsBefore, 'reduced motion never plays ritual MP4/audio');
    assert.equal(f.loopEvents.filter(([e]) => e === 'preload' || e === 'activate').length, 0);
  }
});

test('v0.29.1 static 404.html template and build artifact enforce strict CSP, zero external URLs, zero local paths, and manifest inclusion', () => {
  const tpl = readFileSync(new URL('./404.html', import.meta.url), 'utf8');
  assert.match(tpl, /data-edition="@@VERSION@@"/);
  assert.match(tpl, /name="referrer" content="no-referrer"/);
  assert.match(tpl, /http-equiv="Content-Security-Policy" content="@@POLICY@@"/);
  assert.match(tpl, /href="\/"/);
  assert.doesNotMatch(tpl, /https?:\/\/|\/Users\/|\sstyle=|\son[a-z]+=/i);

  const built404 = readFileSync(new URL('../public-preview/404.html', import.meta.url), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('../release-manifest.json', import.meta.url), 'utf8'));
  assert.ok(Object.hasOwn(manifest.files, '404.html'), 'release-manifest.json tracks 404.html');
  assert.match(built404, new RegExp(`data-edition="${manifest.version.replaceAll('.', '\\.')}"`));
  assert.match(built404, /default-src 'none'; style-src 'sha256-[A-Za-z0-9+/=]+'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'/);
  assert.doesNotMatch(built404, /@@[A-Z_]+@@|https?:\/\/|\/Users\/|\sstyle=|\son[a-z]+=/i);
});

test('Phase 4 v0.31.2: Take A SHA-256 & version 0.31.2, currentTime CSS sync (0.30s line 2), eager book art preload/decode, single showBook, and NotAllowedError sound toggle sync', async () => {
  // 1. Version 0.31.2 & byte-identical Take A MP4 SHA-256 across assets/ and public-preview/assets/
  const EXPECTED_SHA = '0f59146244da2dee58143f38c551c506e5933af78db78fdc04fae1adaec124ca';
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const manifest = JSON.parse(readFileSync(new URL('../release-manifest.json', import.meta.url), 'utf8'));
  const srcMp4 = readFileSync(new URL('../assets/tea-ritual-spell.mp4', import.meta.url));
  const pubMp4 = readFileSync(new URL('../public-preview/assets/tea-ritual-spell.mp4', import.meta.url));
  const pubHtml = readFileSync(new URL('../public-preview/index.html', import.meta.url), 'utf8');
  assert.equal(pkg.version, '0.31.2');
  assert.equal(manifest.version, '0.31.2');
  assert.equal(createHash('sha256').update(srcMp4).digest('hex'), EXPECTED_SHA);
  assert.equal(createHash('sha256').update(pubMp4).digest('hex'), EXPECTED_SHA);
  assert.equal(manifest.files['assets/tea-ritual-spell.mp4'], EXPECTED_SHA);
  assert.ok(pubHtml.includes('assets/tea-ritual-spell.mp4?v=0f5914624'), 'cache-busting query matches Take A SHA-256 prefix');

  // 2. CSS replaces fixed animation-delay with media-driven .is-shown, gives phrase 2 ~0.30s fade-in, pauses on buffering, and removes loading="lazy" on book first-screen art
  const visitCss = readFileSync(new URL('./visit.css', import.meta.url), 'utf8');
  const styleCss = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
  const pageHtml = readFileSync(new URL('./page.html', import.meta.url), 'utf8');
  assert.doesNotMatch(visitCss, /\.ritual-phrase--1\{animation:ritual-ink-in[^}]*2\.7s/);
  assert.doesNotMatch(visitCss, /\.ritual-phrase--2\{animation:ritual-ink-in[^}]*4\.1s/);
  assert.doesNotMatch(visitCss, /\.ritual-phrase--3\{animation:ritual-ink-in[^}]*5\.5s/);
  assert.doesNotMatch(visitCss, /\.ritual-seal--cinnabar\{animation:ritual-seal-in[^}]*6\.8s/);
  assert.match(visitCss, /\.ritual-phrase--2\.is-shown\{animation:ritual-ink-in \.3s ease-out both\}/);
  assert.match(visitCss, /\.ritual-stage\[data-ritual-sync\] \.ritual-seal--cinnabar:not\(\.is-shown\)\{animation:none;opacity:0\}/);
  assert.match(visitCss, /#scene-video-a,#scene-video-b\{background:#0d1211\}/);
  assert.match(visitCss, /\.ritual-stage\[data-ritual-paused="true"\][^{]*\{animation-play-state:paused\}/);
  assert.match(styleCss, /html\{[^}]*background:#0d1211/);
  assert.match(styleCss, /\.book-panel\{[^}]*#0d1211/);
  assert.match(styleCss, /\.roll\.is-opening\{animation:book-unveil/);
  assert.doesNotMatch(pageHtml, /class="comic-panel hero-panel"><img[^>]*loading="lazy"/);
  assert.doesNotMatch(pageHtml, /src="@@BOOK_ART@@"[^>]*loading="lazy"/);

  // 3. reader.mjs preloads & decodes book art during ritual, forwards waiting/progress, syncs NotAllowedError sound toggle & one-tap unmute, and guards single showBook
  const preloadedUrls = [];
  let decodedBookDom = 0;
  class FakeImage {
    complete = false;
    naturalWidth = 0;
    listeners = {};
    addEventListener(k, fn) { this.listeners[k] = fn; }
    set src(v) { this._src = v; preloadedUrls.push(v); this.complete = true; this.naturalWidth = 501; this.listeners.load?.(); }
    get src() { return this._src || ''; }
    decode() { return Promise.resolve(); }
  }
  const f = visit();
  // Wire book art images onto #top so preloadBookArt() finds them
  const heroImg = { getAttribute: () => 'assets/desk-same-room-v2.jpg', complete: true, naturalWidth: 1080, decode: () => { decodedBookDom++; return Promise.resolve(); } };
  const bookImg = { getAttribute: () => 'assets/book-seat.png', complete: true, naturalWidth: 501, decode: () => { decodedBookDom++; return Promise.resolve(); } };
  f.node('top').querySelectorAll = sel => sel.includes('book-panel') ? [heroImg, bookImg] : [];
  f.node('top').classList = { set: new Set(), add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); } };

  f.meet();
  f.loopCallbacks().onVisible();
  const ritualEvents = [];
  const origHandler = f.ritualMediaEvents;
  assert.ok(Array.isArray(origHandler));
  // Enter cinema ritual: frameProgress=true and book art decoded
  f.paint('<section id="ritual-stage"><button id="ritual-sound" data-action="ritual-sound-toggle"></button><h2 id="dialog-title">起卦</h2></section>', 'career-ritual');
  assert.equal(f.scenes.at(-1).frameProgress, true, 'ritual enables frameProgress for rVFC/rAF currentTime tracking');
  assert.equal(decodedBookDom, 2, 'preloads & decodes hero and book-seat images during ritual');

  // Waiting & progress forward cleanly to ziwei ritual handler
  f.callbacks().onState({ id: 'ritual', state: 'playing' });
  f.callbacks().onState({ id: 'ritual', state: 'loading' });
  f.callbacks().onProgress({ id: 'ritual', currentTime: 4.10, duration: 8.0 });
  assert.deepEqual(f.ritualMediaEvents.slice(-3), ['playing', 'waiting', 'progress']);

  // NotAllowedError audio fallback -> button accurately shows 聲音：關 (aria-pressed="false"); one tap unmutes & resumes if paused
  f.callbacks().onAudioFallback({ id: 'ritual' });
  assert.equal(f.node('ritual-sound').textContent, '聲音：關');
  assert.equal(f.node('ritual-sound').getAttribute('aria-pressed'), 'false');
  f.node('scene-video-a').paused = true;
  f.node('scene-video-a').ended = false;
  const playsBeforeUnmute = f.count().plays;
  f.clickRitualSound();
  assert.equal(f.node('ritual-sound').textContent, '聲音：開');
  assert.equal(f.node('ritual-sound').getAttribute('aria-pressed'), 'true');
  assert.equal(f.mutedCalls.at(-1), false);
  assert.equal(f.count().plays, playsBeforeUnmute + 1, 'one-tap unmute resumes paused ritual video in same gesture');

  // Duplicate showBook call is strictly ignored (single-fire guard)
  const sampleReading = {
    chart: { fiveElementsClass: '水二局' },
    input: { year: 1995, month: 8, day: 15, time: '09:30', gender: 'male' },
    alias: '阿澄', question: '', subject: '家庭', reply: '同盤', offer: true
  };
  f.deliver(sampleReading);
  const trackedAfterFirst = f.observed.filter(([k]) => k === 'chart_generated').length;
  f.deliver(sampleReading);
  assert.equal(f.observed.filter(([k]) => k === 'chart_generated').length, trackedAfterFirst, 'showBook fires strictly once');
  assert.equal(f.node('top').classList.set.has('is-opening'), true, 'applies smooth unveil transition on open');
  assert.ok(FakeImage);
  assert.deepEqual(preloadedUrls, []);
});

test('Plan A entry preloads seat-push-tea-end.jpg behind playing video, waits on natural end if needed, and seats immediately on skip', async () => {
  const preloaded = [];
  class FakeImage {
    complete = false;
    naturalWidth = 0;
    decoded = false;
    listeners = {};
    addEventListener(k, fn) { this.listeners[k] = fn; }
    set src(v) { this._src = v; preloaded.push(this); }
    get src() { return this._src || ''; }
    decode() { this.decoded = true; return Promise.resolve(); }
    finishLoad(w = 1080) {
      this.complete = true;
      this.naturalWidth = w;
      this.listeners.load?.();
    }
  }
  const nodes = new Map(), scenes = [], askCalls = [];
  let callbacks, loopCallbacks, skips = 0, loopPreloaded = false;
  const node = id => {
    if (nodes.has(id)) return nodes.get(id);
    const n = {
      id, dataset: {}, hidden: false, inert: false, open: false, disabled: false,
      scrollTop: 0, textContent: '', alt: '', children: [], handlers: {},
      addEventListener(k, fn) { this.handlers[k] = fn; },
      removeEventListener(k, fn) { if (this.handlers[k] === fn) delete this.handlers[k]; },
      removeAttribute(k) { delete this[k]; delete this.dataset[k.replace('data-', '')]; delete this.dataset[k.replace('data-', '').replace(/-([a-z])/g, (_, c) => c.toUpperCase())]; },
      focus() {},
      replaceChildren(...kids) { this.children = kids; },
      append(k) { this.children.push(k); k.parentElement = this; },
      prepend(k) { this.children.unshift(k); k.parentElement = this; },
      showModal() { this.open = true; },
      close() { this.open = false; this.handlers.close?.(); },
      setAttribute(k, v) { this[k] = v; },
      getAttribute(k) { return this[k] ?? null; },
      querySelectorAll() { return []; }
    };
    nodes.set(id, n);
    return n;
  };
  const poster = node('scene-poster');
  poster.complete = true;
  poster.naturalWidth = 1080;
  poster._src = 'assets/cover-tea-fan-poster.jpg';
  Object.defineProperty(poster, 'src', {
    get() { return this._src; },
    set(v) {
      this._src = v;
      this.complete = false;
      this.naturalWidth = 0;
    }
  });
  poster.decode = () => Promise.resolve();
  poster.finishLoad = (w = 1080) => {
    poster.complete = true;
    poster.naturalWidth = w;
    poster.handlers.load?.();
  };
  node('film-stage').dataset = {
    doorVideo: 'assets/cover-tea-fan-loop.mp4',
    entryVideo: 'assets/entry-push-tea.mp4',
    seatLoopVideo: 'assets/seat-watching-loop.mp4',
    ritualVideo: 'assets/tea-ritual-spell.mp4',
    doorPoster: 'assets/cover-tea-fan-poster.jpg',
    seatPoster: 'assets/seat-push-tea-end.jpg'
  };
  const document = {
    hidden: false,
    baseURI: 'https://fixture.invalid/',
    getElementById: id => id === 'ritual-stage' ? null : (id === 'entry-voice' ? null : node(id)),
    documentElement: { classList: { add() {} } },
    addEventListener() {}
  };
  const source = readFileSync(new URL('./reader.mjs', import.meta.url), 'utf8').replace(/^import [\s\S]*?from ['"][^'"]+['"];\n/gm, '');
  runInNewContext(source, {
    document,
    window: { scrollTo() {} },
    Image: FakeImage,
    URL,
    setTimeout,
    clearTimeout,
    iztro: { version: '2.6.5' },
    TEAROOM_ENTRY_PLAYBACK_RATE: 1,
    TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS: 6000,
    TEAROOM_ENTRY_STALL_TIMEOUT_MS: 2500,
    TEAROOM_ENTRY_MAX_DURATION_MS: 38000,
    TEAROOM_ENTRY_HAS_EMBEDDED_SUBTITLES: true,
    TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS: 2500,
    TEAROOM_RITUAL_STALL_TIMEOUT_MS: 2500,
    TEAROOM_RITUAL_MAX_DURATION_MS: 9500,
    TEAROOM_SEAT_LOOP_PRELOAD_AT_S: 18,
    TEAROOM_SKIP_HANDOFF_TIMEOUT_MS: 800,
    TEAROOM_ENTRY_BEATS: PLAN_A_BEATS,
    TEAROOM_ENTRY_ANNOUNCE: 'entry',
    TEAROOM_IDLE_ANNOUNCE: 'idle',
    TEAROOM_SEAT_ANNOUNCE: 'seat',
    TEAROOM_FALLBACK_SEAT_ANNOUNCE: 'fallback',
    TEAROOM_RITUAL_ANNOUNCE: 'ritual',
    TOPIC_CODE: {},
    READING_TOPICS: {},
    guardGrowthOffer: v => v,
    track() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {},
    attachLoopVideo: (_video, cb) => {
      loopCallbacks = cb;
      return {
        preload() { loopPreloaded = true; return true; },
        activate() { loopPreloaded = true; return Promise.resolve(true); },
        resume() { return Promise.resolve(true); },
        pause() {},
        unload() { loopPreloaded = false; },
        isPreloaded: () => loopPreloaded,
        isActive: () => loopPreloaded,
        isVisible: () => false
      };
    },
    attachSceneSequence: (_video, _poster, cb) => {
      callbacks = cb;
      return {
        setScene(c) { scenes.push(c); return true; },
        play() { return Promise.resolve(true); },
        setMuted() { return true; },
        pause() {},
        releaseHold() {},
        skip() { skips++; callbacks.onComplete({ id: 'entry', reason: 'skipped' }); return true; }
      };
    },
    attachZiwei: () => (skipIntro, introMode) => { askCalls.push({ skipIntro, introMode }); },
    attachResult: () => ({ show() {}, clear() {} })
  });

  // 1. Clicking enter triggers background preload of seat-push-tea-end.jpg
  node('enter').handlers.click();
  assert.equal(preloaded.length, 1);
  assert.equal(preloaded[0].src, 'assets/seat-push-tea-end.jpg');

  // 2. Skip seats immediately on seat-push-tea-end.jpg + Video B without blocking on poster download
  node('scene-video-a').hidden = false;
  node('skip-entry').handlers.click();
  assert.equal(skips, 1, 'skip completes immediately without blocking on seat poster download');
  assert.equal(node('consult').open, true);
  assert.equal(scenes.at(-1).poster, 'assets/seat-push-tea-end.jpg');
  assert.deepEqual(askCalls.at(-1), { skipIntro: false, introMode: 'fallback' });

  // 3. Return home then re-enter: when playing & seat-push-tea-end.jpg finishes preload, #scene-poster swaps behind video before ended
  node('consult').close();
  node('enter').handlers.click();
  node('scene-video-a').hidden = false;
  callbacks.onState({ id: 'entry', state: 'playing' });
  preloaded[0].finishLoad(1080);
  await new Promise(r => setTimeout(r, 10));
  assert.equal(preloaded[0].decoded, true);
  assert.equal(poster.src, 'assets/seat-push-tea-end.jpg', 'seat-push-tea-end.jpg swapped behind playing video');
  poster.finishLoad(1080);
  callbacks.onComplete({ id: 'entry', reason: 'ended' });
  assert.equal(node('consult').open, true, 'natural end opens consult synchronously with push-tea end frame in place');
  loopCallbacks.onVisible();
  assert.equal(scenes.at(-1).poster, 'assets/seat-push-tea-end.jpg');
  assert.deepEqual(askCalls.at(-1), { skipIntro: false, introMode: 'watched' });
});

test('brand: distinct gradients, accessible marks and embedded tab icon',()=>{
  const icon=encodeURIComponent(readFileSync(new URL('../assets/favicon.svg',import.meta.url),'utf8').trim());
  for(const [file,slots] of [['public-preview/index.html',['cover','result']],['index.html',['cover','result']],['public-preview/404.html',['error']]]){
    const html=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    if(file.endsWith("404.html")) assert.ok(!html.includes('rel="icon"')); // default-src none blocks all image requests
    else
    assert.ok(html.includes('href="data:image/svg+xml,'+icon+'"'));
    assert.equal(html.match(/<svg class="brand-mark"[^>]*aria-hidden="true" focusable="false"/g)?.length,slots.length);
    for(const slot of slots){
      assert.equal(html.split('id="xj-gold-'+slot+'"').length,2);
      assert.ok(html.includes('url(#xj-gold-'+slot+')'));
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function visit() {
  const nodes = new Map(), events = {};
  const node = id => {
    if (nodes.has(id)) return nodes.get(id);
    const n = {
      id, dataset: {}, hidden: false, inert: false, open: false, disabled: false,
      scrollTop: 0, textContent: '', alt: '', children: [], handlers: {},
      addEventListener(k, fn) { this.handlers[k] = fn; },
      removeAttribute(k) { delete this.dataset[k.replace('data-', '')]; },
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
    entryVideo: 'assets/entry-intro-v26.mp4',
    entryPoster: 'assets/entry-intro-v26-poster.jpg',
    ritualVideo: 'assets/tea-ritual-ink.mp4',
    doorPoster: 'assets/cover-tea-fan-poster.jpg',
    seatPoster: 'assets/seat-end-v26.jpg'
  };
  let callbacks, paint, deliver, opens = 0, plays = 0, pauses = 0, skips = 0;
  const scenes = [], observed = [], mutedCalls = [];
  const document = {
    hidden: false,
    getElementById: id => id === 'ritual-stage' ? (nodes.get('story-content')?.innerHTML?.includes('id="ritual-stage"') ? node(id) : null) : (id === 'entry-voice' ? null : node(id)),
    documentElement: { classList: { add() {} } },
    addEventListener: (name, fn) => { events[name] = fn; }
  };
  const TEAROOM_ENTRY_PLAYBACK_RATE = 1;
  const TEAROOM_ENTRY_ANNOUNCE = '開始播放玄與九爺30秒粵語開場影片，附內嵌繁體中文字幕。';
  const source = readFileSync(new URL('./reader.mjs', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
  runInNewContext(source, {
    document,
    window: { scrollTo() {} },
    iztro: { version: '2.6.5' },
    TEAROOM_ENTRY_PLAYBACK_RATE,
    TEAROOM_ENTRY_ANNOUNCE,
    TEAROOM_IDLE_ANNOUNCE: '雨夜九巷茶室暖燈下，玄手持展開嘅黑金摺扇坐喺木枱左邊微笑邀客，戴綠玉墜嘅灰狐九爺坐喺右邊木凳，枱前放住一杯冒煙熱茶。',
    TEAROOM_SEAT_ANNOUNCE: '坐到九巷茶室木枱前',
    TEAROOM_RITUAL_ANNOUNCE: '玄收起黑金摺扇起卦',
    TOPIC_CODE: { 田宅: 'family' },
    READING_TOPICS: { 田宅: { label: '家庭' } },
    guardGrowthOffer: v => v,
    track: (name, payload = {}) => observed.push([name, JSON.parse(JSON.stringify(payload))]),
    matchMedia: () => ({ addEventListener: (name, fn) => { events['motion-' + name] = fn; } }),
    addEventListener: (name, fn) => { events[name] = fn; },
    attachSceneSequence: (_video, _poster, cb) => {
      callbacks = cb;
      return {
        setScene(c) { scenes.push(c); return true; },
        play() { plays++; return Promise.resolve(true); },
        setMuted(m) { mutedCalls.push(m); return true; },
        pause() { pauses++; },
        skip() { skips++; callbacks.onComplete({ id: 'entry', reason: 'skipped' }); return true; }
      };
    },
    attachZiwei: (_dialog, _content, fn, done) => {
      paint = fn;
      deliver = done;
      return () => { opens++; paint('<h2 id="dialog-title">出面咁大雨</h2>', 'entrance'); };
    },
    attachResult: () => ({ show() {}, clear() {} })
  });
  return {
    node, events, scenes, observed, mutedCalls, document, callbacks: () => callbacks,
    pick: k => {
      node('consult').dataset.phase = 'career-setup';
      node('story-content').handlers.click({ target: { closest: () => ({ dataset: { palace: k } }) } });
    },
    paint: (...v) => paint(...v),
    deliver: (...v) => deliver(...v),
    meet: () => {
      node('enter').handlers.click();
      callbacks.onComplete({ id: 'entry', reason: 'ended' });
    },
    count: () => ({ opens, plays, pauses, skips })
  };
}

test('v0.26.2 tearoom visit: looping fan cover -> unmuted 30s entry video with no DOM double captions -> static seat-end consult -> cinema ritual -> clean return to fan loop', () => {
  const f = visit();
  assert.equal(f.scenes[0].id, 'home');
  assert.equal(f.scenes[0].src, 'assets/cover-tea-fan-loop.mp4', 'cover plays seamless fan loop');
  assert.equal(f.scenes[0].poster, 'assets/cover-tea-fan-poster.jpg');
  assert.equal(f.scenes[0].loop, true);
  assert.equal(f.scenes[0].muted, true);
  assert.equal(f.count().plays, 1, 'cover loop auto-starts play when visible');
  assert.equal(f.node('invitation').inert, false);
  assert.equal(f.node('skip-entry').inert, true);
  assert.equal(f.node('beat-caption').hidden, true);
  assert.equal(f.node('beat-caption-text').textContent, '');
  assert.equal(f.node('sound-toggle').textContent, '聲音：開');
  assert.equal(f.node('sound-toggle').getAttribute('aria-pressed'), 'true');
  assert.equal(f.node('sound-toggle').getAttribute('aria-label'), '影片聲音已開啟，撳一下靜音');

  f.node('enter').handlers.click();
  assert.equal(f.node('threshold').dataset.stage, 'entering');
  assert.equal(f.node('invitation').inert, true);
  assert.equal(f.node('skip-entry').inert, false);
  const entryScene = f.scenes.at(-1);
  assert.equal(entryScene.id, 'entry');
  assert.equal(entryScene.src, 'assets/entry-intro-v26.mp4');
  assert.equal(entryScene.poster, 'assets/entry-intro-v26-poster.jpg');
  assert.equal(entryScene.muted, false, 'entry video plays unmuted when soundEnabled=true');
  assert.equal(entryScene.beats, undefined, 'legacy Temple Street beats are not passed');
  assert.equal(entryScene.playbackRate, 1);
  assert.equal(f.node('beat-caption').hidden, true);
  assert.equal(f.node('beat-caption-text').textContent, '');
  assert.equal(f.node('scene-live').textContent, '開始播放玄與九爺30秒粵語開場影片，附內嵌繁體中文字幕。');

  // Toggle sound off and back on during playback
  f.node('sound-toggle').handlers.click();
  assert.equal(f.node('sound-toggle').textContent, '聲音：關');
  assert.equal(f.node('sound-toggle').getAttribute('aria-pressed'), 'false');
  assert.equal(f.node('sound-toggle').getAttribute('aria-label'), '影片已靜音，撳一下開聲');
  assert.deepEqual(f.mutedCalls, [true]);

  f.node('sound-toggle').handlers.click();
  assert.equal(f.node('sound-toggle').textContent, '聲音：開');
  assert.equal(f.node('sound-toggle').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(f.mutedCalls, [true, false]);

  f.callbacks().onComplete({ id: 'entry', reason: 'ended' });
  const deskScene = f.scenes.at(-1);
  assert.equal(deskScene.id, 'desk');
  assert.equal(deskScene.src, null, 'consult uses static seat-end-v26.jpg without legacy tea-seat-idle.mp4');
  assert.equal(deskScene.poster, 'assets/seat-end-v26.jpg');
  assert.equal(deskScene.muted, true);
  assert.equal(f.node('scene-media').parentElement.id, 'desk-scene');
  assert.equal(f.node('skip-entry').inert, true);
  assert.equal(f.node('consult').open, true);

  const sceneCount = f.scenes.length;
  for (const phase of ['rpg-topic', 'rpg-situation', 'rpg-followup', 'rpg-bridge', 'career-setup']) {
    f.node('consult-body').scrollTop = 320;
    f.paint('<h2 id="dialog-title">下一步</h2>', phase);
    assert.equal(f.node('consult-body').scrollTop, 0);
    assert.equal(f.scenes.length, sceneCount, 'dialogue/intake steps keep seat poster without reload');
  }

  const pausesBefore = f.count().pauses;
  f.paint('<h2 id="dialog-title">為你點星</h2>', 'career-ritual');
  assert.equal(f.count().pauses, pausesBefore + 1);
  const playsBefore = f.count().plays;
  f.events.visibilitychange();
  assert.equal(f.count().plays, playsBefore, 'non-cinema ritual stays paused on visibilitychange');

  f.paint('<section id="ritual-stage"><h2 id="dialog-title">起卦</h2></section>', 'career-ritual');
  const ritualScene = f.scenes.at(-1);
  assert.equal(ritualScene.id, 'ritual');
  assert.equal(ritualScene.src, 'assets/tea-ritual-ink.mp4');
  assert.equal(ritualScene.loop, false);
  assert.equal(ritualScene.muted, true);
  assert.equal(f.node('consult').dataset.ritual, 'cinema');
  const cinemaPlays = f.count().plays;
  f.events.visibilitychange();
  assert.equal(f.count().plays, cinemaPlays + 1, 'cinema ritual resumes playback on visibilitychange');

  f.pick('田宅');
  f.deliver({
    chart: { fiveElementsClass: '土五局' },
    input: { year: 1995, month: 8, day: 15, time: '09:30', gender: 'male' },
    alias: '例', question: '', subject: '家庭', reply: '同盤', offer: true
  });
  assert.deepEqual(f.observed, [['enter_room', {}], ['topic_selected', { topic: 'family' }], ['chart_generated', { topic: 'family' }]]);
  assert.equal(f.node('top').hidden, false);
  assert.equal(f.count().pauses, pausesBefore + 2);

  const playsBeforeFinish = f.count().plays;
  f.node('finish').handlers.click();
  assert.equal(f.node('scene-media').parentElement.id, 'film-stage');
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
});

test('leave-desk from consult restores muted looping cover-tea-fan-loop.mp4', () => {
  const f = visit();
  f.meet();
  assert.equal(f.node('consult').open, true);
  assert.equal(f.scenes.at(-1).id, 'desk');
  const playsBeforeLeave = f.count().plays;
  f.node('leave-desk').handlers.click();
  assert.equal(f.node('consult').open, false);
  assert.equal(f.node('threshold').hidden, false);
  assert.equal(f.node('threshold').dataset.stage, 'threshold');
  assert.equal(f.node('scene-media').parentElement.id, 'film-stage');
  assert.equal(f.scenes.at(-1).id, 'home');
  assert.equal(f.scenes.at(-1).src, 'assets/cover-tea-fan-loop.mp4');
  assert.equal(f.scenes.at(-1).poster, 'assets/cover-tea-fan-poster.jpg');
  assert.equal(f.scenes.at(-1).loop, true);
  assert.equal(f.scenes.at(-1).muted, true);
  assert.equal(f.count().plays, playsBeforeLeave + 1);
});

test('pre-muting on cover starts entry video muted', () => {
  const f = visit();
  f.node('sound-toggle').handlers.click();
  assert.equal(f.node('sound-toggle').textContent, '聲音：關');
  assert.equal(f.node('sound-toggle').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(f.mutedCalls, [], 'no active video while on static cover');
  f.node('enter').handlers.click();
  assert.equal(f.scenes.at(-1).id, 'entry');
  assert.equal(f.scenes.at(-1).muted, true);
});

test('skip-entry, blocked, error and reduced-motion entry all seat immediately on static seat-end-v26.jpg', () => {
  for (const mode of ['skip', 'error', 'blocked', 'reduced']) {
    const f = visit();
    f.node('enter').handlers.click();
    if (mode === 'skip') f.node('skip-entry').handlers.click();
    else f.callbacks().onState({ id: 'entry', state: mode });
    assert.equal(f.node('consult').open, true, mode);
    assert.equal(f.scenes.at(-1).id, 'desk', mode);
    assert.equal(f.scenes.at(-1).src, null, mode);
    assert.equal(f.scenes.at(-1).poster, 'assets/seat-end-v26.jpg', mode);
    assert.equal(f.scenes.at(-1).muted, true, mode);
    assert.equal(f.node('skip-entry').inert, true, mode);
  }
});

test('visibilitychange, motion preference change, pagehide and persisted pageshow manage playback cleanly', () => {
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
  f.paint('<h2 id="dialog-title">生辰</h2>', 'career-setup');
  const deskPlays = f.count().plays;
  f.events.visibilitychange();
  assert.equal(f.count().plays, deskPlays, 'static desk poster does not call play on visibilitychange');

  const setsBeforeHide = f.scenes.length;
  f.events.pagehide();
  assert.equal(f.scenes.length, setsBeforeHide, 'pagehide pauses without calling setScene/poster reload');
  assert.equal(f.node('consult').open, false);
  assert.equal(f.node('scene-media').parentElement.id, 'film-stage');
  f.events.pageshow({ persisted: true });
  assert.equal(f.scenes.length, setsBeforeHide + 1);
  assert.equal(f.scenes.at(-1).id, 'home');
  assert.equal(f.scenes.at(-1).src, 'assets/cover-tea-fan-loop.mp4');
  assert.equal(f.scenes.at(-1).loop, true);
});

test('v0.26 page and styles preserve strict CSP hygiene, commercial copy, no double captions/audio, responsive CTA and warm breath motion', () => {
  const html = readFileSync(new URL('./page.html', import.meta.url), 'utf8');
  const visitCss = readFileSync(new URL('./visit.css', import.meta.url), 'utf8');
  const growthCss = readFileSync(new URL('./growth.css', import.meta.url), 'utf8');
  const readerSrc = readFileSync(new URL('./reader.mjs', import.meta.url), 'utf8');
  const motionSrc = readFileSync(new URL('../motion/motion.mjs', import.meta.url), 'utf8');

  assert.doesNotMatch(html, /\sstyle=|\son[a-z]+=/i);
  assert.doesNotMatch(html, /@@(?:ARRIVAL|ENTRY|LOBBY|DOOR|TEA_WINDOW|TEA_ENTRY_AUDIO|TEA_SEAT_VIDEO)@@|tea-door-idle|cover-tea-invite|先見佛龕|推門入座|直接入座|entry-voice|雕花木門|合起嘅黑金摺扇/);
  assert.doesNotMatch(readerSrc, /entry-voice|entryAudio|TEAROOM_ENTRY_BEATS|seatVideo|tea-door-idle|推門入座|直接入座/);
  assert.doesNotMatch(motionSrc, /周圍燈火咁光|廟街夜雨|雕花木門/);
  assert.match(html, /id="scene-poster"[^>]*width="720" height="1280"/);
  assert.match(html, /id="scene-video"[^>]*autoplay loop muted playsinline disablepictureinpicture disableremoteplayback/);
  assert.match(html, /id="beat-caption"[^>]*hidden/);
  for (const copy of [
    '玄與九爺｜九巷茶室紫微斗數・睇清命盤方向',
    '九巷茶室 · 紫微斗數',
    '窗外落緊雨，熱茶啱啱斟好。',
    '睇清命盤，搵返方向。',
    '飲杯茶，開始睇盤',
    '免費起盤試讀 · 唔使登入或付款',
    '聲音：開',
    '直接睇盤'
  ]) {
    assert.ok(html.includes(copy), 'missing v0.26 copy: ' + copy);
  }
  for (const marker of ['@@TEA_DOOR_VIDEO@@', '@@TEA_ENTRY_VIDEO@@', '@@TEA_ENTRY_POSTER@@', '@@TEA_RITUAL_VIDEO@@', '@@TEA_DOOR@@', '@@TEA_SEAT@@', '@@DESK@@', '@@SHARE_PORTRAIT@@', '@@BOOK_ART@@']) {
    assert.ok(html.includes(marker), 'missing ' + marker);
  }
  assert.match(visitCss, /\.beat-caption\{display:none!important\}/);
  assert.match(visitCss, /@keyframes teaWarmBreath\{/);
  assert.match(visitCss, /\.btn-luopan-text\{font:700 clamp\(15px,4\.3vw,17px\)\/1\.25 var\(--min\);letter-spacing:\.08em;/);
  assert.match(visitCss, /\.art-hold\{[^}]*transition:opacity \.3s ease-out\}/);
  assert.match(visitCss, /\.art-hold\.is-fading\{opacity:0\}/);
  assert.match(visitCss, /#consult\[data-phase="career-ritual"\]:not\(\[data-ritual="cinema"\]\) \.desk-art\{display:none\}/);
  const setupBodyRule = visitCss.match(/#consult\[data-phase="career-setup"\] \.consult-body\{[^}]*\}/)?.[0] || '';
  assert.match(setupBodyRule, /max-height:58dvh/);
  assert.match(setupBodyRule, /linear-gradient\(to bottom,rgba\(13,18,17,0\) 0%/);
  assert.doesNotMatch(setupBodyRule, /backdrop-filter/i);
  assert.match(visitCss, /\.profile-row\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(visitCss, /#consult #dialog-title:focus[^{]*\{outline:none\}/);
  assert.match(growthCss, /#purchase-title:focus\s*\{outline:none\}/);
  assert.match(visitCss, /#consult :focus-visible\{outline:/);
  // v0.26.1 short-screen cover & topic checks: no 44px CTA shrink or font shrink, threshold-only cover scale, expanded rpg consult height
  assert.match(visitCss, /#threshold\[data-stage="threshold"\] \.art-frame\{[^}]*width:min\(100%,calc\(\(100dvh - 186px\) \* 0\.702\)\)/);
  const shortScreenBlock = visitCss.match(/@media\(max-height:600px\)\{[\s\S]*?\n\}/)?.[0] || '';
  assert.match(shortScreenBlock, /\.btn-luopan\{min-height:48px;/);
  assert.doesNotMatch(shortScreenBlock, /min-height:44px|font-size:12px|font-size:21px|font-size:11\.5px/);
  assert.match(shortScreenBlock, /max-height:68dvh/);
});

test('v0.26.1 entry preloads & decodes seat-end-v26.jpg behind playing video and waits for decoded poster before hiding video on slow skip/end', async () => {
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
    finishLoad(w = 720) {
      this.complete = true;
      this.naturalWidth = w;
      this.listeners.load?.();
    }
  }
  const nodes = new Map(), scenes = [];
  let callbacks, skips = 0, pauses = 0;
  const node = id => {
    if (nodes.has(id)) return nodes.get(id);
    const n = {
      id, dataset: {}, hidden: false, inert: false, open: false, disabled: false,
      scrollTop: 0, textContent: '', alt: '', children: [], handlers: {},
      addEventListener(k, fn) { this.handlers[k] = fn; },
      removeEventListener(k, fn) { if (this.handlers[k] === fn) delete this.handlers[k]; },
      removeAttribute(k) { delete this.dataset[k.replace('data-', '')]; },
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
  poster.naturalWidth = 720;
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
  poster.finishLoad = (w = 720) => {
    poster.complete = true;
    poster.naturalWidth = w;
    poster.handlers.load?.();
  };
  node('film-stage').dataset = {
    doorVideo: 'assets/cover-tea-fan-loop.mp4',
    entryVideo: 'assets/entry-intro-v26.mp4',
    entryPoster: 'assets/entry-intro-v26-poster.jpg',
    ritualVideo: 'assets/tea-ritual-ink.mp4',
    doorPoster: 'assets/cover-tea-fan-poster.jpg',
    seatPoster: 'assets/seat-end-v26.jpg'
  };
  const document = {
    hidden: false,
    baseURI: 'https://fixture.invalid/',
    getElementById: id => id === 'ritual-stage' ? null : (id === 'entry-voice' ? null : node(id)),
    documentElement: { classList: { add() {} } },
    addEventListener() {}
  };
  const source = readFileSync(new URL('./reader.mjs', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
  runInNewContext(source, {
    document,
    window: { scrollTo() {} },
    Image: FakeImage,
    URL,
    setTimeout,
    clearTimeout,
    iztro: { version: '2.6.5' },
    TEAROOM_ENTRY_PLAYBACK_RATE: 1,
    TEAROOM_ENTRY_ANNOUNCE: 'entry',
    TEAROOM_IDLE_ANNOUNCE: 'idle',
    TEAROOM_SEAT_ANNOUNCE: 'seat',
    TEAROOM_RITUAL_ANNOUNCE: 'ritual',
    TOPIC_CODE: {},
    READING_TOPICS: {},
    guardGrowthOffer: v => v,
    track() {},
    matchMedia: () => ({ addEventListener() {} }),
    addEventListener() {},
    attachSceneSequence: (_video, _poster, cb) => {
      callbacks = cb;
      return {
        setScene(c) { scenes.push(c); return true; },
        play() { return Promise.resolve(true); },
        setMuted() { return true; },
        pause() { pauses++; },
        skip() { skips++; callbacks.onComplete({ id: 'entry', reason: 'skipped' }); return true; }
      };
    },
    attachZiwei: () => () => {},
    attachResult: () => ({ show() {}, clear() {} })
  });

  // 1. Clicking enter triggers background preload of seat-end-v26.jpg
  node('enter').handlers.click();
  assert.equal(preloaded.length, 1);
  assert.equal(preloaded[0].src, 'assets/seat-end-v26.jpg');

  // 2. Slow skip while seat-end-v26.jpg is still loading pauses video first and waits until decoded before hiding video / opening #consult
  node('scene-video').hidden = false;
  node('skip-entry').handlers.click();
  assert.equal(pauses >= 1, true, 'pauses video immediately while waiting for poster');
  assert.equal(skips, 0, 'does not hide/unload video before seat poster is ready');
  assert.equal(node('consult').open, false);

  preloaded[0].finishLoad(720);
  await new Promise(r => setTimeout(r, 10));
  assert.equal(preloaded[0].decoded, true, 'preload called decode()');
  assert.equal(poster.src, 'assets/seat-end-v26.jpg');
  assert.equal(skips, 0, 'still waits for #scene-poster DOM element to finish loading');
  poster.finishLoad(720);
  await new Promise(r => setTimeout(r, 10));
  assert.equal(skips, 1, 'completes skip once #scene-poster is decoded');
  assert.equal(node('consult').open, true);
  assert.equal(scenes.at(-1).id, 'desk');

  // 3. Return home then re-enter: when playing & preloaded image is already cached, #scene-poster swaps behind video before ended
  node('consult').close();
  node('enter').handlers.click();
  node('scene-video').hidden = false;
  callbacks.onState({ id: 'entry', state: 'playing' });
  await new Promise(r => setTimeout(r, 10));
  assert.equal(poster.src, 'assets/seat-end-v26.jpg', 'poster swapped behind playing video');
  poster.finishLoad(720);
  // Natural end now seats synchronously with decoded poster already in place
  callbacks.onComplete({ id: 'entry', reason: 'ended' });
  assert.equal(node('consult').open, true, 'natural end opens consult synchronously when poster is pre-decoded');
});

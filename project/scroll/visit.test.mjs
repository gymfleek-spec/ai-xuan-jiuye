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
    doorVideo: 'assets/tea-door-idle.mp4',
    entryVideo: 'assets/temple-street-entry.mp4',
    entryPoster: 'assets/temple-street-entry.jpg',
    entryAudio: 'assets/temple-street-entry-voice.m4a',
    seatVideo: 'assets/tea-seat-idle.mp4',
    ritualVideo: 'assets/tea-ritual-ink.mp4',
    doorPoster: 'assets/tea-door.jpg',
    seatPoster: 'assets/tea-seat.jpg'
  };
  let callbacks, paint, deliver, opens = 0, plays = 0, pauses = 0, skips = 0;
  const scenes = [], observed = [];
  const document = {
    hidden: false,
    getElementById: id => id === 'ritual-stage' ? (nodes.get('story-content')?.innerHTML?.includes('id="ritual-stage"') ? node(id) : null) : node(id),
    documentElement: { classList: { add() {} } },
    addEventListener: (name, fn) => { events[name] = fn; }
  };
  const TEAROOM_ENTRY_PLAYBACK_RATE = 1;
  const TEAROOM_ENTRY_BEATS = [
    { id: 'beat1', from: 0, caption: '「呢排條路越行越矇……其實我都唔知自己想點。」', announce: '雨夜行近九巷雕花木門' },
    { id: 'beat2', from: 2.7, caption: '「唔係想人幫我決定，只係想知，前面仲有冇彎轉。」', announce: '伸手推開銅環木門' },
    { id: 'beat3', from: 5.8, caption: '「算命信唔信好？算啦，反正心入面已經亂到咁。」', announce: '穿過暖金茶煙望見玄同九爺' },
    { id: 'beat4', from: 8.8, caption: '「坐低聽吓先……或者，真係睇得清少少。」', announce: '行近圓木茶几準備入座' },
    { id: 'beat5', from: 11.6, caption: '', announce: '坐到圓木茶几前' }
  ];
  const source = readFileSync(new URL('./reader.mjs', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
  runInNewContext(source, {
    document,
    window: { scrollTo() {} },
    iztro: { version: '2.6.5' },
    TEAROOM_ENTRY_BEATS,
    TEAROOM_ENTRY_PLAYBACK_RATE,
    TEAROOM_IDLE_ANNOUNCE: '雕花木門半開',
    TEAROOM_SEAT_ANNOUNCE: '坐到圓木茶几前',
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
    node, events, scenes, document, observed, callbacks: () => callbacks, TEAROOM_ENTRY_BEATS,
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

test('three-video tearoom visit runs door idle -> walk-in with 3 subtitles -> frame-held seat loop -> pauses on ritual & reading', () => {
  const f = visit();
  assert.equal(f.scenes[0].id, 'home');
  assert.equal(f.scenes[0].src, 'assets/tea-door-idle.mp4');
  assert.equal(f.scenes[0].loop, true);
  assert.equal(f.node('invitation').inert, false);
  assert.equal(f.node('skip-entry').inert, true);

  f.node('enter').handlers.click();
  assert.equal(f.node('threshold').dataset.stage, 'entering');
  assert.equal(f.node('invitation').inert, true);
  assert.equal(f.node('skip-entry').inert, false);
  assert.equal(f.scenes.at(-1).id, 'entry');
  assert.equal(f.scenes.at(-1).src, 'assets/temple-street-entry.mp4');
  assert.equal(f.scenes.at(-1).poster, 'assets/temple-street-entry.jpg');
  assert.equal(f.node('entry-voice').src, 'assets/temple-street-entry-voice.m4a');
  assert.equal(f.scenes.at(-1).preserveFrame, true);
  assert.equal(f.scenes.at(-1).playbackRate, 1);
  assert.equal(f.node('beat-caption-text').textContent, f.TEAROOM_ENTRY_BEATS[0].caption);

  f.callbacks().onBeat({ id: 'entry', beat: f.TEAROOM_ENTRY_BEATS[1] });
  assert.equal(f.node('beat-caption-text').textContent, f.TEAROOM_ENTRY_BEATS[1].caption);
  f.callbacks().onBeat({ id: 'entry', beat: f.TEAROOM_ENTRY_BEATS[2] });
  assert.equal(f.node('beat-caption-text').textContent, f.TEAROOM_ENTRY_BEATS[2].caption);
  f.callbacks().onBeat({ id: 'entry', beat: f.TEAROOM_ENTRY_BEATS[3] });
  assert.equal(f.node('beat-caption-text').textContent, f.TEAROOM_ENTRY_BEATS[3].caption);
  f.callbacks().onBeat({ id: 'entry', beat: f.TEAROOM_ENTRY_BEATS[4] });
  assert.equal(f.node('beat-caption-text').textContent, '');

  f.callbacks().onComplete({ id: 'entry', reason: 'ended' });
  const deskScene = f.scenes.at(-1);
  assert.equal(deskScene.id, 'desk');
  assert.equal(deskScene.src, 'assets/tea-seat-idle.mp4');
  assert.equal(deskScene.poster, 'assets/tea-seat.jpg');
  assert.equal(deskScene.loop, true);
  assert.equal(deskScene.preserveFrame, true);
  assert.equal(f.node('scene-media').parentElement.id, 'desk-scene');
  assert.equal(f.node('skip-entry').inert, true);
  assert.equal(f.node('consult').open, true);

  const sceneCount = f.scenes.length;
  for (const phase of ['rpg-topic', 'rpg-situation', 'rpg-followup', 'rpg-bridge', 'career-setup']) {
    f.node('consult-body').scrollTop = 320;
    f.paint('<h2 id="dialog-title">下一步</h2>', phase);
    assert.equal(f.node('consult-body').scrollTop, 0);
    assert.equal(f.scenes.length, sceneCount, 'dialogue/intake steps keep seat loop running without reload');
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
  assert.equal(ritualScene.preserveFrame, true);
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

  f.node('finish').handlers.click();
  assert.equal(f.node('scene-media').parentElement.id, 'film-stage');
  assert.equal(f.scenes.at(-1).id, 'home');
  assert.equal(f.scenes.at(-1).src, 'assets/tea-door-idle.mp4');
  assert.equal(f.node('top').hidden, true);
  assert.equal(f.node('chart-label').textContent, '');
  assert.equal(f.node('invitation').inert, false);
  assert.equal(f.node('skip-entry').inert, true);
});

test('skip-entry, blocked, error and reduced-motion entry all seat immediately without frame-hold', () => {
  for (const mode of ['skip', 'error', 'blocked', 'reduced']) {
    const f = visit();
    f.node('enter').handlers.click();
    if (mode === 'skip') f.node('skip-entry').handlers.click();
    else f.callbacks().onState({ id: 'entry', state: mode });
    assert.equal(f.node('consult').open, true, mode);
    assert.equal(f.scenes.at(-1).id, 'desk', mode);
    assert.equal(f.scenes.at(-1).preserveFrame, false, mode);
    assert.equal(f.node('skip-entry').inert, true, mode);
  }
});

test('seam: natural entry captures final frame before moving scene-media to desk-scene', () => {
  const src = readFileSync(new URL('./reader.mjs', import.meta.url), 'utf8');
  assert.ok(src.indexOf('preserveFrame: normal') < src.indexOf('deskScene.append(media)'));
  assert.doesNotMatch(src, /先見佛龕|desk-question|坐低先，慢慢講/);
});

test('visibilitychange, motion preference change, pagehide and persisted pageshow manage playback cleanly', () => {
  const f = visit();
  f.meet();
  f.paint('<h2 id="dialog-title">生辰</h2>', 'career-setup');
  const plays = f.count().plays;
  f.document.hidden = true;
  f.events.visibilitychange();
  assert.equal(f.count().plays, plays);
  f.document.hidden = false;
  f.events.visibilitychange();
  assert.equal(f.count().plays, plays + 1);
  f.events['motion-change']();
  assert.equal(f.count().plays, plays + 2);

  f.events.pagehide();
  assert.equal(f.node('consult').open, false);
  assert.equal(f.node('scene-media').parentElement.id, 'film-stage');
  const sets = f.scenes.length;
  f.events.pageshow({ persisted: true });
  assert.equal(f.scenes.length, sets + 1);
  assert.equal(f.scenes.at(-1).id, 'home');
});

test('page and styles preserve strict CSP hygiene, focus rules, soft fade-out and v0.21.1 smooth gradient intake layout', () => {
  const html = readFileSync(new URL('./page.html', import.meta.url), 'utf8');
  const visitCss = readFileSync(new URL('./visit.css', import.meta.url), 'utf8');
  const growthCss = readFileSync(new URL('./growth.css', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /\sstyle=|\son[a-z]+=/i);
  assert.doesNotMatch(html, /@@(?:ARRIVAL|ENTRY|LOBBY|DOOR|TEA_WINDOW)@@|先見佛龕/);
  assert.match(html, /id="scene-poster"[^>]*width="720" height="1280"/);
  for (const marker of ['@@TEA_DOOR_VIDEO@@', '@@TEA_ENTRY_VIDEO@@', '@@TEA_ENTRY_POSTER@@', '@@TEA_ENTRY_AUDIO@@', '@@TEA_SEAT_VIDEO@@', '@@TEA_RITUAL_VIDEO@@', '@@TEA_DOOR@@', '@@TEA_SEAT@@', '@@DESK@@', '@@SHARE_PORTRAIT@@', '@@BOOK_ART@@']) {
    assert.ok(html.includes(marker), 'missing ' + marker);
  }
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
});

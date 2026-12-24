import { attachSceneSequence, TEAROOM_ENTRY_ANNOUNCE, TEAROOM_ENTRY_PLAYBACK_RATE, TEAROOM_IDLE_ANNOUNCE, TEAROOM_SEAT_ANNOUNCE, TEAROOM_RITUAL_ANNOUNCE } from '../motion/motion.mjs';
import { attachZiwei } from '../ziwei.js';
import { attachResult, guardGrowthOffer } from './result.mjs';
import { READING_TOPICS } from './chart.mjs';
import { TOPIC_CODE, track } from './analytics.mjs';

const byId = id => document.getElementById(id);
const threshold = byId('threshold'), report = byId('top'), dialog = byId('consult'), content = byId('story-content');
const stage = byId('film-stage'), media = byId('scene-media'), video = byId('scene-video'), poster = byId('scene-poster');
const enter = byId('enter'), skipEntry = byId('skip-entry'), soundToggle = byId('sound-toggle'), invitation = byId('invitation');
const beatCaptionBox = byId('beat-caption'), beatCaption = byId('beat-caption-text'), sceneLive = byId('scene-live');
const deskScene = byId('desk-scene'), panel = byId('consult-body');
const results = attachResult(report);
const posterPreloads = new Map();
const POSTER_READY_TIMEOUT_MS = 1500;
let phase = 'home', soundEnabled = true, entryToken = 0, seatingPending = false, seatWaitDone = false;

function sameAssetUrl(actual, expected) {
  if (!actual || !expected) return false;
  if (actual === expected) return true;
  try {
    const base = document.baseURI || 'https://local.invalid/';
    return new URL(actual, base).href === new URL(expected, base).href;
  } catch {
    return false;
  }
}

function isPosterDecoded(el, expectedSrc) {
  if (!el || typeof el.complete !== 'boolean') return true;
  return sameAssetUrl(el.currentSrc || el.src, expectedSrc) && el.complete && el.naturalWidth > 0;
}

function decodeImage(el) {
  if (!el || typeof el.decode !== 'function') return Promise.resolve();
  return el.decode().catch(() => {});
}

function preloadPoster(src) {
  if (!src || typeof Image !== 'function') return Promise.resolve(false);
  if (posterPreloads.has(src)) return posterPreloads.get(src).ready;
  const img = new Image();
  img.decoding = 'async';
  const ready = new Promise(resolve => {
    let settled = false;
    const done = ok => { if (!settled) { settled = true; resolve(ok); } };
    const onLoad = () => {
      decodeImage(img).then(() => done(img.complete && img.naturalWidth > 0));
    };
    img.addEventListener('load', onLoad, { once: true });
    img.addEventListener('error', () => done(false), { once: true });
    img.src = src;
    if (img.complete && img.naturalWidth > 0) onLoad();
  });
  posterPreloads.set(src, { img, ready });
  return ready;
}

function stageSeatPosterBehindVideo(token) {
  const seatSrc = stage.dataset.seatPoster;
  if (!seatSrc || typeof poster.complete !== 'boolean') return;
  void preloadPoster(seatSrc).then(ok => {
    if (!ok || token !== entryToken || phase !== 'entering' || video.hidden) return;
    if (!sameAssetUrl(poster.currentSrc || poster.src, seatSrc)) poster.src = seatSrc;
    void decodeImage(poster);
  });
}

function waitForPosterElement(src) {
  if (!src || isPosterDecoded(poster, src)) return Promise.resolve(true);
  return new Promise(resolve => {
    let settled = false;
    const done = ok => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      poster.removeEventListener?.('load', onLoad);
      poster.removeEventListener?.('error', onError);
      resolve(ok);
    };
    const onLoad = () => { decodeImage(poster).then(() => done(poster.complete && poster.naturalWidth > 0)); };
    const onError = () => done(false);
    const timer = setTimeout(() => done(isPosterDecoded(poster, src)), POSTER_READY_TIMEOUT_MS);
    poster.addEventListener?.('load', onLoad, { once: true });
    poster.addEventListener?.('error', onError, { once: true });
    if (!sameAssetUrl(poster.currentSrc || poster.src, src)) poster.src = src;
    if (isPosterDecoded(poster, src)) onLoad();
  });
}

function syncSoundToggle() {
  if (!soundToggle) return;
  soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  soundToggle.setAttribute('aria-label', soundEnabled ? '影片聲音已開啟，撳一下靜音' : '影片已靜音，撳一下開聲');
  soundToggle.textContent = soundEnabled ? '聲音：開' : '聲音：關';
}

function syncThresholdStage(stageName, announce = '') {
  threshold.dataset.stage = stageName;
  media.dataset.stage = stageName;
  const isThreshold = stageName === 'threshold';
  const isEntering = stageName === 'entering';
  if (invitation) invitation.inert = !isThreshold;
  if (skipEntry) skipEntry.inert = !isEntering;
  if (beatCaptionBox) beatCaptionBox.hidden = true;
  if (beatCaption) beatCaption.textContent = '';
  if (sceneLive && announce) sceneLive.textContent = announce;
}

function paintStep(html, step) {
  dialog.dataset.phase = step;
  content.innerHTML = '<div class="step-copy">' + html + '</div>';
  const isCinemaRitual = step === 'career-ritual' && Boolean(byId('ritual-stage'));
  if (isCinemaRitual) dialog.dataset.ritual = 'cinema';
  else dialog.removeAttribute('data-ritual');
  const title = byId('dialog-title');
  title.tabIndex = -1;
  dialog.scrollTop = panel.scrollTop = 0;
  title.focus({ preventScroll: true });
  if (isCinemaRitual && stage.dataset.ritualVideo) {
    poster.alt = TEAROOM_RITUAL_ANNOUNCE;
    if (sceneLive) sceneLive.textContent = TEAROOM_RITUAL_ANNOUNCE;
    if (player.setScene({
      id: 'ritual',
      src: stage.dataset.ritualVideo,
      poster: stage.dataset.seatPoster,
      loop: false,
      preserveFrame: false,
      muted: true
    }) && !document.hidden) {
      void player.play();
    }
  } else if (step === 'career-ritual') player.pause();
}

function showBook(reading) {
  const { chart, input, alias, question, subject, reply, offer } = guardGrowthOffer(reading);
  results.show({ chart, alias, subject, offer, reply });
  byId('edition-label').textContent = '本次命盤　／　' + alias;
  byId('chart-label').textContent = [input.year, input.month, input.day].join('-') + ' · ' + input.time + ' · ' + (input.gender === 'male' ? '男' : '女') + ' ｜ ' + chart.fiveElementsClass;
  byId('visit-label').textContent = '枱邊嗰句　／　' + subject;
  byId('visit-question').textContent = question ? '「' + question + '」' : '';
  byId('visit-question').hidden = !question;
  byId('visit-answer').textContent = '九爺：' + reply;
  phase = 'reading';
  player.pause();
  dialog.close();
  content.replaceChildren();
  report.hidden = false;
  window.scrollTo(0, 0);
  byId('cover-title').focus({ preventScroll: true });
  const topic = Object.keys(READING_TOPICS).find(key => READING_TOPICS[key].label === subject);
  track('chart_generated', { topic: TOPIC_CODE[topic] });
}

const ask = attachZiwei(dialog, content, paintStep, showBook);
content.addEventListener('click', event => {
  const trigger = event.target?.closest?.('button[data-ziwei="rpg-topic"],button[data-ziwei="focus"]');
  const topic = trigger?.dataset?.palace;
  if (phase === 'consult' && ['rpg-topic', 'career-setup'].includes(dialog.dataset.phase) && Object.hasOwn(TOPIC_CODE, topic)) {
    track('topic_selected', { topic: TOPIC_CODE[topic] });
  }
});

function meet() {
  if (phase !== 'entering') return;
  seatingPending = false;
  seatWaitDone = false;
  phase = 'consult';
  delete threshold.dataset.phase;
  syncThresholdStage('seated', TEAROOM_SEAT_ANNOUNCE);
  poster.alt = TEAROOM_SEAT_ANNOUNCE;
  player.setScene({
    id: 'desk',
    src: null,
    poster: stage.dataset.seatPoster,
    loop: false,
    preserveFrame: false,
    muted: true
  });
  deskScene.append(media);
  threshold.hidden = true;
  dialog.showModal();
  ask(false);
}

function seatWhenReady(afterReady = meet) {
  if (phase !== 'entering') return;
  const seatSrc = stage.dataset.seatPoster;
  if (seatWaitDone || !seatSrc || isPosterDecoded(poster, seatSrc)) {
    afterReady();
    return;
  }
  if (seatingPending) return;
  seatingPending = true;
  const token = entryToken;
  void preloadPoster(seatSrc)
    .then(() => waitForPosterElement(seatSrc))
    .then(() => {
      seatingPending = false;
      if (token !== entryToken || phase !== 'entering') return;
      seatWaitDone = true;
      afterReady();
    });
}

const player = attachSceneSequence(video, poster, {
  frameHold: byId('scene-hold'),
  onState({ id, state }) {
    if (id === 'entry' && state === 'playing') stageSeatPosterBehindVideo(entryToken);
    if (id === 'entry' && ['error', 'blocked', 'reduced'].includes(state)) seatWhenReady();
  },
  onComplete({ id, reason }) {
    if (id === 'entry' && (reason === 'ended' || reason === 'skipped')) seatWhenReady();
  }
});

function home(animate = true) {
  const wasReading = phase === 'reading';
  ++entryToken;
  seatingPending = false;
  seatWaitDone = false;
  syncSoundToggle();
  phase = 'home';
  if (dialog.open) dialog.close();
  content.replaceChildren();
  dialog.removeAttribute('data-phase');
  dialog.removeAttribute('data-ritual');
  delete threshold.dataset.phase;
  report.hidden = true;
  if (wasReading) {
    results.clear();
    for (const n of ['edition-label', 'chart-label', 'visit-label', 'visit-question', 'visit-answer'].map(byId)) n.textContent = '';
  }
  stage.prepend(media);
  panel.scrollTop = 0;
  threshold.hidden = false;
  if (invitation) invitation.hidden = false;
  if (byId('entry-foot')) byId('entry-foot').hidden = false;
  enter.disabled = false;
  poster.alt = TEAROOM_IDLE_ANNOUNCE;
  syncThresholdStage('threshold', TEAROOM_IDLE_ANNOUNCE);
  if (!animate) {
    player.pause();
    return;
  }
  const hasDoorVideo = Boolean(stage.dataset.doorVideo);
  if (player.setScene({
    id: 'home',
    src: hasDoorVideo ? stage.dataset.doorVideo : null,
    poster: stage.dataset.doorPoster,
    loop: hasDoorVideo,
    preserveFrame: false,
    muted: true
  }) && hasDoorVideo && !document.hidden) {
    void player.play();
  }
}

enter.addEventListener('click', () => {
  if (phase !== 'home') return;
  track('enter_room');
  ++entryToken;
  seatingPending = false;
  seatWaitDone = false;
  phase = 'entering';
  enter.disabled = true;
  threshold.dataset.phase = 'entering';
  poster.alt = TEAROOM_ENTRY_ANNOUNCE;
  syncThresholdStage('entering', TEAROOM_ENTRY_ANNOUNCE);
  window.scrollTo(0, 0);
  void preloadPoster(stage.dataset.seatPoster);
  if (player.setScene({
    id: 'entry',
    src: stage.dataset.entryVideo,
    poster: stage.dataset.entryPoster || stage.dataset.doorPoster,
    loop: false,
    preserveFrame: false,
    playbackRate: TEAROOM_ENTRY_PLAYBACK_RATE,
    muted: !soundEnabled
  })) {
    void player.play();
  }
});

soundToggle?.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  syncSoundToggle();
  if (phase === 'entering') player.setMuted(!soundEnabled);
});

skipEntry?.addEventListener('click', () => {
  if (phase !== 'entering') return;
  const seatSrc = stage.dataset.seatPoster;
  if (!seatSrc || isPosterDecoded(poster, seatSrc)) {
    player.skip();
    return;
  }
  player.pause();
  seatWhenReady(() => player.skip());
});

byId('leave-desk').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  if (!dialog.open && phase === 'consult') {
    home();
    window.scrollTo(0, 0);
    enter.focus({ preventScroll: true });
  }
});
byId('finish').addEventListener('click', () => {
  home();
  window.scrollTo(0, 0);
  enter.focus({ preventScroll: true });
});

function resumeScene() {
  if (document.hidden) return;
  if ((phase === 'home' && stage.dataset.doorVideo) || phase === 'entering' || (phase === 'consult' && dialog.dataset.phase === 'career-ritual' && dialog.dataset.ritual === 'cinema')) {
    void player.play();
  }
}
document.addEventListener('visibilitychange', resumeScene);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', resumeScene);
addEventListener('pagehide', () => home(false));
addEventListener('pageshow', e => { if (e.persisted) home(); });
if (globalThis.iztro?.version === '2.6.5') {
  document.documentElement.classList.add('can-cast');
  home();
  byId('viewer-help').hidden = true;
}

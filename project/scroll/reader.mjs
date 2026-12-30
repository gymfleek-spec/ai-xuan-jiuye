import { attachLoopVideo, attachSceneSequence, TEAROOM_ENTRY_ANNOUNCE, TEAROOM_ENTRY_BEATS, TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS, TEAROOM_ENTRY_HAS_EMBEDDED_SUBTITLES, TEAROOM_ENTRY_MAX_DURATION_MS, TEAROOM_ENTRY_PLAYBACK_RATE, TEAROOM_ENTRY_STALL_TIMEOUT_MS, TEAROOM_FALLBACK_SEAT_ANNOUNCE, TEAROOM_IDLE_ANNOUNCE, TEAROOM_RITUAL_ANNOUNCE, TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS, TEAROOM_RITUAL_MAX_DURATION_MS, TEAROOM_RITUAL_STALL_TIMEOUT_MS, TEAROOM_SEAT_ANNOUNCE, TEAROOM_SEAT_LOOP_PRELOAD_AT_S, TEAROOM_SKIP_HANDOFF_TIMEOUT_MS } from '../motion/motion.mjs';
import { attachZiwei } from '../ziwei.js';
import { attachResult, guardGrowthOffer } from './result.mjs';
import { READING_TOPICS } from './chart.mjs';
import { TOPIC_CODE, track } from './analytics.mjs';

const byId = id => document.getElementById(id);
const threshold = byId('threshold'), report = byId('top'), dialog = byId('consult'), content = byId('story-content');
const stage = byId('film-stage'), media = byId('scene-media'), video = byId('scene-video-a'), loopVideo = byId('scene-video-b'), poster = byId('scene-poster');
const enter = byId('enter'), skipEntry = byId('skip-entry'), soundToggle = byId('sound-toggle'), invitation = byId('invitation');
const beatCaptionBox = byId('beat-caption'), beatCaption = byId('beat-caption-text'), sceneLive = byId('scene-live');
const panel = byId('consult-body');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const results = attachResult(report);
const posterPreloads = new Map();
const POSTER_READY_TIMEOUT_MS = 1500;
let phase = 'home', soundEnabled = true, entryAudioMutedByBrowser = false, ritualAudioMutedByBrowser = false, entryToken = 0, seatingPending = false, seatWaitDone = false;
let seatLoopPreloaded = false, handoffMode = '', handoffTimer;

function clearHandoffTimer() {
  clearTimeout(handoffTimer);
  handoffTimer = undefined;
}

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

function preloadBookArt() {
  if (!report || typeof report.querySelectorAll !== 'function') return;
  const imgs = report.querySelectorAll('.hero-panel img, #book .book-panel img');
  for (const img of imgs) {
    const src = img?.getAttribute?.('src') || img?.src;
    if (!src) continue;
    void preloadPoster(src);
    if (img.complete && img.naturalWidth > 0) void decodeImage(img);
  }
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
  if (phase === 'entering') {
    const audible = soundEnabled && !entryAudioMutedByBrowser;
    soundToggle.setAttribute('aria-pressed', String(audible));
    soundToggle.setAttribute('aria-label', entryAudioMutedByBrowser
      ? '瀏覽器暫時靜音播放，撳一下嘗試開聲'
      : (audible ? '入場過渡聲音已開啟，撳一下靜音' : '入場過渡已靜音，撳一下開聲'));
    soundToggle.textContent = audible ? '聲音：開' : '聲音：關';
    return;
  }
  soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  soundToggle.setAttribute('aria-label', soundEnabled
    ? '封面為靜音畫面；入座過渡預設開聲，撳一下改為靜音'
    : '封面為靜音畫面；入座過渡已設為靜音，撳一下改為開聲');
  soundToggle.textContent = soundEnabled ? '入座聲：開' : '入座聲：關';
}

function syncRitualSoundToggle() {
  const ritualSound = byId('ritual-sound');
  if (!ritualSound) return;
  const audible = soundEnabled && !ritualAudioMutedByBrowser;
  ritualSound.setAttribute('aria-pressed', String(audible));
  ritualSound.setAttribute('aria-label', ritualAudioMutedByBrowser
    ? '瀏覽器暫時靜音播放起卦片，撳一下嘗試開聲'
    : (audible ? '起卦聲音已開啟，撳一下靜音' : '起卦已靜音，撳一下開聲'));
  ritualSound.textContent = audible ? '聲音：開' : '聲音：關';
}

function setCaption(text = '', announce = '') {
  const suppressOverlay = Boolean(TEAROOM_ENTRY_HAS_EMBEDDED_SUBTITLES) || threshold.dataset.embeddedSubtitles === 'true';
  const overlayText = suppressOverlay ? '' : text;
  if (beatCaption) beatCaption.textContent = overlayText;
  if (beatCaptionBox) {
    const visible = !suppressOverlay && phase === 'entering' && Boolean(overlayText);
    beatCaptionBox.hidden = !visible;
    if (visible) beatCaptionBox.removeAttribute?.('aria-hidden');
    else beatCaptionBox.setAttribute?.('aria-hidden', 'true');
  }
  if (sceneLive && announce) sceneLive.textContent = announce;
}

function syncThresholdStage(stageName, announce = '') {
  threshold.dataset.stage = stageName;
  media.dataset.stage = stageName;
  const isThreshold = stageName === 'threshold';
  const isEntering = stageName === 'entering';
  if (invitation) invitation.inert = !isThreshold;
  if (skipEntry) skipEntry.inert = !isEntering;
  setCaption('', announce);
}

function paintStep(html, step) {
  const wasCinemaRitual = dialog.dataset.ritual === 'cinema';
  dialog.dataset.phase = step;
  media.dataset.consultPhase = step;
  content.innerHTML = '<div class="step-copy">' + html + '</div>';
  const isCinemaRitual = step === 'career-ritual' && Boolean(byId('ritual-stage'));
  if (isCinemaRitual) {
    dialog.dataset.ritual = 'cinema';
    media.dataset.ritual = 'cinema';
  } else {
    dialog.removeAttribute('data-ritual');
    media.removeAttribute('data-ritual');
    if (wasCinemaRitual) {
      ritualAudioMutedByBrowser = false;
      player.setMuted(true);
      player.pause();
      player.unload?.();
    }
  }
  const title = byId('dialog-title');
  title.tabIndex = -1;
  dialog.scrollTop = panel.scrollTop = 0;
  title.focus({ preventScroll: true });
  if (isCinemaRitual && stage.dataset.ritualVideo && !reducedMotion?.matches) {
    clearHandoffTimer();
    handoffMode = '';
    ritualAudioMutedByBrowser = false;
    syncRitualSoundToggle();
    preloadBookArt();
    poster.alt = TEAROOM_RITUAL_ANNOUNCE;
    if (sceneLive) sceneLive.textContent = TEAROOM_RITUAL_ANNOUNCE;
    const started = player.setScene({
      id: 'ritual',
      src: stage.dataset.ritualVideo,
      poster: stage.dataset.seatPoster,
      loop: false,
      preserveFrame: false,
      waitForFirstFrame: true,
      frameProgress: true,
      muted: !soundEnabled,
      allowMutedFallback: true,
      firstFrameTimeoutMs: TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS,
      stallTimeoutMs: TEAROOM_RITUAL_STALL_TIMEOUT_MS,
      maxDurationMs: TEAROOM_RITUAL_MAX_DURATION_MS
    });
    if (started && !document.hidden) {
      void player.play();
    }
    if (started) {
      return {
        mediaDriven: true,
        remainingMs: () => {
          if (video.paused || video.ended || !Number.isFinite(video.duration) || video.duration <= 0) return 0;
          return Math.max(0, Math.ceil((video.duration - video.currentTime) * 1000));
        }
      };
    }
  } else if (step === 'career-ritual') {
    clearHandoffTimer();
    handoffMode = '';
    ritualAudioMutedByBrowser = false;
    syncRitualSoundToggle();
    preloadBookArt();
    seatLoop?.unload();
    player.setMuted(true);
    player.pause();
    player.unload?.();
  }
}

function showBook(reading) {
  if (phase === 'reading') return;
  const { chart, input, alias, question, subject, reply, offer } = guardGrowthOffer(reading);
  results.show({ chart, alias, subject, offer, reply });
  byId('edition-label').textContent = '本次命盤　／　' + alias;
  byId('chart-label').textContent = [input.year, input.month, input.day].join('-') + ' · ' + input.time + ' · ' + (input.gender === 'male' ? '男' : '女') + ' ｜ ' + chart.fiveElementsClass;
  byId('visit-label').textContent = '枱邊嗰句　／　' + subject;
  byId('visit-question').textContent = question ? '「' + question + '」' : '';
  byId('visit-question').hidden = !question;
  byId('visit-answer').textContent = '九爺：' + reply;
  clearHandoffTimer();
  handoffMode = '';
  ritualAudioMutedByBrowser = false;
  phase = 'reading';
  seatLoop?.unload();
  player.setMuted(true);
  player.pause();
  player.unload?.();
  dialog.close();
  threshold.hidden = true;
  content.replaceChildren();
  if (!reducedMotion?.matches) report.classList?.add('is-opening');
  else report.classList?.remove('is-opening');
  report.hidden = false;
  window.scrollTo(0, 0);
  byId('cover-title').focus({ preventScroll: true });
  const topic = Object.keys(READING_TOPICS).find(key => READING_TOPICS[key].label === subject);
  track('chart_generated', { topic: TOPIC_CODE[topic] });
}

const ask = attachZiwei(dialog, content, paintStep, showBook);
content.addEventListener('click', event => {
  const ritualSoundBtn = event.target?.closest?.('button[data-action="ritual-sound-toggle"]');
  if (ritualSoundBtn?.dataset?.action === 'ritual-sound-toggle' && phase === 'consult' && dialog.dataset.phase === 'career-ritual' && dialog.dataset.ritual === 'cinema') {
    if (ritualAudioMutedByBrowser) {
      soundEnabled = true;
      ritualAudioMutedByBrowser = false;
      player.setMuted(false);
      if (video.paused && !video.ended && !reducedMotion?.matches && !document.hidden) void player.play();
    } else {
      soundEnabled = !soundEnabled;
      ritualAudioMutedByBrowser = false;
      player.setMuted(!soundEnabled);
    }
    syncRitualSoundToggle();
    syncSoundToggle();
    return;
  }
  const trigger = event.target?.closest?.('button[data-ziwei="rpg-topic"],button[data-ziwei="focus"]');
  const topic = trigger?.dataset?.palace;
  if (phase === 'consult' && ['rpg-topic', 'career-setup'].includes(dialog.dataset.phase) && Object.hasOwn(TOPIC_CODE, topic)) {
    track('topic_selected', { topic: TOPIC_CODE[topic] });
  }
});

function releasePrimaryToDesk() {
  if (phase !== 'consult' || dialog.dataset.phase === 'career-ritual') return;
  player.setScene({
    id: 'desk',
    src: null,
    poster: stage.dataset.seatPoster,
    loop: false,
    preserveFrame: false,
    muted: true
  });
}

const seatLoop = loopVideo ? attachLoopVideo(loopVideo, {
  onVisible() {
    if (phase !== 'consult' || dialog.dataset.phase === 'career-ritual') return;
    clearHandoffTimer();
    if (handoffMode === 'watched') {
      handoffMode = '';
      releasePrimaryToDesk();
    } else if (handoffMode === 'skip') {
      handoffMode = '';
      player.releaseHold(true);
    } else {
      handoffMode = '';
    }
  },
  onError() {
    if (phase !== 'consult' || dialog.dataset.phase === 'career-ritual') return;
    clearHandoffTimer();
    if (handoffMode === 'watched') {
      handoffMode = '';
      releasePrimaryToDesk();
    } else if (handoffMode === 'skip') {
      handoffMode = '';
      player.releaseHold(true);
    } else {
      handoffMode = '';
    }
  }
}) : null;

function meet(entryMode = 'fallback', { fromSkip = false } = {}) {
  if (phase !== 'entering') return;
  const watched = entryMode === 'watched';
  const deskPoster = stage.dataset.seatPoster || stage.dataset.doorPoster;
  const announce = watched ? TEAROOM_SEAT_ANNOUNCE : TEAROOM_FALLBACK_SEAT_ANNOUNCE;
  const canPlayLoop = Boolean(seatLoop && stage.dataset.seatLoopVideo && !reducedMotion?.matches);
  clearHandoffTimer();
  seatingPending = false;
  seatWaitDone = false;
  entryAudioMutedByBrowser = false;
  phase = 'consult';
  delete threshold.dataset.phase;
  syncThresholdStage('seated', announce);
  poster.alt = announce;
  if (deskPoster && !sameAssetUrl(poster.currentSrc || poster.src, deskPoster)) poster.src = deskPoster;
  if (watched && canPlayLoop) {
    handoffMode = 'watched';
    void seatLoop.activate(stage.dataset.seatLoopVideo);
  } else if (fromSkip && canPlayLoop) {
    handoffMode = 'skip';
    player.setScene({
      id: 'desk',
      src: null,
      poster: deskPoster,
      loop: false,
      preserveFrame: false,
      keepHold: true,
      muted: true
    });
    handoffTimer = setTimeout(() => {
      handoffTimer = undefined;
      if (phase === 'consult' && handoffMode === 'skip') {
        handoffMode = '';
        player.releaseHold(true);
      }
    }, TEAROOM_SKIP_HANDOFF_TIMEOUT_MS);
    void seatLoop.activate(stage.dataset.seatLoopVideo);
  } else if (canPlayLoop) {
    handoffMode = 'fallback';
    player.setScene({
      id: 'desk',
      src: null,
      poster: deskPoster,
      loop: false,
      preserveFrame: false,
      muted: true
    });
    void seatLoop.activate(stage.dataset.seatLoopVideo);
  } else {
    handoffMode = '';
    seatLoop?.unload();
    player.setScene({
      id: 'desk',
      src: null,
      poster: deskPoster,
      loop: false,
      preserveFrame: false,
      muted: true
    });
  }
  dialog.showModal();
  ask(false, watched ? 'watched' : 'fallback');
}

function seatWhenReady(afterReady = () => meet('watched')) {
  if (phase !== 'entering') return;
  const seatSrc = stage.dataset.seatPoster;
  if (seatWaitDone || !seatSrc || isPosterDecoded(poster, seatSrc) || seatLoop?.isPreloaded?.()) {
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
    if (id === 'entry' && ['error', 'blocked', 'reduced'].includes(state)) meet('fallback');
    if (id === 'ritual' && phase === 'consult' && dialog.dataset.phase === 'career-ritual') {
      if (state === 'playing') {
        seatLoop?.unload();
        ask.onRitualMedia?.('playing', video.currentTime);
      } else if (state === 'loading') {
        ask.onRitualMedia?.('waiting', video.currentTime);
      } else if (['error', 'blocked', 'timeout', 'reduced'].includes(state)) {
        seatLoop?.unload();
        ask.onRitualMedia?.('fallback');
      }
    }
  },
  onProgress({ id, currentTime }) {
    if (id === 'ritual' && phase === 'consult' && dialog.dataset.phase === 'career-ritual') {
      ask.onRitualMedia?.('progress', currentTime);
      return;
    }
    if (id !== 'entry' || phase !== 'entering' || seatLoopPreloaded || reducedMotion?.matches) return;
    if (currentTime >= TEAROOM_SEAT_LOOP_PRELOAD_AT_S && stage.dataset.seatLoopVideo) {
      seatLoopPreloaded = true;
      seatLoop?.preload(stage.dataset.seatLoopVideo);
    }
  },
  onComplete({ id, reason }) {
    if (id === 'ritual' && phase === 'consult' && dialog.dataset.phase === 'career-ritual') {
      if (reason === 'ended') ask.onRitualMedia?.('ended');
      else if (reason === 'timeout') ask.onRitualMedia?.('fallback');
      return;
    }
    if (id !== 'entry' || phase !== 'entering') return;
    if (reason === 'ended') seatWhenReady(() => meet('watched'));
    else if (reason === 'skipped') meet('fallback', { fromSkip: true });
    else if (reason === 'timeout') meet('fallback');
  },
  onBeat({ id, beat }) {
    if (id !== 'entry' || phase !== 'entering') return;
    setCaption(beat?.caption || '', beat?.announce || '');
  },
  onAudioFallback({ id }) {
    if (id === 'entry' && phase === 'entering') {
      entryAudioMutedByBrowser = true;
      syncSoundToggle();
      return;
    }
    if (id === 'ritual' && phase === 'consult' && dialog.dataset.phase === 'career-ritual') {
      ritualAudioMutedByBrowser = true;
      syncRitualSoundToggle();
    }
  }
});

function home(animate = true) {
  const wasReading = phase === 'reading';
  ++entryToken;
  clearHandoffTimer();
  handoffMode = '';
  seatLoopPreloaded = false;
  seatingPending = false;
  seatWaitDone = false;
  entryAudioMutedByBrowser = false;
  ritualAudioMutedByBrowser = false;
  phase = 'home';
  syncSoundToggle();
  seatLoop?.unload();
  if (dialog.open) dialog.close();
  content.replaceChildren();
  dialog.removeAttribute('data-phase');
  dialog.removeAttribute('data-ritual');
  media.removeAttribute('data-consult-phase');
  media.removeAttribute('data-ritual');
  delete threshold.dataset.phase;
  report.classList?.remove('is-opening');
  report.hidden = true;
  if (wasReading) {
    results.clear();
    for (const n of ['edition-label', 'chart-label', 'visit-label', 'visit-question', 'visit-answer'].map(byId)) n.textContent = '';
  }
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
  clearHandoffTimer();
  handoffMode = '';
  seatLoopPreloaded = false;
  seatingPending = false;
  seatWaitDone = false;
  entryAudioMutedByBrowser = false;
  phase = 'entering';
  enter.disabled = true;
  threshold.dataset.phase = 'entering';
  syncSoundToggle();
  poster.alt = TEAROOM_ENTRY_ANNOUNCE;
  syncThresholdStage('entering', TEAROOM_ENTRY_ANNOUNCE);
  window.scrollTo(0, 0);
  void preloadPoster(stage.dataset.seatPoster);
  if (player.setScene({
    id: 'entry',
    src: stage.dataset.entryVideo,
    poster: stage.dataset.doorPoster,
    loop: false,
    preserveFrame: true,
    holdFade: false,
    beats: TEAROOM_ENTRY_HAS_EMBEDDED_SUBTITLES ? null : TEAROOM_ENTRY_BEATS,
    playbackRate: TEAROOM_ENTRY_PLAYBACK_RATE,
    muted: !soundEnabled,
    allowMutedFallback: true,
    firstFrameTimeoutMs: TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS,
    stallTimeoutMs: TEAROOM_ENTRY_STALL_TIMEOUT_MS,
    maxDurationMs: TEAROOM_ENTRY_MAX_DURATION_MS
  })) {
    void player.play();
  }
});

soundToggle?.addEventListener('click', () => {
  if (phase === 'entering' && entryAudioMutedByBrowser) {
    soundEnabled = true;
    entryAudioMutedByBrowser = false;
    player.setMuted(false);
    syncSoundToggle();
    return;
  }
  soundEnabled = !soundEnabled;
  entryAudioMutedByBrowser = false;
  syncSoundToggle();
  if (phase === 'entering') player.setMuted(!soundEnabled);
});

skipEntry?.addEventListener('click', () => {
  if (phase !== 'entering') return;
  player.skip({ preserveFrame: !reducedMotion?.matches });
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
  if ((phase === 'home' && stage.dataset.doorVideo) || phase === 'entering' || (phase === 'consult' && dialog.dataset.phase === 'career-ritual' && dialog.dataset.ritual === 'cinema' && !reducedMotion?.matches)) {
    void player.play();
  } else if (phase === 'consult' && dialog.dataset.phase === 'career-ritual') {
    seatLoop?.unload();
  } else if (phase === 'consult' && dialog.dataset.phase !== 'career-ritual') {
    if (reducedMotion?.matches) seatLoop?.unload();
    else if (seatLoop?.isActive?.()) void seatLoop.resume();
    else if (stage.dataset.seatLoopVideo) void seatLoop?.activate(stage.dataset.seatLoopVideo);
  }
}
document.addEventListener('visibilitychange', resumeScene);
reducedMotion.addEventListener('change', resumeScene);
addEventListener('pagehide', () => home(false));
addEventListener('pageshow', e => { if (e.persisted) home(); });
if (globalThis.iztro?.version === '2.6.5') {
  document.documentElement.classList.add('can-cast');
  home();
  byId('viewer-help').hidden = true;
}

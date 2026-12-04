import { attachSceneSequence, TEAROOM_ENTRY_BEATS, TEAROOM_IDLE_ANNOUNCE, TEAROOM_SEAT_ANNOUNCE } from '../motion/motion.mjs';
import { attachZiwei } from '../ziwei.js';
import { attachResult, guardGrowthOffer } from './result.mjs';
import { READING_TOPICS } from './chart.mjs';
import { TOPIC_CODE, track } from './analytics.mjs';

const byId = id => document.getElementById(id);
const threshold = byId('threshold'), report = byId('top'), dialog = byId('consult'), content = byId('story-content');
const stage = byId('film-stage'), media = byId('scene-media'), video = byId('scene-video'), poster = byId('scene-poster');
const enter = byId('enter'), skipEntry = byId('skip-entry'), invitation = byId('invitation');
const beatCaption = byId('beat-caption-text'), sceneLive = byId('scene-live');
const deskScene = byId('desk-scene'), panel = byId('consult-body');
const results = attachResult(report);
let phase = 'home';

function syncThresholdStage(stageName, caption = '', announce = '') {
  threshold.dataset.stage = stageName;
  media.dataset.stage = stageName;
  const isThreshold = stageName === 'threshold';
  const isEntering = stageName === 'entering';
  if (invitation) invitation.inert = !isThreshold;
  if (skipEntry) skipEntry.inert = !isEntering;
  if (beatCaption) beatCaption.textContent = isEntering ? caption : '';
  if (sceneLive && announce) sceneLive.textContent = announce;
}

function paintStep(html, step) {
  dialog.dataset.phase = step;
  content.innerHTML = '<div class="step-copy">' + html + '</div>';
  const title = byId('dialog-title');
  title.tabIndex = -1;
  dialog.scrollTop = panel.scrollTop = 0;
  title.focus({ preventScroll: true });
  if (step === 'career-ritual') player.pause();
  else if (phase === 'consult' && !document.hidden) void player.play();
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
  const topic = event.target?.closest?.('button[data-ziwei="focus"]')?.dataset.palace;
  if (phase === 'consult' && dialog.dataset.phase === 'career-setup' && Object.hasOwn(TOPIC_CODE, topic)) {
    track('topic_selected', { topic: TOPIC_CODE[topic] });
  }
});

function meet(normal) {
  if (phase !== 'entering') return;
  phase = 'consult';
  delete threshold.dataset.phase;
  syncThresholdStage('seated', '', TEAROOM_SEAT_ANNOUNCE);
  poster.alt = TEAROOM_SEAT_ANNOUNCE;
  player.setScene({
    id: 'desk',
    src: stage.dataset.seatVideo,
    poster: stage.dataset.seatPoster,
    loop: true,
    preserveFrame: normal
  });
  deskScene.append(media);
  threshold.hidden = true;
  dialog.showModal();
  ask(false);
}

const player = attachSceneSequence(video, poster, {
  frameHold: byId('scene-hold'),
  onBeat({ id, beat }) {
    if (id === 'entry' && phase === 'entering' && beat) {
      if (beatCaption) beatCaption.textContent = beat.caption;
      if (sceneLive) sceneLive.textContent = beat.announce;
      poster.alt = beat.announce;
    }
  },
  onState({ id, state }) {
    if (id === 'entry' && ['error', 'blocked', 'reduced'].includes(state)) meet(false);
  },
  onComplete({ id, reason }) {
    if (id === 'entry' && (reason === 'ended' || reason === 'skipped')) meet(reason === 'ended');
  }
});

function home(animate = true) {
  const wasReading = phase === 'reading';
  phase = 'home';
  if (dialog.open) dialog.close();
  content.replaceChildren();
  dialog.removeAttribute('data-phase');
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
  syncThresholdStage('threshold', '', TEAROOM_IDLE_ANNOUNCE);
  if (!animate) {
    player.pause();
    return;
  }
  player.setScene({
    id: 'home',
    src: stage.dataset.doorVideo,
    poster: stage.dataset.doorPoster,
    loop: true
  });
  if (!document.hidden) void player.play();
}

enter.addEventListener('click', () => {
  if (phase !== 'home') return;
  track('enter_room');
  phase = 'entering';
  enter.disabled = true;
  threshold.dataset.phase = 'entering';
  syncThresholdStage('entering', TEAROOM_ENTRY_BEATS[0].caption, TEAROOM_ENTRY_BEATS[0].announce);
  window.scrollTo(0, 0);
  if (player.setScene({
    id: 'entry',
    src: stage.dataset.entryVideo,
    poster: stage.dataset.doorPoster,
    loop: false,
    preserveFrame: true,
    beats: TEAROOM_ENTRY_BEATS
  })) {
    void player.play();
  }
});

skipEntry?.addEventListener('click', () => {
  if (phase !== 'entering') return;
  player.skip();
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
  if (!document.hidden && (phase === 'home' || phase === 'entering' || (phase === 'consult' && dialog.dataset.phase !== 'career-ritual'))) {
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

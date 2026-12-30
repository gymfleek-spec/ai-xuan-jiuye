const sceneOwners = new WeakMap();
const loopOwners = new WeakMap();

export const TEAROOM_IDLE_ANNOUNCE = '雨夜九巷茶室暖燈下，玄手持展開嘅黑金摺扇坐喺木枱左邊微笑邀客，戴綠玉墜嘅灰狐九爺坐喺右邊木凳，枱前放住一杯冒煙熱茶。';
export const TEAROOM_ENTRY_ANNOUNCE = '雨夜沿燈籠石級行落九巷，推開暖燈木門步入茶室，玄輕推青花熱茶，邀請你坐低揀一件心事。';
export const TEAROOM_SEAT_ANNOUNCE = '青花熱茶已經推到你面前，玄與戴綠玉墜嘅灰狐九爺喺九巷茶室木枱前靜候你揀一件心事。';
export const TEAROOM_FALLBACK_SEAT_ANNOUNCE = '九巷茶室暖燈下，玄與戴綠玉墜嘅灰狐九爺坐喺木枱前，靜候你揀一件心事。';
export const TEAROOM_RITUAL_ANNOUNCE = '玄展開黑金摺扇結印起卦，茶煙化作水墨流金托起古銅紫微星盤；九爺仰首凝望，胸前綠玉墜亮起翡翠靈光。';

export const TEAROOM_ENTRY_PLAYBACK_RATE = 1;
export const TEAROOM_ENTRY_FIRST_FRAME_TIMEOUT_MS = 6000;
export const TEAROOM_ENTRY_STALL_TIMEOUT_MS = 2500;
export const TEAROOM_ENTRY_MAX_DURATION_MS = 38000;
export const TEAROOM_ENTRY_HAS_EMBEDDED_SUBTITLES = true;
export const TEAROOM_SEAT_LOOP_PRELOAD_AT_S = 18;
export const TEAROOM_SKIP_HANDOFF_TIMEOUT_MS = 800;
export const TEAROOM_SKIP_FADE_MS = 220;
export const TEAROOM_RITUAL_FIRST_FRAME_TIMEOUT_MS = 2500;
export const TEAROOM_RITUAL_STALL_TIMEOUT_MS = 2500;
export const TEAROOM_RITUAL_MAX_DURATION_MS = 9500;

function resolveMediaAsset(document, value, kind) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('A media URL is required');
  const base = new URL(document.baseURI), url = new URL(value, base);
  const inline = kind === 'video' ? /^data:video\/mp4;base64,/i : /^data:image\/(png|jpeg|webp);base64,/i;
  if (url.protocol === 'data:') {
    if (!inline.test(value)) throw new TypeError('Unsupported inline media');
  } else if (url.origin !== base.origin || url.protocol !== base.protocol || url.username || url.password) {
    throw new TypeError('Only same-origin media or supported inline media is allowed');
  }
  return url.href;
}

// Studio Traditional Chinese subtitles are embedded directly in the HD entry film;
// keep web overlay beats empty to prevent overlapping double subtitles.
export const TEAROOM_ENTRY_BEATS = Object.freeze([]);

export function selectEntryStartTime(coverTime, cuePoints = [], cycleSeconds = 2.5) {
  if (!Array.isArray(cuePoints) || !cuePoints.length || !Number.isFinite(coverTime) || coverTime < 0) return 0;
  const cycle = Number.isFinite(cycleSeconds) && cycleSeconds > 0 ? cycleSeconds : 2.5;
  const phase = (coverTime % cycle) / cycle;
  let best = 0, bestDistance = Infinity;
  for (const cue of cuePoints) {
    if (!cue || !Number.isFinite(cue.coverPhase) || !Number.isFinite(cue.entryStart) || cue.entryStart < 0) continue;
    const raw = Math.abs(phase - ((cue.coverPhase % 1) + 1) % 1);
    const distance = Math.min(raw, 1 - raw);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = cue.entryStart;
    }
  }
  return best;
}

export function beatForTime(beats, seconds) {
  if (!Array.isArray(beats) || !beats.length) return null;
  const t = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  if (t < beats[0].from) {
    return { id: 'beat0', from: 0, caption: '', announce: '' };
  }
  let active = beats[0];
  for (const beat of beats) {
    if (t >= beat.from) active = beat;
  }
  if (Number.isFinite(active.to) && t >= active.to) {
    return { id: `${active.id}-gap`, from: active.to, caption: '', announce: '' };
  }
  return active;
}

export function attachSceneSequence(video, poster, { onState, onComplete, onBeat = null, onAudioFallback = null, onProgress = null, frameHold = null }) {
  if (video?.tagName !== 'VIDEO' || poster?.tagName !== 'IMG' ||
      poster.ownerDocument !== video.ownerDocument ||
      typeof onState !== 'function' || typeof onComplete !== 'function') {
    throw new TypeError('A video, its poster image and both callbacks are required');
  }
  const document = video.ownerDocument;
  const reduced = document.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  sceneOwners.get(video)?.destroy();
  let scene = null, disposed = false, wanted = false, loaded = false, hasFrame = false, holding = false;
  let epoch = 0, request = 0, state = '', listeners = null, lastBeatId = '', lastMediaTime = -1;
  let loadingTimer, stallTimer, maxDurationTimer;

  const HOLD_FADE_MS = 300;
  let cancelFrame = null, cancelFade = null, cancelProgress = null;
  function stopProgressTrack() {
    cancelProgress?.(); cancelProgress = null;
  }
  function startProgressTrack(current, generation) {
    stopProgressTrack();
    if (disposed || !current || !current.frameProgress || current.loop || typeof onProgress !== 'function' || !wanted || document.hidden || reduced.matches) return;
    const step = (_now, meta) => {
      cancelProgress = null;
      if (disposed || scene !== current || epoch !== generation || !wanted || state !== 'playing' || !hasFrame || video.paused || video.ended || document.hidden || reduced.matches) return;
      const t = Number.isFinite(meta?.mediaTime) ? meta.mediaTime : video.currentTime;
      if (Number.isFinite(t)) {
        if (t !== lastMediaTime) {
          lastMediaTime = t;
          current.stalled = false;
          armStallTimer(current, generation);
        }
        onProgress({ id: current.id, currentTime: t, duration: video.duration });
      }
      schedule();
    };
    const schedule = () => {
      if (disposed || scene !== current || epoch !== generation || !wanted || state !== 'playing' || !hasFrame || video.paused || video.ended || document.hidden || reduced.matches) return;
      if (typeof video.requestVideoFrameCallback === 'function') {
        const id = video.requestVideoFrameCallback(step);
        cancelProgress = () => video.cancelVideoFrameCallback?.(id);
      } else {
        const view = document.defaultView;
        if (typeof view?.requestAnimationFrame === 'function') {
          const id = view.requestAnimationFrame(now => step(now, null));
          cancelProgress = () => view.cancelAnimationFrame?.(id);
        }
      }
    };
    schedule();
  }
  function clearTimers() {
    clearTimeout(loadingTimer); loadingTimer = undefined;
    clearTimeout(stallTimer); stallTimer = undefined;
    clearTimeout(maxDurationTimer); maxDurationTimer = undefined;
  }
  function stopFade() {
    cancelFade?.(); cancelFade = null;
  }
  function clearHold() {
    holding = false;
    cancelFrame?.(); cancelFrame = null;
    stopFade();
    if (frameHold) {
      frameHold.classList?.remove('is-fading');
      frameHold.classList?.remove('is-skip-fade');
      frameHold.hidden = true;
      frameHold.width = frameHold.height = 0;
    }
  }
  function captureFrame() {
    if (!frameHold || reduced.matches || video.hidden || video.readyState < 2 || !video.videoWidth) return false;
    stopFade();
    try {
      frameHold.classList?.remove('is-fading');
      frameHold.classList?.remove('is-skip-fade');
      frameHold.width = video.videoWidth; frameHold.height = video.videoHeight;
      frameHold.getContext('2d').drawImage(video, 0, 0);
      frameHold.hidden = false;
      holding = true;
      return true;
    } catch { clearHold(); return false; }
  }
  function fadeOutHold(durationMs = HOLD_FADE_MS, fast = false) {
    if (!frameHold || frameHold.hidden) return;
    if (reduced.matches || !frameHold.classList || typeof frameHold.addEventListener !== 'function') {
      clearHold();
      return;
    }
    stopFade();
    if (fast) frameHold.classList.add('is-skip-fade');
    else frameHold.classList.remove('is-skip-fade');
    const generation = epoch;
    const done = event => {
      if (event && event.propertyName && event.propertyName !== 'opacity') return;
      if (disposed || epoch !== generation) return;
      clearHold();
    };
    const timer = setTimeout(() => done(null), durationMs + 40);
    frameHold.addEventListener('transitionend', done);
    cancelFade = () => {
      clearTimeout(timer);
      frameHold.removeEventListener('transitionend', done);
    };
    void frameHold.offsetWidth;
    frameHold.classList.add('is-fading');
  }
  function revealFrame() {
    if (cancelFrame) return;
    const generation = epoch, ticket = request;
    const ready = () => {
      cancelFrame = null;
      if (disposed || epoch !== generation || request !== ticket || !wanted || document.hidden || reduced.matches) return;
      if (video.readyState < 2) { revealFrame(); return; }
      const hadHold = holding;
      holding = false;
      hasFrame = true;
      if (hadHold) {
        if (scene?.holdFade === false) clearHold();
        else fadeOutHold();
      }
      emit('playing');
    };
    if (video.requestVideoFrameCallback) {
      const id = video.requestVideoFrameCallback(ready);
      cancelFrame = () => video.cancelVideoFrameCallback(id);
    } else {
      const view = document.defaultView;
      if (typeof view?.requestAnimationFrame === 'function') {
        let id = view.requestAnimationFrame(() => { id = view.requestAnimationFrame(ready); });
        cancelFrame = () => view.cancelAnimationFrame?.(id);
      } else {
        ready();
      }
    }
  }
  function asset(value, kind) {
    return resolveMediaAsset(document, value, kind);
  }
  function applyPlaybackRate(rate) {
    const value = Number.isFinite(rate) && rate > 0 ? rate : 1;
    video.defaultPlaybackRate = value;
    video.playbackRate = value;
  }
  function applyMuted(muted) {
    const value = Boolean(muted);
    video.defaultMuted = value;
    video.muted = value;
    if (value) video.setAttribute?.('muted', '');
    else video.removeAttribute?.('muted');
  }
  function syncBeat(seconds) {
    if (disposed || !scene || !scene.beats || typeof onBeat !== 'function') return;
    const beat = beatForTime(scene.beats, seconds);
    if (!beat || beat.id === lastBeatId) return;
    lastBeatId = beat.id;
    onBeat({ id: scene.id, beat });
  }
  function armStallTimer(current, generation) {
    clearTimeout(stallTimer); stallTimer = undefined;
    if (disposed || !current || current.loop || !current.stallTimeoutMs || !wanted || document.hidden || reduced.matches) return;
    stallTimer = setTimeout(() => {
      if (disposed || scene !== current || generation !== epoch || !wanted || document.hidden || reduced.matches) return;
      complete('timeout');
    }, current.stallTimeoutMs);
  }
  function armMaxDurationTimer(current, generation) {
    if (maxDurationTimer || disposed || !current || current.loop || !current.maxDurationMs || !wanted || document.hidden || reduced.matches) return;
    const elapsedMs = Number.isFinite(video.currentTime) && video.currentTime > 0 ? video.currentTime * 1000 : 0;
    const remaining = Math.max(100, current.maxDurationMs - elapsedMs);
    maxDurationTimer = setTimeout(() => {
      if (disposed || scene !== current || generation !== epoch || !wanted || document.hidden || reduced.matches) return;
      complete('timeout');
    }, remaining);
  }
  function emit(next, keepHold = false) {
    if (disposed || !scene) return;
    next = reduced.matches ? 'reduced' : next;
    if (['reduced', 'skipped', 'timeout', 'error', 'blocked'].includes(next) && !keepHold) clearHold();
    if (next === 'playing' && (holding || (scene.waitForFirstFrame && !hasFrame))) {
      video.hidden = false;
      revealFrame();
      return;
    }
    if (next === 'playing' || next === 'ended') hasFrame = true;
    video.hidden = !loaded || !hasFrame || ['reduced', 'skipped', 'timeout', 'error', 'blocked'].includes(next);
    if (state === next) return;
    clearTimeout(loadingTimer); loadingTimer = undefined;
    state = next;
    if (state === 'loading' && (!scene.loop || holding)) {
      stopProgressTrack();
      const current = scene, generation = epoch;
      const ms = !hasFrame && current.firstFrameTimeoutMs ? current.firstFrameTimeoutMs : (hasFrame && current.stallTimeoutMs ? current.stallTimeoutMs : 12000);
      loadingTimer = setTimeout(() => {
        if (disposed || scene !== current || generation !== epoch || !wanted || state !== 'loading') return;
        if (current.firstFrameTimeoutMs || current.stallTimeoutMs) complete('timeout');
        else { unload(); emit('error'); }
      }, ms);
    } else if (state === 'playing' && !scene.loop) {
      lastMediaTime = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      armStallTimer(scene, epoch);
      armMaxDurationTimer(scene, epoch);
      startProgressTrack(scene, epoch);
    } else if (['loading', 'paused', 'held', 'ended', 'skipped', 'timeout', 'error', 'blocked', 'reduced'].includes(state)) {
      stopProgressTrack();
      if (state !== 'loading') clearTimers();
    }
    onState({ id: scene.id, state: next });
  }
  function unload(keepFrame = false) {
    cancelFrame?.(); cancelFrame = null;
    stopProgressTrack();
    if (!keepFrame) clearHold();
    clearTimers();
    ++epoch; ++request;
    wanted = loaded = hasFrame = false;
    lastMediaTime = -1;
    if (listeners) {
      for (const [name, listener] of Object.entries(listeners)) video.removeEventListener(name, listener);
      listeners = null;
    }
    applyMuted(true);
    video.pause();
    video.autoplay = false;
    video.removeAttribute('src');
    video.load();
    video.hidden = true;
  }
  function stop(next = 'paused') {
    cancelFrame?.(); cancelFrame = null;
    stopProgressTrack();
    clearTimers();
    if (reduced.matches) unload();
    else {
      if (cancelFade) clearHold();
      ++request;
      wanted = false;
      video.pause();
    }
    emit(next);
  }
  function atEnd() {
    return video.ended || (Number.isFinite(video.duration) && video.duration > 0 && video.currentTime >= video.duration);
  }
  function complete(reason, { preserveFrame = false } = {}) {
    if (disposed || !scene || scene.completion) return false;
    const current = scene;
    current.completion = reason;
    stopProgressTrack();
    clearTimers();
    ++request;
    wanted = false;
    let kept = false;
    if (reason === 'skipped' || reason === 'timeout') {
      kept = reason === 'skipped' && preserveFrame && !reduced.matches
        ? (captureFrame() || (holding && Boolean(frameHold) && !frameHold.hidden))
        : false;
      unload(kept);
    } else {
      applyMuted(true);
      video.pause();
    }
    emit(reason, kept);
    if (!disposed && scene === current) onComplete({ id: current.id, reason });
    return true;
  }
  function bind(current, generation) {
    const currentResource = (allowEmpty = false) => !disposed && scene === current && epoch === generation &&
      (video.currentSrc === current.src || (allowEmpty && !video.currentSrc && video.src === current.src));
    function ended() {
      if (!currentResource() || !wanted || current.loop || !atEnd()) return;
      if (reduced.matches || document.hidden) stop();
      else complete('ended');
    }
    listeners = {
      loadedmetadata() {
        if (!currentResource()) return;
        applyPlaybackRate(current.playbackRate);
        if (current.startAt > 0 && Number.isFinite(video.duration) && current.startAt < video.duration && video.currentTime < 0.05) {
          video.currentTime = current.startAt;
        }
      },
      playing() {
        if (!currentResource()) return;
        if (!wanted) { video.pause(); return; }
        if (reduced.matches || document.hidden) stop();
        else {
          current.stalled = false;
          applyPlaybackRate(current.playbackRate);
          syncBeat(video.currentTime);
          emit('playing');
          if (!current.loop && hasFrame) {
            lastMediaTime = Number.isFinite(video.currentTime) ? video.currentTime : 0;
            armStallTimer(current, generation);
            armMaxDurationTimer(current, generation);
            if (state === 'playing' && typeof onProgress === 'function') {
              onProgress({ id: current.id, currentTime: lastMediaTime, duration: video.duration });
            }
          }
        }
      },
      pause() {
        if (!currentResource() || !wanted || !video.paused) return;
        if (!current.loop && atEnd()) ended();
        else stop(!current.loop && current.holdAt === null && !document.hidden ? 'blocked' : 'paused');
      },
      timeupdate() {
        if (!currentResource() || !wanted || document.hidden || reduced.matches) return;
        syncBeat(video.currentTime);
        if (!current.loop && hasFrame && Number.isFinite(video.currentTime) && video.currentTime !== lastMediaTime) {
          lastMediaTime = video.currentTime;
          current.stalled = false;
          armStallTimer(current, generation);
          if (state === 'playing' && typeof onProgress === 'function') {
            onProgress({ id: current.id, currentTime: lastMediaTime, duration: video.duration });
          }
        }
        if (current.held || current.holdAt === null || video.paused || video.currentTime < current.holdAt) return;
        current.held = true;
        stop('held');
      },
      waiting() { if (currentResource() && wanted) emit('loading'); },
      stalled() {
        if (currentResource() && wanted && hasFrame && !current.loop) {
          current.stalled = true;
          armStallTimer(current, generation);
        }
      },
      ended,
      error() { if (currentResource(true) && video.error) stop('error'); }
    };
    for (const [name, listener] of Object.entries(listeners)) video.addEventListener(name, listener);
  }
  function setScene({
    id,
    src = null,
    poster: image,
    loop = false,
    holdAt = null,
    preserveFrame = false,
    keepHold = false,
    holdFade = true,
    waitForFirstFrame = false,
    frameProgress = false,
    beats = null,
    playbackRate = 1,
    muted = true,
    allowMutedFallback = false,
    firstFrameTimeoutMs = null,
    stallTimeoutMs = null,
    maxDurationMs = null,
    startAt = 0
  }) {
    if (disposed) return false;
    if (typeof id !== 'string' || !id.trim() || typeof loop !== 'boolean' || typeof muted !== 'boolean') throw new TypeError('Invalid scene');
    if (holdAt !== null && (!Number.isFinite(holdAt) || holdAt <= 0 || loop || !src)) throw new TypeError('Invalid scene hold');
    if (!Number.isFinite(playbackRate) || playbackRate <= 0 || playbackRate > 4) throw new TypeError('Invalid playback rate');
    for (const timeout of [firstFrameTimeoutMs, stallTimeoutMs, maxDurationMs]) {
      if (timeout !== null && (!Number.isFinite(timeout) || timeout <= 0)) throw new TypeError('Invalid timeout');
    }
    if (!Number.isFinite(startAt) || startAt < 0) throw new TypeError('Invalid start time');
    const next = {
      id,
      holdAt,
      held: false,
      stalled: false,
      src: src === null ? null : asset(src, 'video'),
      poster: asset(image, 'image'),
      loop,
      holdFade: Boolean(holdFade),
      waitForFirstFrame: Boolean(waitForFirstFrame),
      frameProgress: Boolean(frameProgress),
      beats,
      playbackRate,
      muted,
      allowMutedFallback: Boolean(allowMutedFallback),
      firstFrameTimeoutMs,
      stallTimeoutMs,
      maxDurationMs,
      startAt,
      completion: null
    };
    if (loaded && wanted && scene?.id !== id && scene?.loop && next.loop &&
        scene.src === next.src && scene.poster === next.poster && !video.error) {
      const current = scene;
      scene.id = id;
      scene.beats = beats;
      scene.playbackRate = playbackRate;
      scene.muted = muted;
      applyPlaybackRate(playbackRate);
      applyMuted(muted);
      lastBeatId = '';
      const currentState = state;
      state = '';
      emit(currentState);
      return !disposed && scene === current;
    }
    const held = (Boolean(next.src) && preserveFrame && captureFrame()) ||
      (Boolean(keepHold) && holding && !reduced.matches && Boolean(frameHold) && !frameHold.hidden);
    unload(held);
    scene = next;
    state = '';
    lastBeatId = '';
    video.loop = next.loop;
    video.autoplay = Boolean(next.src && next.loop && !reduced.matches);
    applyPlaybackRate(next.playbackRate);
    applyMuted(next.muted);
    if (video.poster !== next.poster) video.poster = next.poster;
    if (poster.src !== next.poster) poster.src = next.poster;
    if (!reduced.matches) syncBeat(0);
    emit('paused');
    return !disposed && scene === next;
  }
  async function play() {
    if (disposed || !scene || scene.completion || !scene.src) return false;
    if (reduced.matches || document.hidden) { stop(); return false; }
    if (loaded && wanted && state === 'playing' && !video.paused) return true;
    if (loaded && (state === 'error' || video.error)) unload();
    cancelFrame?.(); cancelFrame = null;
    const current = scene, generation = epoch, ticket = ++request;
    wanted = true;
    emit('loading');
    if (disposed || scene !== current || ticket !== request) return false;
    if (!loaded) {
      bind(current, generation);
      loaded = true;
      video.autoplay = Boolean(current.loop);
      video.src = current.src;
      video.load();
    }
    applyPlaybackRate(current.playbackRate);
    applyMuted(current.muted);
    if (disposed || scene !== current || ticket !== request) return false;
    try {
      await video.play();
    } catch (error) {
      if (!disposed && scene === current && generation === epoch && ticket === request &&
          error?.name === 'NotAllowedError' && !current.muted && current.allowMutedFallback) {
        current.muted = true;
        applyMuted(true);
        try {
          await video.play();
        } catch (mutedError) {
          if (!disposed && scene === current && generation === epoch && ticket === request) {
            stop(mutedError?.name === 'NotAllowedError' ? 'blocked' : 'error');
          }
          return false;
        }
        if (!disposed && scene === current && generation === epoch && ticket === request && !reduced.matches && !document.hidden) {
          onAudioFallback?.({ id: current.id });
        }
      } else {
        if (!disposed && scene === current && generation === epoch && ticket === request) {
          stop(error?.name === 'NotAllowedError' ? 'blocked' : 'error');
        }
        return false;
      }
    }
    if (disposed || scene !== current || generation !== epoch || ticket !== request) {
      if (!sceneOwners.has(video) || (sceneOwners.get(video) === controller && !wanted)) video.pause();
      return false;
    }
    if (reduced.matches || document.hidden) { stop(); return false; }
    if (!current.muted && video.muted && current.allowMutedFallback) {
      current.muted = true;
      onAudioFallback?.({ id: current.id });
    }
    syncBeat(video.currentTime);
    emit('playing');
    return !disposed && scene === current && ticket === request && wanted;
  }
  function preferenceChanged() {
    if (disposed) return;
    if (reduced.matches) { unload(); emit('reduced'); }
    else if (state === 'reduced') emit(scene?.completion || 'paused');
  }
  function visibilityChanged() { if (document.hidden && wanted) stop(); }
  const controller = {
    setScene,
    play,
    setMuted(muted) {
      if (disposed) return false;
      const value = Boolean(muted);
      if (scene) scene.muted = value;
      applyMuted(value);
      return true;
    },
    pause() { if (!disposed) stop(); },
    unload() {
      if (disposed) return;
      scene = null;
      state = '';
      lastBeatId = '';
      unload(false);
    },
    replay() {
      if (disposed || !scene) return Promise.resolve(false);
      const current = scene;
      return setScene(current) ? play() : Promise.resolve(false);
    },
    skip(options) { return complete('skipped', options); },
    releaseHold(fast = false) {
      if (disposed || !frameHold || frameHold.hidden) return;
      if (reduced.matches) clearHold();
      else fadeOutHold(fast ? TEAROOM_SKIP_FADE_MS : HOLD_FADE_MS, fast);
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      unload();
      reduced.removeEventListener('change', preferenceChanged);
      document.removeEventListener('visibilitychange', visibilityChanged);
      if (sceneOwners.get(video) === controller) sceneOwners.delete(video);
    }
  };
  sceneOwners.set(video, controller);
  video.autoplay = false;
  applyMuted(true);
  video.playsInline = true;
  video.preload = 'none';
  reduced.addEventListener('change', preferenceChanged);
  document.addEventListener('visibilitychange', visibilityChanged);
  unload();
  return controller;
}

export function attachLoopVideo(video, { onVisible = null, onError = null } = {}) {
  if (video?.tagName !== 'VIDEO') throw new TypeError('A video element is required');
  const document = video.ownerDocument;
  const reduced = document.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  loopOwners.get(video)?.destroy();
  let epoch = 0, disposed = false, currentSrc = '', preloaded = false, active = false, visible = false;
  let cancelFrame = null, cancelNext = null, listeners = null;

  function cancelReveal() {
    cancelFrame?.(); cancelFrame = null;
    cancelNext?.(); cancelNext = null;
  }
  function scheduleNextFrame(generation, fn) {
    const view = document.defaultView;
    if (typeof view?.requestAnimationFrame === 'function') {
      const id = view.requestAnimationFrame(() => {
        cancelNext = null;
        if (!disposed && active && epoch === generation) fn();
      });
      cancelNext = () => view.cancelAnimationFrame?.(id);
    } else {
      fn();
    }
  }
  function revealFrame(generation) {
    if (cancelFrame || visible) return;
    const ready = () => {
      cancelFrame = null;
      if (disposed || !active || epoch !== generation || document.hidden || reduced.matches) return;
      if (video.readyState < 2) { revealFrame(generation); return; }
      visible = true;
      video.classList?.add('is-visible');
      scheduleNextFrame(generation, () => onVisible?.());
    };
    if (typeof video.requestVideoFrameCallback === 'function') {
      const id = video.requestVideoFrameCallback(ready);
      cancelFrame = () => video.cancelVideoFrameCallback?.(id);
    } else {
      const view = document.defaultView;
      if (typeof view?.requestAnimationFrame === 'function') {
        let id = view.requestAnimationFrame(() => { id = view.requestAnimationFrame(ready); });
        cancelFrame = () => view.cancelAnimationFrame?.(id);
      } else {
        ready();
      }
    }
  }
  function bind(generation) {
    listeners = {
      error() {
        if (disposed || epoch !== generation || !video.error) return;
        const wasActive = active;
        unload();
        if (wasActive) onError?.();
      }
    };
    for (const [name, fn] of Object.entries(listeners)) video.addEventListener(name, fn);
  }
  function unload() {
    cancelReveal();
    ++epoch;
    active = preloaded = visible = false;
    currentSrc = '';
    if (listeners) {
      for (const [name, fn] of Object.entries(listeners)) video.removeEventListener(name, fn);
      listeners = null;
    }
    video.classList?.remove('is-visible');
    video.pause();
    video.autoplay = false;
    video.defaultMuted = true;
    video.muted = true;
    video.setAttribute?.('muted', '');
    video.loop = true;
    video.playsInline = true;
    video.preload = 'none';
    video.removeAttribute('src');
    video.load();
    video.hidden = true;
  }
  function preload(src) {
    if (disposed || reduced.matches || !src) return false;
    const resolved = resolveMediaAsset(document, src, 'video');
    if (preloaded && currentSrc === resolved && !video.error) return true;
    if (preloaded || active || currentSrc) unload();
    const generation = epoch;
    currentSrc = resolved;
    preloaded = true;
    bind(generation);
    video.loop = true;
    video.defaultMuted = true;
    video.muted = true;
    video.setAttribute?.('muted', '');
    video.playsInline = true;
    video.autoplay = false;
    video.preload = 'auto';
    video.classList?.remove('is-visible');
    video.hidden = false;
    video.src = resolved;
    video.load();
    return true;
  }
  async function playActive(generation) {
    if (disposed || !active || epoch !== generation || document.hidden || reduced.matches) return false;
    video.loop = true;
    video.defaultMuted = true;
    video.muted = true;
    try {
      await video.play();
    } catch {
      if (!disposed && active && epoch === generation) {
        unload();
        onError?.();
      }
      return false;
    }
    if (disposed || !active || epoch !== generation || document.hidden || reduced.matches) {
      video.pause();
      return false;
    }
    if (!visible) revealFrame(generation);
    return true;
  }
  async function activate(src) {
    if (disposed || reduced.matches || !src) return false;
    const resolved = resolveMediaAsset(document, src, 'video');
    if (active && currentSrc === resolved && !video.error) {
      if (!document.hidden && video.paused) return playActive(epoch);
      return true;
    }
    if (!preload(src)) return false;
    active = true;
    if (document.hidden) return true;
    return playActive(epoch);
  }
  function resume() {
    if (disposed || !active || document.hidden || reduced.matches) return Promise.resolve(false);
    if (!video.paused && visible) return Promise.resolve(true);
    return playActive(epoch);
  }
  function pause() {
    if (disposed || !active) return;
    cancelReveal();
    video.pause();
  }
  function visibilityChanged() {
    if (disposed || !active) return;
    if (document.hidden) pause();
    else if (!reduced.matches) void resume();
  }
  function preferenceChanged() {
    if (disposed) return;
    if (reduced.matches) unload();
  }
  const controller = {
    preload,
    activate,
    resume,
    pause,
    unload,
    isPreloaded: () => preloaded,
    isActive: () => active,
    isVisible: () => visible,
    destroy() {
      if (disposed) return;
      disposed = true;
      unload();
      reduced.removeEventListener('change', preferenceChanged);
      document.removeEventListener('visibilitychange', visibilityChanged);
      if (loopOwners.get(video) === controller) loopOwners.delete(video);
    }
  };
  loopOwners.set(video, controller);
  reduced.addEventListener('change', preferenceChanged);
  document.addEventListener('visibilitychange', visibilityChanged);
  unload();
  return controller;
}

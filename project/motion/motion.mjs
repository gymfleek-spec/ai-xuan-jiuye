const sceneOwners = new WeakMap();

export const TEAROOM_IDLE_ANNOUNCE = '雨夜九巷茶室暖燈下，玄手持展開嘅黑金摺扇坐喺木枱左邊微笑邀客，戴綠玉墜嘅灰狐九爺坐喺右邊木凳，枱前放住一杯冒煙熱茶。';
export const TEAROOM_ENTRY_ANNOUNCE = '開始播放玄與九爺30秒粵語開場影片，附內嵌繁體中文字幕。';
export const TEAROOM_SEAT_ANNOUNCE = '坐到九巷茶室木枱前，玄執起合埋嘅黑金摺扇微笑望向你，戴綠玉墜嘅灰狐九爺坐喺旁邊竹墊陪坐，枱前一杯熱茶仲冒住煙。';
export const TEAROOM_RITUAL_ANNOUNCE = '玄收起黑金摺扇，茶煙化作水墨流金托起古銅紫微羅盤；九爺轉頭凝望，胸前綠玉墜亮起翡翠靈光。';

export const TEAROOM_ENTRY_PLAYBACK_RATE = 1;

export const TEAROOM_ENTRY_BEATS = Object.freeze([]);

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

export function attachSceneSequence(video, poster, { onState, onComplete, onBeat = null, frameHold = null }) {
  if (video?.tagName !== 'VIDEO' || poster?.tagName !== 'IMG' ||
      poster.ownerDocument !== video.ownerDocument ||
      typeof onState !== 'function' || typeof onComplete !== 'function') {
    throw new TypeError('A video, its poster image and both callbacks are required');
  }
  const document = video.ownerDocument;
  const reduced = document.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  sceneOwners.get(video)?.destroy();
  let scene = null, disposed = false, wanted = false, loaded = false, hasFrame = false, holding = false;
  let epoch = 0, request = 0, state = '', listeners = null, loadingTimer, lastBeatId = '';

  const HOLD_FADE_MS = 300;
  let cancelFrame = null, cancelFade = null;
  function stopFade() {
    cancelFade?.(); cancelFade = null;
  }
  function clearHold() {
    holding = false;
    cancelFrame?.(); cancelFrame = null;
    stopFade();
    if (frameHold) {
      frameHold.classList?.remove('is-fading');
      frameHold.hidden = true;
      frameHold.width = frameHold.height = 0;
    }
  }
  function captureFrame() {
    if (!frameHold || reduced.matches || video.hidden || video.readyState < 2 || !video.videoWidth) return false;
    stopFade();
    try {
      frameHold.classList?.remove('is-fading');
      frameHold.width = video.videoWidth; frameHold.height = video.videoHeight;
      frameHold.getContext('2d').drawImage(video, 0, 0);
      frameHold.hidden = false;
      holding = true;
      return true;
    } catch { clearHold(); return false; }
  }
  function fadeOutHold() {
    if (!frameHold || frameHold.hidden) return;
    if (reduced.matches || !frameHold.classList || typeof frameHold.addEventListener !== 'function') {
      clearHold();
      return;
    }
    stopFade();
    const generation = epoch;
    const done = event => {
      if (event && event.propertyName && event.propertyName !== 'opacity') return;
      if (disposed || epoch !== generation) return;
      clearHold();
    };
    const timer = setTimeout(() => done(null), HOLD_FADE_MS + 40);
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
      holding = false;
      fadeOutHold();
      emit('playing');
    };
    if (video.requestVideoFrameCallback) {
      const id = video.requestVideoFrameCallback(ready);
      cancelFrame = () => video.cancelVideoFrameCallback(id);
    } else {
      const view = document.defaultView;
      let id = view.requestAnimationFrame(() => { id = view.requestAnimationFrame(ready); });
      cancelFrame = () => view.cancelAnimationFrame(id);
    }
  }
  function asset(value, kind) {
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
  function emit(next) {
    if (disposed || !scene) return;
    next = reduced.matches ? 'reduced' : next;
    if (['reduced', 'skipped', 'error', 'blocked'].includes(next)) clearHold();
    if (next === 'playing' && holding) {
      video.hidden = false;
      revealFrame();
      return;
    }
    if (next === 'playing' || next === 'ended') hasFrame = true;
    video.hidden = !loaded || !hasFrame || ['reduced', 'skipped', 'error', 'blocked'].includes(next);
    if (state === next) return;
    clearTimeout(loadingTimer);
    state = next;
    if (state === 'loading' && (!scene.loop || holding)) {
      const generation = epoch;
      loadingTimer = setTimeout(() => {
        if (disposed || generation !== epoch || !wanted || state !== 'loading') return;
        unload();
        emit('error');
      }, 12000);
    }
    onState({ id: scene.id, state: next });
  }
  function unload(keepFrame = false) {
    cancelFrame?.(); cancelFrame = null;
    if (!keepFrame) clearHold();
    clearTimeout(loadingTimer);
    ++epoch; ++request;
    wanted = loaded = hasFrame = false;
    if (listeners) {
      for (const [name, listener] of Object.entries(listeners)) video.removeEventListener(name, listener);
      listeners = null;
    }
    video.pause();
    video.autoplay = false;
    video.removeAttribute('src');
    video.load();
    video.hidden = true;
  }
  function stop(next = 'paused') {
    cancelFrame?.(); cancelFrame = null;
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
  function complete(reason) {
    if (disposed || !scene || scene.completion) return false;
    const current = scene;
    current.completion = reason;
    ++request;
    wanted = false;
    if (reason === 'skipped') unload();
    emit(reason);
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
      },
      playing() {
        if (!currentResource()) return;
        if (!wanted) { video.pause(); return; }
        if (reduced.matches || document.hidden) stop();
        else { applyPlaybackRate(current.playbackRate); syncBeat(video.currentTime); emit('playing'); }
      },
      pause() {
        if (!currentResource() || !wanted || !video.paused) return;
        if (!current.loop && atEnd()) ended();
        else stop(!current.loop && current.holdAt === null && !document.hidden ? 'blocked' : 'paused');
      },
      timeupdate() {
        if (!currentResource() || !wanted || document.hidden || reduced.matches) return;
        syncBeat(video.currentTime);
        if (current.held || current.holdAt === null || video.paused || video.currentTime < current.holdAt) return;
        current.held = true;
        stop('held');
      },
      waiting() { if (currentResource() && wanted) emit('loading'); },
      ended,
      error() { if (currentResource(true) && video.error) stop('error'); }
    };
    for (const [name, listener] of Object.entries(listeners)) video.addEventListener(name, listener);
  }
  function setScene({ id, src = null, poster: image, loop = false, holdAt = null, preserveFrame = false, beats = null, playbackRate = 1, muted = true }) {
    if (disposed) return false;
    if (typeof id !== 'string' || !id.trim() || typeof loop !== 'boolean' || typeof muted !== 'boolean') throw new TypeError('Invalid scene');
    if (holdAt !== null && (!Number.isFinite(holdAt) || holdAt <= 0 || loop || !src)) throw new TypeError('Invalid scene hold');
    if (!Number.isFinite(playbackRate) || playbackRate <= 0 || playbackRate > 4) throw new TypeError('Invalid playback rate');
    const next = { id, holdAt, held: false, src: src === null ? null : asset(src, 'video'), poster: asset(image, 'image'), loop, beats, playbackRate, muted, completion: null };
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
    const held = Boolean(next.src) && preserveFrame && captureFrame();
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
      if (!disposed && scene === current && generation === epoch && ticket === request) {
        stop(error?.name === 'NotAllowedError' ? 'blocked' : 'error');
      }
      return false;
    }
    if (disposed || scene !== current || generation !== epoch || ticket !== request) {
      if (!sceneOwners.has(video) || (sceneOwners.get(video) === controller && !wanted)) video.pause();
      return false;
    }
    if (reduced.matches || document.hidden) { stop(); return false; }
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
    replay() {
      if (disposed || !scene) return Promise.resolve(false);
      const current = scene;
      return setScene(current) ? play() : Promise.resolve(false);
    },
    skip() { return complete('skipped'); },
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

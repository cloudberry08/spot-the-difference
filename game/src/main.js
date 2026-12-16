// Twin Postcards — game shell: state, input, scoring, screens and sound.
// The scenes themselves live in scenes.js; this file deals levels, tracks
// found differences, and paints markers, the keyboard ring and the lens.

import { THEMES, SCENE_W, SCENE_H, dealLevel, drawScene } from './scenes.js';
import { hashSeed } from './rng.js';

const $ = (id) => document.getElementById(id);
const canvasL = $('canvas-left');
const canvasR = $('canvas-right');
const ctxL = canvasL.getContext('2d');
const ctxR = canvasR.getContext('2d');
const overlay = $('overlay');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SHOT_SEED = Number(params.get('seed') || 7);

// ------------------------------------------------------------------- state

const state = {
  screen: 'title', // title | levels | playing | clear
  levelIndex: 0,
  seed: 1,
  deal: null,
  found: new Set(),
  mistakes: 0,
  hintsUsed: 0,
  startedAt: 0,
  elapsedMs: 0,
  timerId: null,
  hintUntil: 0,
  hintDiff: null,
  hintReadyAt: 0,
  lens: false,
  sound: true,
  cursor: { x: SCENE_W / 2, y: SCENE_H / 2, side: 'right', visible: false },
  pointer: { x: -999, y: -999, side: null },
  ripples: [],
  confetti: [],
  lastScore: 0,
};

const store = {
  load() {
    try { return JSON.parse(localStorage.getItem('twin-postcards') || '{}'); }
    catch { return {}; }
  },
  save(data) {
    try { localStorage.setItem('twin-postcards', JSON.stringify(data)); } catch { /* private mode */ }
  },
};
const progress = store.load();

// ------------------------------------------------------------------- sound

let audioCtx = null;
function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime + when;
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* audio unavailable */ }
}

const sfx = {
  found() { tone(880, 0.16, 'sine', 0.14); tone(1318, 0.22, 'sine', 0.1, 0.07); },
  wrong() { tone(196, 0.2, 'triangle', 0.12); },
  hint() { tone(659, 0.14, 'sine', 0.09); tone(988, 0.18, 'sine', 0.09, 0.1); },
  clear() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'sine', 0.12, i * 0.11)); },
  click() { tone(520, 0.06, 'triangle', 0.06); },
};

// ----------------------------------------------------------------- scoring

function currentScore() {
  if (!state.deal) return 0;
  const seconds = Math.floor(state.elapsedMs / 1000);
  const raw = state.found.size * 250 - state.mistakes * 60 - state.hintsUsed * 120 - seconds * 2;
  return Math.max(0, raw);
}

function starRating() {
  const par = 90 + state.levelIndex * 45;
  const seconds = state.elapsedMs / 1000;
  if (state.mistakes <= 1 && state.hintsUsed === 0 && seconds <= par) return 3;
  if (state.mistakes <= 4 && state.hintsUsed <= 1) return 2;
  return 1;
}

function formatTime(ms) {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

// -------------------------------------------------------------------- HUD

function setMessage(text, mood = '') {
  const el = $('message');
  el.textContent = text;
  el.className = mood;
}

function refreshHud() {
  const total = state.deal ? state.deal.differences.length : 0;
  $('level-name').textContent = state.deal ? state.deal.theme.name : 'Spot the difference';
  $('stat-found').textContent = `${state.found.size} / ${total}`;
  $('stat-left').textContent = String(total - state.found.size);
  $('stat-time').textContent = formatTime(state.elapsedMs);
  $('stat-mistakes').textContent = String(state.mistakes);
  $('stat-score').textContent = String(currentScore());
  const pips = $('progress');
  pips.innerHTML = '';
  for (let i = 0; i < total; i++) {
    const pip = document.createElement('span');
    pip.className = 'pip' + (i < state.found.size ? ' found' : '');
    pips.appendChild(pip);
  }
  const hintBtn = $('btn-hint');
  const cooling = Date.now() < state.hintReadyAt;
  hintBtn.disabled = state.screen !== 'playing' || cooling || state.found.size >= total;
  hintBtn.innerHTML = cooling ? 'Hint …' : 'Hint <span class="key">H</span>';
}

// ----------------------------------------------------------------- drawing

function drawMarker(ctx, diff, pulse) {
  const r = diff.r * (1 + pulse * 0.06);
  ctx.save();
  ctx.strokeStyle = '#c8553d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(diff.x, diff.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,253,246,0.95)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(diff.x, diff.y, r + 4, 0, Math.PI * 2);
  ctx.stroke();
  const bx = diff.x + r * 0.72;
  const by = diff.y - r * 0.72;
  ctx.fillStyle = '#2a7f7f';
  ctx.beginPath();
  ctx.arc(bx, by, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fffdf6';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(bx - 6, by);
  ctx.lineTo(bx - 1.5, by + 5);
  ctx.lineTo(bx + 6.5, by - 5);
  ctx.stroke();
  ctx.restore();
}

function drawHintRing(ctx, diff, now) {
  const t = (now % 900) / 900;
  ctx.save();
  ctx.strokeStyle = `rgba(233,196,106,${1 - t})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(diff.x, diff.y, diff.r + t * 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200,85,61,0.85)';
  ctx.setLineDash([8, 7]);
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(diff.x, diff.y, diff.r + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCursorRing(ctx) {
  if (!state.cursor.visible) return;
  const { x, y } = state.cursor;
  ctx.save();
  ctx.strokeStyle = 'rgba(34,48,60,0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(34,48,60,0.9)';
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLens(ctx, sourceCanvas) {
  if (!state.lens || state.pointer.side === null) return;
  const { x, y } = state.pointer;
  const R = 92;
  const zoom = 2.1;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  ctx.drawImage(
    sourceCanvas,
    x - R / zoom, y - R / zoom, (R * 2) / zoom, (R * 2) / zoom,
    x - R, y - R, R * 2, R * 2,
  );
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = '#22303c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#e9c46a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, R - 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#22303c';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + R * 0.72, y + R * 0.72);
  ctx.lineTo(x + R * 1.12, y + R * 1.12);
  ctx.stroke();
  ctx.restore();
}

function drawRipples(ctx, now) {
  state.ripples = state.ripples.filter((r) => now - r.at < 550);
  for (const ripple of state.ripples) {
    const t = (now - ripple.at) / 550;
    ctx.save();
    ctx.strokeStyle = ripple.good
      ? `rgba(42,127,127,${1 - t})`
      : `rgba(200,85,61,${1 - t})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, 12 + t * 44, 0, Math.PI * 2);
    ctx.stroke();
    if (!ripple.good) {
      ctx.lineCap = 'round';
      const s = 11;
      ctx.beginPath();
      ctx.moveTo(ripple.x - s, ripple.y - s);
      ctx.lineTo(ripple.x + s, ripple.y + s);
      ctx.moveTo(ripple.x + s, ripple.y - s);
      ctx.lineTo(ripple.x - s, ripple.y + s);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawConfetti(ctx, now) {
  state.confetti = state.confetti.filter((c) => now - c.at < 2600);
  const colours = ['#c8553d', '#e9c46a', '#2a7f7f', '#a44a6b', '#5b7fb8'];
  for (const c of state.confetti) {
    const t = (now - c.at) / 1000;
    const x = c.x + c.vx * t;
    const y = c.y + c.vy * t + 190 * t * t;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(c.rot + t * c.spin);
    ctx.fillStyle = colours[c.colour % colours.length];
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
}

const offscreen = document.createElement('canvas');
offscreen.width = SCENE_W;
offscreen.height = SCENE_H;
const offCtx = offscreen.getContext('2d');

function render(now = performance.now()) {
  if (!state.deal) return;
  const pulse = Math.sin(now / 320) * 0.5 + 0.5;
  for (const [ctx, objects, side] of [
    [ctxL, state.deal.objects, 'left'],
    [ctxR, state.deal.twin, 'right'],
  ]) {
    // Paint to an offscreen first so the lens can sample the finished
    // picture instead of copying the canvas onto itself.
    drawScene(offCtx, state.deal.theme, objects);
    for (const diff of state.deal.differences) {
      if (state.found.has(diff.id)) drawMarker(offCtx, diff, pulse);
    }
    if (state.hintDiff && now < state.hintUntil && !state.found.has(state.hintDiff.id)) {
      drawHintRing(offCtx, state.hintDiff, now);
    }
    drawRipples(offCtx, now);
    ctx.clearRect(0, 0, SCENE_W, SCENE_H);
    ctx.drawImage(offscreen, 0, 0);
    if (state.cursor.side === side) drawCursorRing(ctx);
    if (state.pointer.side === side) drawLens(ctx, offscreen);
    drawConfetti(ctx, now);
  }
}

let rafId = null;
function animationLoop(now) {
  render(now);
  if (state.screen === 'playing' || state.confetti.length > 0) {
    rafId = requestAnimationFrame(animationLoop);
  } else {
    rafId = null;
  }
}
function ensureAnimation() {
  if (rafId === null) rafId = requestAnimationFrame(animationLoop);
}

// ------------------------------------------------------------------- flow

function startLevel(levelIndex, seed) {
  state.levelIndex = levelIndex;
  state.seed = seed;
  state.deal = dealLevel(levelIndex, seed);
  state.found = new Set();
  state.mistakes = 0;
  state.hintsUsed = 0;
  state.elapsedMs = 0;
  state.startedAt = Date.now();
  state.hintDiff = null;
  state.hintReadyAt = 0;
  state.ripples = [];
  state.confetti = [];
  state.screen = 'playing';
  overlay.className = '';
  overlay.innerHTML = '';
  clearInterval(state.timerId);
  state.timerId = setInterval(() => {
    if (state.screen !== 'playing') return;
    state.elapsedMs = Date.now() - state.startedAt;
    refreshHud();
  }, 250);
  setMessage(`Find ${state.deal.differences.length} differences. Click either postcard, or use arrow keys + Enter.`);
  refreshHud();
  render();
  ensureAnimation();
}

function finishLevel() {
  state.screen = 'clear';
  state.elapsedMs = Date.now() - state.startedAt;
  clearInterval(state.timerId);
  state.lastScore = currentScore();
  const stars = starRating();
  const key = THEMES[state.levelIndex].id;
  const prev = progress[key] || { stars: 0, best: 0 };
  progress[key] = {
    stars: Math.max(prev.stars, stars),
    best: Math.max(prev.best, state.lastScore),
  };
  store.save(progress);
  sfx.clear();
  const now = performance.now();
  for (let i = 0; i < 90; i++) {
    state.confetti.push({
      x: Math.random() * SCENE_W,
      y: -20 - Math.random() * 120,
      vx: (Math.random() - 0.5) * 70,
      vy: 40 + Math.random() * 90,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 9,
      colour: i,
      at: now + Math.random() * 500,
    });
  }
  render();
  ensureAnimation();
  setTimeout(() => showClear(stars), SHOT ? 0 : 1100);
}

function markAt(x, y) {
  if (state.screen !== 'playing') return;
  const now = performance.now();
  const hit = state.deal.differences.find(
    (d) => !state.found.has(d.id) && Math.hypot(d.x - x, d.y - y) <= d.r,
  );
  if (hit) {
    state.found.add(hit.id);
    state.ripples.push({ x: hit.x, y: hit.y, at: now, good: true });
    sfx.found();
    const left = state.deal.differences.length - state.found.size;
    setMessage(
      left === 0
        ? 'That was the last one. Postcard complete!'
        : `Found it — ${hit.label}. ${left} to go.`,
      'good',
    );
    refreshHud();
    render();
    if (left === 0) finishLevel();
  } else {
    const already = state.deal.differences.some(
      (d) => state.found.has(d.id) && Math.hypot(d.x - x, d.y - y) <= d.r,
    );
    if (already) {
      setMessage('That one is already marked. Keep hunting.');
      return;
    }
    state.mistakes += 1;
    state.ripples.push({ x, y, at: now, good: false });
    sfx.wrong();
    setMessage('No difference there — that costs 60 points.', 'bad');
    refreshHud();
    render();
  }
}

function useHint() {
  if (state.screen !== 'playing' || Date.now() < state.hintReadyAt) return;
  const remaining = state.deal.differences.filter((d) => !state.found.has(d.id));
  if (remaining.length === 0) return;
  state.hintDiff = remaining[Math.floor(Math.random() * remaining.length)];
  state.hintUntil = performance.now() + 2600;
  state.hintReadyAt = Date.now() + 12000;
  state.hintsUsed += 1;
  sfx.hint();
  setMessage(`Hint: look for where ${state.hintDiff.label} (−120 points).`);
  refreshHud();
  ensureAnimation();
  setTimeout(refreshHud, 12100);
}

// ----------------------------------------------------------------- screens

function showOverlay(html) {
  overlay.innerHTML = html;
  overlay.className = 'show';
}

function showTitle() {
  state.screen = 'title';
  clearInterval(state.timerId);
  if (!state.deal) {
    state.deal = dealLevel(0, hashSeed('title-postcard'));
    render();
  }
  showOverlay(`
    <div class="card">
      <h2>Twin Postcards</h2>
      <p class="tagline">Two postcards of the same place, dealt from a seed — but the twin
      has quietly changed. Five scenes, five to nine differences each, every one
      generated and provable. Spot them all.</p>
      <div class="how">
        <div class="how-item"><strong>Click either card</strong>Markers ring the difference on both postcards, with a counter of how many remain.</div>
        <div class="how-item"><strong>Keyboard + lens</strong>Arrow keys move the ring, Enter marks. Press Z for a magnifying lens, H for a hint.</div>
        <div class="how-item"><strong>Score</strong>250 per find, minus mistakes, hints and time. Replay any scene with a fresh seed.</div>
      </div>
      <div class="row">
        <button class="primary" id="ov-play" type="button">Play Harbour Dawn</button>
        <button id="ov-levels" type="button">Choose a scene</button>
      </div>
    </div>`);
  $('ov-play').addEventListener('click', () => { sfx.click(); startLevel(0, freshSeed(0)); });
  $('ov-levels').addEventListener('click', () => { sfx.click(); showLevels(); });
  refreshHud();
}

function showLevels() {
  state.screen = 'levels';
  clearInterval(state.timerId);
  const cards = THEMES.map((theme, i) => {
    const p = progress[theme.id];
    const stars = p ? '★'.repeat(p.stars) + '☆'.repeat(3 - p.stars) : '☆☆☆';
    const best = p && p.best ? `<span class="lvl-best">Best ${p.best}</span>` : '<span class="lvl-best">&nbsp;</span>';
    return `<button class="level-card" data-level="${i}" type="button">
      <span class="lvl-num">Scene ${i + 1}</span>
      <span class="lvl-name">${theme.name}</span>
      <span class="lvl-meta">${theme.diffs} differences</span>
      <span class="lvl-stars">${stars}</span>${best}
    </button>`;
  }).join('');
  showOverlay(`
    <div class="card">
      <h2>Choose a postcard</h2>
      <p class="tagline">Every scene is dealt fresh from a seed, so the differences
      move each time you play. Later scenes hide more, smaller changes.</p>
      <div class="level-grid">${cards}</div>
      <div class="row"><button id="ov-back" type="button">Back</button></div>
    </div>`);
  overlay.querySelectorAll('[data-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.click();
      const i = Number(btn.dataset.level);
      startLevel(i, freshSeed(i));
    });
  });
  $('ov-back').addEventListener('click', () => { sfx.click(); showTitle(); });
}

function showClear(stars) {
  const theme = THEMES[state.levelIndex];
  const next = state.levelIndex + 1;
  const starHtml = '★'.repeat(stars) + `<span class="dim">${'★'.repeat(3 - stars)}</span>`;
  showOverlay(`
    <div class="card">
      <h2>${theme.name} — complete!</h2>
      <div class="big-stars">${starHtml}</div>
      <p class="tagline">All ${state.deal.differences.length} differences found.
      ${next < THEMES.length ? `Next postcard: ${THEMES[next].name}, with ${THEMES[next].diffs} differences.` : 'That was the last postcard — replay any scene with a new seed.'}</p>
      <div class="clear-stats">
        <div class="stat"><span class="stat-label">Score</span><span class="stat-value">${state.lastScore}</span></div>
        <div class="stat"><span class="stat-label">Time</span><span class="stat-value">${formatTime(state.elapsedMs)}</span></div>
        <div class="stat"><span class="stat-label">Mistakes</span><span class="stat-value">${state.mistakes}</span></div>
        <div class="stat"><span class="stat-label">Hints</span><span class="stat-value">${state.hintsUsed}</span></div>
        <div class="stat"><span class="stat-label">Accuracy</span><span class="stat-value">${Math.round((state.found.size / Math.max(1, state.found.size + state.mistakes)) * 100)}%</span></div>
      </div>
      <div class="row">
        ${next < THEMES.length ? `<button class="primary" id="ov-next" type="button">Next: ${THEMES[next].name}</button>` : ''}
        <button id="ov-replay" type="button">Replay, new seed</button>
        <button id="ov-levels2" type="button">All scenes</button>
      </div>
    </div>`);
  if (next < THEMES.length) {
    $('ov-next').addEventListener('click', () => { sfx.click(); startLevel(next, freshSeed(next)); });
  }
  $('ov-replay').addEventListener('click', () => { sfx.click(); startLevel(state.levelIndex, freshSeed(state.levelIndex)); });
  $('ov-levels2').addEventListener('click', () => { sfx.click(); showLevels(); });
  refreshHud();
}

function freshSeed(levelIndex) {
  return hashSeed(`${THEMES[levelIndex].id}-${Date.now()}-${Math.random()}`);
}

// ------------------------------------------------------------------- input

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * SCENE_W,
    y: ((event.clientY - rect.top) / rect.height) * SCENE_H,
  };
}

for (const [canvas, side] of [[canvasL, 'left'], [canvasR, 'right']]) {
  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPoint(canvas, event);
    state.cursor = { ...p, side, visible: false };
    markAt(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(canvas, event);
    state.pointer = { ...p, side };
    if (state.lens) render();
  });
  canvas.addEventListener('pointerleave', () => {
    state.pointer.side = null;
    if (state.lens) render();
  });
}

$('btn-hint').addEventListener('click', useHint);
$('btn-menu').addEventListener('click', () => { sfx.click(); showLevels(); });
$('btn-zoom').addEventListener('click', toggleLens);
$('btn-sound').addEventListener('click', toggleSound);

function toggleLens() {
  state.lens = !state.lens;
  $('btn-zoom').setAttribute('aria-pressed', String(state.lens));
  setMessage(state.lens ? 'Lens on — hover a postcard to magnify it.' : 'Lens off.');
  render();
}

function toggleSound() {
  state.sound = !state.sound;
  $('btn-sound').setAttribute('aria-pressed', String(state.sound));
  if (state.sound) sfx.click();
}

document.addEventListener('keydown', (event) => {
  const step = event.shiftKey ? 42 : 16;
  const move = (dx, dy) => {
    state.cursor.visible = true;
    state.cursor.x = Math.min(SCENE_W - 8, Math.max(8, state.cursor.x + dx));
    state.cursor.y = Math.min(SCENE_H - 8, Math.max(8, state.cursor.y + dy));
    render();
    event.preventDefault();
  };
  switch (event.key) {
    case 'ArrowLeft': move(-step, 0); break;
    case 'ArrowRight': move(step, 0); break;
    case 'ArrowUp': move(0, -step); break;
    case 'ArrowDown': move(0, step); break;
    case 'Enter':
    case ' ':
      if (state.screen === 'playing' && state.cursor.visible) {
        markAt(state.cursor.x, state.cursor.y);
        event.preventDefault();
      }
      break;
    case 'Tab':
      state.cursor.side = state.cursor.side === 'left' ? 'right' : 'left';
      state.cursor.visible = true;
      render();
      event.preventDefault();
      break;
    case 'h': case 'H': useHint(); break;
    case 'z': case 'Z': toggleLens(); break;
    case 'm': case 'M': toggleSound(); break;
    case 'Escape': showLevels(); break;
    default: break;
  }
});

// ------------------------------------------------------- screenshot staging
// ?shot=cover|zoom|clear|levels deals a fixed seed and stages the exact
// state each entry screenshot shows, so screenshots are real renders of
// the game's own code in a real game state.

function stageShot() {
  if (SHOT === 'cover') {
    startLevel(1, SHOT_SEED);
    clearInterval(state.timerId);
    state.elapsedMs = 74000;
    for (const diff of state.deal.differences.slice(0, 3)) state.found.add(diff.id);
    setMessage('Found it — a colour changed. 3 to go.', 'good');
    refreshHud();
    render();
  } else if (SHOT === 'zoom') {
    startLevel(4, SHOT_SEED);
    clearInterval(state.timerId);
    state.elapsedMs = 132000;
    state.mistakes = 1;
    for (const diff of state.deal.differences.slice(0, 5)) state.found.add(diff.id);
    state.lens = true;
    $('btn-zoom').setAttribute('aria-pressed', 'true');
    const target = state.deal.differences[5];
    state.pointer = { x: target.x, y: target.y, side: 'right' };
    setMessage('Lens on — hover a postcard to magnify it.');
    refreshHud();
    render();
  } else if (SHOT === 'clear') {
    startLevel(2, SHOT_SEED);
    clearInterval(state.timerId);
    state.elapsedMs = 118000;
    state.mistakes = 1;
    for (const diff of state.deal.differences) state.found.add(diff.id);
    state.screen = 'clear';
    state.lastScore = currentScore();
    refreshHud();
    render();
    showClear(3);
  } else if (SHOT === 'levels') {
    state.deal = dealLevel(0, SHOT_SEED);
    render();
    showLevels();
  } else {
    showTitle();
  }
}

stageShot();

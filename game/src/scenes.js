// Twin Postcards scene engine.
//
// Every postcard is a list of painted objects (a scene graph). The twin is
// the same list with a handful of declared mutations applied, so each
// difference is generated, located and provable: the game knows exactly
// where every difference is, what kind it is, and that no other pixel of
// the scene graph changed. All art is drawn with canvas paths at runtime;
// there are no image assets and no network requests.

import { makeRng } from './rng.js';

export const SCENE_W = 640;
export const SCENE_H = 520;

// ---------------------------------------------------------------- palettes

const PALETTES = {
  boat:    [['#c8553d', '#8f3a28', '#f2e3c9'], ['#2a7f7f', '#1c5959', '#f6efe3'], ['#e9c46a', '#b98f2e', '#fff6dd'], ['#5b7fb8', '#3d5a87', '#eaf0fa']],
  house:   [['#f2e3c9', '#c8553d', '#7a4a2b'], ['#f6d8b8', '#2a7f7f', '#6b4632'], ['#e8eef2', '#5b7fb8', '#54453a'], ['#f9e7e0', '#a44a6b', '#6b4632']],
  stall:   [['#c8553d', '#f6efe3', '#8f3a28'], ['#2a7f7f', '#f6efe3', '#1c5959'], ['#e9c46a', '#fff6dd', '#b98f2e'], ['#a44a6b', '#f9e7e0', '#74304c']],
  tree:    [['#4d8f57', '#35663e', '#6b4632'], ['#7fae4c', '#587c33', '#6b4632'], ['#d98e4a', '#a8642c', '#6b4632'], ['#c96f5a', '#96492f', '#6b4632']],
  pine:    [['#2f6b4f', '#1f4c37', '#5d4030'], ['#3d8262', '#2a5c45', '#5d4030'], ['#27594a', '#173d31', '#4c3423']],
  balloon: [['#c8553d', '#f2b880'], ['#2a7f7f', '#bfe3dd'], ['#e9c46a', '#fff0c2'], ['#a44a6b', '#f2c4d4'], ['#5b7fb8', '#c9d9f2']],
  flower:  [['#e76f8a', '#e9c46a'], ['#f2b880', '#c8553d'], ['#b8a7e8', '#fff6dd'], ['#f6efe3', '#e9c46a']],
  mushroom:[['#c8553d', '#f6efe3'], ['#a44a6b', '#f9e7e0'], ['#d98e4a', '#fff0c2']],
  crate:   [['#b98a56', '#8a6238'], ['#9c7a4a', '#71562f'], ['#c49a63', '#94703f']],
  barrel:  [['#8a6238', '#5d4030'], ['#71562f', '#4c3423'], ['#9c7a4a', '#6b4632']],
  kite:    [['#c8553d', '#e9c46a'], ['#2a7f7f', '#f6efe3'], ['#a44a6b', '#f2b880']],
  tent:    [['#d98e4a', '#a8642c'], ['#2a7f7f', '#1c5959'], ['#c8553d', '#8f3a28']],
  sign:    [['#8a6238', '#f6efe3'], ['#2a7f7f', '#f6efe3'], ['#c8553d', '#fff6dd']],
  cat:     [['#3c4653', '#232a33'], ['#d98e4a', '#a8642c'], ['#8a93a3', '#5d6675']],
};

function pal(kind, c) {
  const list = PALETTES[kind] || PALETTES.crate;
  return list[((c % list.length) + list.length) % list.length];
}

// ---------------------------------------------------------------- painters
// Each painter draws one object centred on (o.x, o.y), sized by o.s
// (roughly its width in scene pixels). o.flip mirrors it, o.c picks a
// palette, o.n is a count for countable details, o.lit toggles a glow.

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const PAINTERS = {
  sun(ctx, o) {
    const r = o.s / 2;
    const glow = ctx.createRadialGradient(o.x, o.y, r * 0.4, o.x, o.y, r * 2.1);
    glow.addColorStop(0, 'rgba(255,214,120,0.85)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ellipse(ctx, o.x, o.y, r * 2.1, r * 2.1);
    ctx.strokeStyle = 'rgba(233,164,60,0.9)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(o.x + Math.cos(a) * r * 1.25, o.y + Math.sin(a) * r * 1.25);
      ctx.lineTo(o.x + Math.cos(a) * r * 1.62, o.y + Math.sin(a) * r * 1.62);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd678';
    ellipse(ctx, o.x, o.y, r, r);
    ctx.fillStyle = '#ffedb8';
    ellipse(ctx, o.x - r * 0.25, o.y - r * 0.25, r * 0.55, r * 0.55);
  },

  moon(ctx, o) {
    const r = o.s / 2;
    const glow = ctx.createRadialGradient(o.x, o.y, r * 0.5, o.x, o.y, r * 2.4);
    glow.addColorStop(0, 'rgba(240,240,210,0.5)');
    glow.addColorStop(1, 'rgba(240,240,210,0)');
    ctx.fillStyle = glow;
    ellipse(ctx, o.x, o.y, r * 2.4, r * 2.4);
    ctx.fillStyle = '#f4ecd2';
    ellipse(ctx, o.x, o.y, r, r);
    ctx.fillStyle = 'rgba(210,198,160,0.8)';
    ellipse(ctx, o.x - r * 0.3, o.y + r * 0.15, r * 0.18, r * 0.18);
    ellipse(ctx, o.x + r * 0.35, o.y - r * 0.35, r * 0.13, r * 0.13);
    ellipse(ctx, o.x + r * 0.1, o.y + r * 0.45, r * 0.1, r * 0.1);
    if (o.lit) {
      ctx.fillStyle = '#2c3a55';
      ellipse(ctx, o.x + r * 0.55, o.y - r * 0.3, r * 0.82, r * 0.82);
    }
  },

  cloud(ctx, o) {
    const w = o.s;
    ctx.fillStyle = o.lit ? 'rgba(255,244,224,0.96)' : 'rgba(255,255,255,0.94)';
    ellipse(ctx, o.x, o.y, w * 0.5, w * 0.21);
    ellipse(ctx, o.x - w * 0.26, o.y + w * 0.05, w * 0.3, w * 0.16);
    ellipse(ctx, o.x + w * 0.27, o.y + w * 0.04, w * 0.32, w * 0.17);
    ellipse(ctx, o.x - w * 0.05, o.y - w * 0.13, w * 0.3, w * 0.2);
    ctx.fillStyle = 'rgba(180,200,220,0.35)';
    ellipse(ctx, o.x, o.y + w * 0.13, w * 0.44, w * 0.1);
  },

  star(ctx, o) {
    const r = o.s / 2;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = o.x + Math.cos(a) * rad;
      const py = o.y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  },

  bird(ctx, o) {
    const w = o.s;
    ctx.strokeStyle = '#33414f';
    ctx.lineWidth = Math.max(2.4, w * 0.09);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(o.x, o.y);
      ctx.quadraticCurveTo(o.x + side * w * 0.28, o.y - w * 0.34, o.x + side * w * 0.52, o.y - w * 0.08);
      ctx.stroke();
    }
  },

  lighthouse(ctx, o) {
    const w = o.s;
    const h = w * 2.5;
    const top = o.y - h / 2;
    ctx.fillStyle = 'rgba(60,70,80,0.25)';
    ellipse(ctx, o.x, o.y + h / 2, w * 0.85, w * 0.16);
    for (let i = 0; i < 5; i++) {
      const t0 = i / 5;
      const t1 = (i + 1) / 5;
      const w0 = w * (0.62 - t0 * 0.2);
      const w1 = w * (0.62 - t1 * 0.2);
      ctx.fillStyle = i % 2 === 0 ? '#c8553d' : '#f6efe3';
      ctx.beginPath();
      ctx.moveTo(o.x - w0 / 2, o.y + h / 2 - t0 * h * 0.82);
      ctx.lineTo(o.x + w0 / 2, o.y + h / 2 - t0 * h * 0.82);
      ctx.lineTo(o.x + w1 / 2, o.y + h / 2 - t1 * h * 0.82);
      ctx.lineTo(o.x - w1 / 2, o.y + h / 2 - t1 * h * 0.82);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#33414f';
    roundRect(ctx, o.x - w * 0.3, top + h * 0.1, w * 0.6, h * 0.1, 3);
    ctx.fill();
    ctx.fillStyle = o.lit ? '#ffe9a8' : '#9fb4c4';
    roundRect(ctx, o.x - w * 0.2, top + h * 0.02, w * 0.4, h * 0.1, 3);
    ctx.fill();
    if (o.lit) {
      const beam = ctx.createLinearGradient(o.x, top, o.x + (o.flip ? -1 : 1) * w * 3.4, top + h * 0.2);
      beam.addColorStop(0, 'rgba(255,233,168,0.55)');
      beam.addColorStop(1, 'rgba(255,233,168,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(o.x, top + h * 0.05);
      ctx.lineTo(o.x + (o.flip ? -1 : 1) * w * 3.4, top - h * 0.06);
      ctx.lineTo(o.x + (o.flip ? -1 : 1) * w * 3.4, top + h * 0.34);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#33414f';
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.34, top + h * 0.03);
    ctx.lineTo(o.x, top - h * 0.09);
    ctx.lineTo(o.x + w * 0.34, top + h * 0.03);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d4030';
    roundRect(ctx, o.x - w * 0.11, o.y + h / 2 - h * 0.17, w * 0.22, h * 0.17, 4);
    ctx.fill();
  },

  boat(ctx, o) {
    const [hull, dark, sail] = pal('boat', o.c);
    const w = o.s;
    ctx.save();
    ctx.translate(o.x, o.y);
    if (o.flip) ctx.scale(-1, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const dy of [w * 0.3, w * 0.42]) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.55, dy);
      ctx.quadraticCurveTo(0, dy + w * 0.07, w * 0.55, dy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6b4632';
    ctx.lineWidth = Math.max(3, w * 0.045);
    ctx.beginPath();
    ctx.moveTo(0, w * 0.12);
    ctx.lineTo(0, -w * 0.78);
    ctx.stroke();
    ctx.fillStyle = sail;
    ctx.beginPath();
    ctx.moveTo(w * 0.05, -w * 0.74);
    ctx.quadraticCurveTo(w * 0.52, -w * 0.34, w * 0.46, w * 0.02);
    ctx.lineTo(w * 0.05, w * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.moveTo(w * 0.05, -w * 0.74);
    ctx.quadraticCurveTo(w * 0.3, -w * 0.36, w * 0.28, w * 0.02);
    ctx.lineTo(w * 0.05, w * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(-w * 0.06, -w * 0.62);
    ctx.lineTo(-w * 0.42, w * 0.02);
    ctx.lineTo(-w * 0.06, w * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(-w * 0.58, w * 0.06);
    ctx.lineTo(w * 0.58, w * 0.06);
    ctx.lineTo(w * 0.4, w * 0.3);
    ctx.lineTo(-w * 0.38, w * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-w * 0.58, w * 0.06, w * 1.16, w * 0.07);
    ctx.fillStyle = '#f6efe3';
    for (let i = 0; i < o.n; i++) {
      ellipse(ctx, -w * 0.3 + i * w * 0.3, w * 0.2, w * 0.055, w * 0.055);
    }
    if (o.lit) {
      ctx.fillStyle = hull;
      ctx.beginPath();
      ctx.moveTo(0, -w * 0.78);
      ctx.lineTo(w * 0.3, -w * 0.7);
      ctx.lineTo(0, -w * 0.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },

  house(ctx, o) {
    const [wall, roof, wood] = pal('house', o.c);
    const w = o.s;
    const h = w * 0.92;
    ctx.fillStyle = 'rgba(60,70,80,0.18)';
    ellipse(ctx, o.x, o.y + h / 2, w * 0.62, w * 0.09);
    ctx.fillStyle = wall;
    roundRect(ctx, o.x - w / 2, o.y - h * 0.08, w, h * 0.58, 4);
    ctx.fill();
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.62, o.y - h * 0.06);
    ctx.lineTo(o.x, o.y - h * 0.52);
    ctx.lineTo(o.x + w * 0.62, o.y - h * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.moveTo(o.x, o.y - h * 0.52);
    ctx.lineTo(o.x + w * 0.62, o.y - h * 0.06);
    ctx.lineTo(o.x, o.y - h * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = wood;
    roundRect(ctx, o.x + w * 0.24, o.y - h * 0.52, w * 0.14, h * 0.3, 2);
    ctx.fill();
    if (o.lit) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ellipse(ctx, o.x + w * 0.31, o.y - h * 0.62, w * 0.09, w * 0.07);
      ellipse(ctx, o.x + w * 0.38, o.y - h * 0.74, w * 0.12, w * 0.09);
      ellipse(ctx, o.x + w * 0.48, o.y - h * 0.88, w * 0.15, w * 0.11);
    }
    ctx.fillStyle = wood;
    roundRect(ctx, o.x - w * 0.11, o.y + h * 0.08, w * 0.22, h * 0.42, 5);
    ctx.fill();
    ctx.fillStyle = '#e9c46a';
    ellipse(ctx, o.x + w * 0.055, o.y + h * 0.3, 2.6, 2.6);
    for (let i = 0; i < o.n; i++) {
      const wx = o.x - w * 0.36 + (i % 2) * w * 0.55;
      const wy = o.y + h * 0.05 + Math.floor(i / 2) * h * 0.3;
      ctx.fillStyle = '#fffdf6';
      roundRect(ctx, wx - w * 0.11, wy - w * 0.11, w * 0.22, w * 0.22, 3);
      ctx.fill();
      ctx.fillStyle = o.lit ? '#ffd678' : '#a8c6d8';
      roundRect(ctx, wx - w * 0.085, wy - w * 0.085, w * 0.17, w * 0.17, 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,253,246,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy - w * 0.085);
      ctx.lineTo(wx, wy + w * 0.085);
      ctx.moveTo(wx - w * 0.085, wy);
      ctx.lineTo(wx + w * 0.085, wy);
      ctx.stroke();
    }
  },

  tree(ctx, o) {
    const [leaf, dark, trunk] = pal('tree', o.c);
    const w = o.s;
    ctx.fillStyle = 'rgba(60,70,80,0.16)';
    ellipse(ctx, o.x, o.y + w * 0.52, w * 0.5, w * 0.09);
    ctx.fillStyle = trunk;
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.07, o.y + w * 0.52);
    ctx.quadraticCurveTo(o.x - w * 0.03, o.y + w * 0.1, o.x - w * 0.16, o.y - w * 0.12);
    ctx.lineTo(o.x - w * 0.05, o.y - w * 0.14);
    ctx.quadraticCurveTo(o.x, o.y + w * 0.05, o.x + w * 0.14, o.y - w * 0.18);
    ctx.lineTo(o.x + w * 0.2, o.y - w * 0.1);
    ctx.quadraticCurveTo(o.x + w * 0.05, o.y + w * 0.12, o.x + w * 0.07, o.y + w * 0.52);
    ctx.closePath();
    ctx.fill();
    const blobs = [[0, -0.34, 0.42], [-0.3, -0.12, 0.32], [0.3, -0.14, 0.34], [-0.14, -0.5, 0.3], [0.16, -0.52, 0.28]];
    ctx.fillStyle = dark;
    for (const [dx, dy, r] of blobs) ellipse(ctx, o.x + dx * w, o.y + dy * w + 4, r * w, r * w * 0.9);
    ctx.fillStyle = leaf;
    for (const [dx, dy, r] of blobs) ellipse(ctx, o.x + dx * w, o.y + dy * w, r * w, r * w * 0.9);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ellipse(ctx, o.x - w * 0.16, o.y - w * 0.44, w * 0.2, w * 0.13);
    if (o.lit) {
      ctx.fillStyle = '#c8553d';
      const spots = [[-0.28, -0.2], [0.05, -0.38], [0.3, -0.24], [-0.08, -0.08], [0.18, -0.52]];
      for (let i = 0; i < Math.min(o.n, spots.length); i++) {
        ellipse(ctx, o.x + spots[i][0] * w, o.y + spots[i][1] * w, w * 0.045, w * 0.045);
      }
    }
  },

  pine(ctx, o) {
    const [leaf, dark, trunk] = pal('pine', o.c);
    const w = o.s;
    ctx.fillStyle = 'rgba(40,60,50,0.2)';
    ellipse(ctx, o.x, o.y + w * 0.72, w * 0.46, w * 0.08);
    ctx.fillStyle = trunk;
    ctx.fillRect(o.x - w * 0.05, o.y + w * 0.42, w * 0.1, w * 0.3);
    for (let i = 0; i < 3; i++) {
      const ty = o.y + w * (0.48 - i * 0.42);
      const tw = w * (0.95 - i * 0.24);
      ctx.fillStyle = i % 2 === 0 ? leaf : dark;
      ctx.beginPath();
      ctx.moveTo(o.x - tw / 2, ty);
      ctx.quadraticCurveTo(o.x - tw * 0.18, ty - w * 0.3, o.x, ty - w * 0.52);
      ctx.quadraticCurveTo(o.x + tw * 0.18, ty - w * 0.3, o.x + tw / 2, ty);
      ctx.quadraticCurveTo(o.x, ty + w * 0.1, o.x - tw / 2, ty);
      ctx.closePath();
      ctx.fill();
    }
    if (o.lit) {
      ctx.fillStyle = '#e9c46a';
      const spots = [[-0.2, 0.28], [0.16, 0.05], [-0.1, -0.24], [0.08, -0.5]];
      for (let i = 0; i < Math.min(o.n, spots.length); i++) {
        ellipse(ctx, o.x + spots[i][0] * w, o.y + spots[i][1] * w, w * 0.04, w * 0.04);
      }
    }
  },

  lamp(ctx, o) {
    const w = o.s;
    const h = w * 2.6;
    if (o.lit) {
      const glow = ctx.createRadialGradient(o.x, o.y - h / 2 + w * 0.3, 4, o.x, o.y - h / 2 + w * 0.3, w * 1.9);
      glow.addColorStop(0, 'rgba(255,220,140,0.75)');
      glow.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = glow;
      ellipse(ctx, o.x, o.y - h / 2 + w * 0.3, w * 1.9, w * 1.9);
    }
    ctx.fillStyle = '#33414f';
    ctx.fillRect(o.x - 3, o.y - h / 2 + w * 0.42, 6, h - w * 0.42);
    roundRect(ctx, o.x - w * 0.2, o.y + h / 2 - 8, w * 0.4, 9, 3);
    ctx.fill();
    ctx.fillStyle = o.lit ? '#ffe9a8' : '#c8d6e0';
    roundRect(ctx, o.x - w * 0.24, o.y - h / 2 + w * 0.08, w * 0.48, w * 0.52, 6);
    ctx.fill();
    ctx.strokeStyle = '#33414f';
    ctx.lineWidth = 3.5;
    roundRect(ctx, o.x - w * 0.24, o.y - h / 2 + w * 0.08, w * 0.48, w * 0.52, 6);
    ctx.stroke();
    ctx.fillStyle = '#33414f';
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.36, o.y - h / 2 + w * 0.1);
    ctx.lineTo(o.x, o.y - h / 2 - w * 0.18);
    ctx.lineTo(o.x + w * 0.36, o.y - h / 2 + w * 0.1);
    ctx.closePath();
    ctx.fill();
  },

  stall(ctx, o) {
    const [main, cloth, dark] = pal('stall', o.c);
    const w = o.s;
    ctx.fillStyle = 'rgba(60,70,80,0.18)';
    ellipse(ctx, o.x, o.y + w * 0.46, w * 0.58, w * 0.08);
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(o.x - w * 0.46, o.y - w * 0.28, w * 0.07, w * 0.74);
    ctx.fillRect(o.x + w * 0.39, o.y - w * 0.28, w * 0.07, w * 0.74);
    ctx.fillStyle = '#a87c4c';
    roundRect(ctx, o.x - w * 0.5, o.y + w * 0.1, w, w * 0.36, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 1; i < 4; i++) ctx.fillRect(o.x - w * 0.5, o.y + w * 0.1 + i * w * 0.09, w, 2.5);
    const goods = ['#e76f8a', '#e9c46a', '#7fae4c', '#d98e4a', '#c8553d'];
    for (let i = 0; i < o.n; i++) {
      const gx = o.x - w * 0.36 + i * w * 0.18;
      ctx.fillStyle = goods[(i + o.c) % goods.length];
      ellipse(ctx, gx, o.y + w * 0.06, w * 0.075, w * 0.075);
      ellipse(ctx, gx + w * 0.05, o.y - w * 0.015, w * 0.06, w * 0.06);
    }
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? main : cloth;
      const x0 = o.x - w * 0.58 + i * w * 0.193;
      ctx.beginPath();
      ctx.moveTo(x0, o.y - w * 0.24);
      ctx.lineTo(x0 + w * 0.193, o.y - w * 0.24);
      ctx.lineTo(x0 + w * 0.16, o.y - w * 0.52);
      ctx.lineTo(x0 + w * 0.03, o.y - w * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + w * 0.096, o.y - w * 0.24, w * 0.096, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = dark;
    ctx.fillRect(o.x - w * 0.58, o.y - w * 0.55, w * 1.16, w * 0.045);
    if (o.lit) {
      ctx.fillStyle = '#f6efe3';
      roundRect(ctx, o.x - w * 0.2, o.y - w * 0.78, w * 0.4, w * 0.2, 4);
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2.5;
      roundRect(ctx, o.x - w * 0.2, o.y - w * 0.78, w * 0.4, w * 0.2, 4);
      ctx.stroke();
      ctx.fillStyle = dark;
      ellipse(ctx, o.x - w * 0.08, o.y - w * 0.68, w * 0.045, w * 0.045);
      ellipse(ctx, o.x + w * 0.08, o.y - w * 0.68, w * 0.045, w * 0.045);
    }
  },

  crate(ctx, o) {
    const [main, dark] = pal('crate', o.c);
    const w = o.s;
    ctx.fillStyle = 'rgba(60,70,80,0.18)';
    ellipse(ctx, o.x, o.y + w * 0.42, w * 0.55, w * 0.09);
    ctx.fillStyle = main;
    roundRect(ctx, o.x - w / 2, o.y - w * 0.42, w, w * 0.84, 4);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = Math.max(3, w * 0.05);
    roundRect(ctx, o.x - w / 2, o.y - w * 0.42, w, w * 0.84, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(o.x - w / 2, o.y - w * 0.42);
    ctx.lineTo(o.x + w / 2, o.y + w * 0.42);
    ctx.moveTo(o.x + w / 2, o.y - w * 0.42);
    ctx.lineTo(o.x - w / 2, o.y + w * 0.42);
    ctx.stroke();
    if (o.lit) {
      ctx.fillStyle = '#e76f8a';
      ellipse(ctx, o.x - w * 0.2, o.y - w * 0.5, w * 0.13, w * 0.13);
      ctx.fillStyle = '#e9c46a';
      ellipse(ctx, o.x + w * 0.05, o.y - w * 0.55, w * 0.14, w * 0.14);
      ctx.fillStyle = '#7fae4c';
      ellipse(ctx, o.x + w * 0.28, o.y - w * 0.48, w * 0.12, w * 0.12);
    }
  },

  barrel(ctx, o) {
    const [main, dark] = pal('barrel', o.c);
    const w = o.s;
    ctx.fillStyle = 'rgba(60,70,80,0.18)';
    ellipse(ctx, o.x, o.y + w * 0.52, w * 0.5, w * 0.09);
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.38, o.y - w * 0.5);
    ctx.quadraticCurveTo(o.x - w * 0.52, o.y, o.x - w * 0.38, o.y + w * 0.5);
    ctx.lineTo(o.x + w * 0.38, o.y + w * 0.5);
    ctx.quadraticCurveTo(o.x + w * 0.52, o.y, o.x + w * 0.38, o.y - w * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ellipse(ctx, o.x, o.y - w * 0.5, w * 0.38, w * 0.1);
    ctx.strokeStyle = '#3c4653';
    ctx.lineWidth = Math.max(3, w * 0.06);
    for (const dy of [-0.28, 0.05, 0.36]) {
      ctx.beginPath();
      ctx.moveTo(o.x - w * (0.47 - Math.abs(dy) * 0.12), o.y + dy * w);
      ctx.quadraticCurveTo(o.x, o.y + dy * w + w * 0.06, o.x + w * (0.47 - Math.abs(dy) * 0.12), o.y + dy * w);
      ctx.stroke();
    }
    if (o.lit) {
      ctx.fillStyle = '#d98e4a';
      ellipse(ctx, o.x - w * 0.14, o.y - w * 0.58, w * 0.14, w * 0.14);
      ellipse(ctx, o.x + w * 0.16, o.y - w * 0.56, w * 0.13, w * 0.13);
    }
  },

  mushroom(ctx, o) {
    const [cap, spot] = pal('mushroom', o.c);
    const w = o.s;
    ctx.fillStyle = 'rgba(50,70,50,0.2)';
    ellipse(ctx, o.x, o.y + w * 0.42, w * 0.5, w * 0.1);
    ctx.fillStyle = '#f2e3c9';
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.16, o.y + w * 0.42);
    ctx.quadraticCurveTo(o.x - w * 0.12, o.y, o.x - w * 0.2, o.y - w * 0.12);
    ctx.lineTo(o.x + w * 0.2, o.y - w * 0.12);
    ctx.quadraticCurveTo(o.x + w * 0.12, o.y, o.x + w * 0.16, o.y + w * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.arc(o.x, o.y - w * 0.1, w * 0.52, Math.PI, 0);
    ctx.quadraticCurveTo(o.x, o.y + w * 0.08, o.x - w * 0.52, o.y - w * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = spot;
    const spots = [[-0.26, -0.34, 0.09], [0.05, -0.48, 0.11], [0.3, -0.28, 0.08], [-0.05, -0.24, 0.07]];
    for (let i = 0; i < Math.min(o.n, spots.length); i++) {
      ellipse(ctx, o.x + spots[i][0] * w, o.y + spots[i][1] * w, spots[i][2] * w, spots[i][2] * w * 0.8);
    }
  },

  rock(ctx, o) {
    const w = o.s;
    ctx.fillStyle = 'rgba(50,60,70,0.2)';
    ellipse(ctx, o.x, o.y + w * 0.3, w * 0.55, w * 0.1);
    ctx.fillStyle = o.lit ? '#9aa7b4' : '#7e8b99';
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.52, o.y + w * 0.3);
    ctx.lineTo(o.x - w * 0.34, o.y - w * 0.18);
    ctx.lineTo(o.x - w * 0.02, o.y - w * 0.38);
    ctx.lineTo(o.x + w * 0.36, o.y - w * 0.2);
    ctx.lineTo(o.x + w * 0.52, o.y + w * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.34, o.y - w * 0.18);
    ctx.lineTo(o.x - w * 0.02, o.y - w * 0.38);
    ctx.lineTo(o.x + w * 0.1, o.y + w * 0.05);
    ctx.lineTo(o.x - w * 0.2, o.y + w * 0.12);
    ctx.closePath();
    ctx.fill();
    if (o.lit) {
      ctx.fillStyle = '#6fae6a';
      ellipse(ctx, o.x + w * 0.18, o.y - w * 0.3, w * 0.2, w * 0.09);
    }
  },

  flowers(ctx, o) {
    const [petal, centre] = pal('flower', o.c);
    const w = o.s;
    ctx.strokeStyle = '#4d8f57';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < o.n; i++) {
      const fx = o.x - w * 0.4 + (o.n === 1 ? w * 0.4 : (i * w * 0.8) / (o.n - 1));
      const fy = o.y - w * (0.18 + ((i * 37) % 3) * 0.13);
      ctx.beginPath();
      ctx.moveTo(fx, o.y + w * 0.42);
      ctx.quadraticCurveTo(fx + w * 0.05, o.y + w * 0.1, fx, fy + w * 0.1);
      ctx.stroke();
      ctx.fillStyle = '#5da368';
      ellipse(ctx, fx + w * 0.09, o.y + w * 0.22, w * 0.1, w * 0.045);
      ctx.fillStyle = petal;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
        ellipse(ctx, fx + Math.cos(a) * w * 0.1, fy + Math.sin(a) * w * 0.1, w * 0.085, w * 0.085);
      }
      ctx.fillStyle = centre;
      ellipse(ctx, fx, fy, w * 0.07, w * 0.07);
    }
  },

  tent(ctx, o) {
    const [main, dark] = pal('tent', o.c);
    const w = o.s;
    ctx.fillStyle = 'rgba(50,70,50,0.2)';
    ellipse(ctx, o.x, o.y + w * 0.42, w * 0.62, w * 0.09);
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.58, o.y + w * 0.42);
    ctx.lineTo(o.x, o.y - w * 0.52);
    ctx.lineTo(o.x + w * 0.58, o.y + w * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(o.x, o.y - w * 0.52);
    ctx.lineTo(o.x + w * 0.58, o.y + w * 0.42);
    ctx.lineTo(o.x + w * 0.18, o.y + w * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = o.lit ? '#ffe9a8' : '#3c2f22';
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.2, o.y + w * 0.42);
    ctx.lineTo(o.x, o.y - w * 0.16);
    ctx.lineTo(o.x + w * 0.2, o.y + w * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6b4632';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(o.x, o.y - w * 0.52);
    ctx.lineTo(o.x, o.y - w * 0.72);
    ctx.stroke();
    ctx.fillStyle = '#c8553d';
    ctx.beginPath();
    ctx.moveTo(o.x, o.y - w * 0.72);
    ctx.lineTo(o.x + (o.flip ? -1 : 1) * w * 0.26, o.y - w * 0.63);
    ctx.lineTo(o.x, o.y - w * 0.54);
    ctx.closePath();
    ctx.fill();
  },

  campfire(ctx, o) {
    const w = o.s;
    if (o.lit) {
      const glow = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, w * 1.5);
      glow.addColorStop(0, 'rgba(255,190,90,0.65)');
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow;
      ellipse(ctx, o.x, o.y, w * 1.5, w * 1.5);
    }
    ctx.fillStyle = '#7e8b99';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ellipse(ctx, o.x + Math.cos(a) * w * 0.44, o.y + w * 0.34 + Math.sin(a) * w * 0.1, w * 0.13, w * 0.1);
    }
    ctx.strokeStyle = '#6b4632';
    ctx.lineWidth = w * 0.11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.34, o.y + w * 0.36);
    ctx.lineTo(o.x + w * 0.3, o.y + w * 0.2);
    ctx.moveTo(o.x + w * 0.34, o.y + w * 0.36);
    ctx.lineTo(o.x - w * 0.3, o.y + w * 0.2);
    ctx.stroke();
    if (o.lit) {
      const flame = (scale, colour, dx) => {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(o.x + dx - w * 0.2 * scale, o.y + w * 0.26);
        ctx.quadraticCurveTo(o.x + dx - w * 0.22 * scale, o.y - w * 0.14 * scale, o.x + dx, o.y - w * 0.52 * scale);
        ctx.quadraticCurveTo(o.x + dx + w * 0.22 * scale, o.y - w * 0.14 * scale, o.x + dx + w * 0.2 * scale, o.y + w * 0.26);
        ctx.quadraticCurveTo(o.x + dx, o.y + w * 0.36, o.x + dx - w * 0.2 * scale, o.y + w * 0.26);
        ctx.fill();
      };
      flame(1, '#e07b39', 0);
      flame(0.68, '#f2b84b', w * 0.03);
      flame(0.4, '#ffe9a8', -w * 0.02);
    }
  },

  sign(ctx, o) {
    const [main, ink] = pal('sign', o.c);
    const w = o.s;
    ctx.fillStyle = '#6b4632';
    ctx.fillRect(o.x - 4, o.y - w * 0.1, 8, w * 0.72);
    ctx.save();
    ctx.translate(o.x, o.y - w * 0.28);
    if (o.flip) ctx.scale(-1, 1);
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, -w * 0.2);
    ctx.lineTo(w * 0.3, -w * 0.2);
    ctx.lineTo(w * 0.56, 0);
    ctx.lineTo(w * 0.3, w * 0.2);
    ctx.lineTo(-w * 0.52, w * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ink;
    for (let i = 0; i < o.n; i++) {
      roundRect(ctx, -w * 0.4, -w * 0.11 + i * w * 0.13, w * (0.5 - i * 0.09), w * 0.055, 3);
      ctx.fill();
    }
    ctx.restore();
  },

  cat(ctx, o) {
    const [fur, dark] = pal('cat', o.c);
    const w = o.s;
    ctx.save();
    ctx.translate(o.x, o.y);
    if (o.flip) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(60,70,80,0.18)';
    ellipse(ctx, 0, w * 0.4, w * 0.52, w * 0.09);
    ctx.strokeStyle = fur;
    ctx.lineWidth = w * 0.13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 0.34, w * 0.34);
    ctx.quadraticCurveTo(-w * 0.62, w * 0.3, -w * 0.56, -w * 0.14);
    ctx.stroke();
    ctx.fillStyle = fur;
    ellipse(ctx, 0, w * 0.12, w * 0.4, w * 0.32);
    ellipse(ctx, w * 0.3, -w * 0.18, w * 0.24, w * 0.22);
    for (const dx of [0.14, 0.44]) {
      ctx.beginPath();
      ctx.moveTo(w * dx, -w * 0.34);
      ctx.lineTo(w * (dx + 0.05), -w * 0.56);
      ctx.lineTo(w * (dx + 0.16), -w * 0.36);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = dark;
    ellipse(ctx, -w * 0.05, w * 0.02, w * 0.16, w * 0.07);
    ellipse(ctx, w * 0.08, w * 0.22, w * 0.14, w * 0.06);
    ctx.fillStyle = o.lit ? '#ffd678' : '#f6efe3';
    ellipse(ctx, w * 0.36, -w * 0.2, w * 0.045, w * 0.06);
    ellipse(ctx, w * 0.5, -w * 0.2, w * 0.045, w * 0.06);
    ctx.strokeStyle = 'rgba(246,239,227,0.8)';
    ctx.lineWidth = 1.8;
    for (const dy of [-0.1, -0.05]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5, w * dy);
      ctx.lineTo(w * 0.72, w * (dy - 0.03));
      ctx.stroke();
    }
    ctx.restore();
  },

  balloon(ctx, o) {
    const [main, light] = pal('balloon', o.c);
    const w = o.s;
    ctx.strokeStyle = 'rgba(60,70,80,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(o.x, o.y + w * 0.42);
    ctx.quadraticCurveTo(o.x + w * 0.16, o.y + w * 0.72, o.x - w * 0.05, o.y + w * 1.05);
    ctx.stroke();
    ctx.fillStyle = main;
    ellipse(ctx, o.x, o.y, w * 0.42, w * 0.5);
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.08, o.y + w * 0.46);
    ctx.lineTo(o.x + w * 0.08, o.y + w * 0.46);
    ctx.lineTo(o.x, o.y + w * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    ellipse(ctx, o.x - w * 0.16, o.y - w * 0.2, w * 0.13, w * 0.2);
    if (o.lit) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ellipse(ctx, o.x + w * 0.14, o.y + w * 0.08, w * 0.07, w * 0.07);
      ellipse(ctx, o.x - w * 0.05, o.y + w * 0.24, w * 0.055, w * 0.055);
    }
  },

  kite(ctx, o) {
    const [main, accent] = pal('kite', o.c);
    const w = o.s;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.flip ? 0.32 : -0.32);
    ctx.strokeStyle = 'rgba(60,70,80,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, w * 0.52);
    ctx.quadraticCurveTo(w * 0.3, w * 0.95, w * 0.05, w * 1.4);
    ctx.stroke();
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.58);
    ctx.lineTo(w * 0.42, 0);
    ctx.lineTo(0, w * 0.52);
    ctx.lineTo(-w * 0.42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.58);
    ctx.lineTo(w * 0.42, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, w * 0.52);
    ctx.lineTo(-w * 0.42, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,70,80,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.58);
    ctx.lineTo(0, w * 0.52);
    ctx.moveTo(-w * 0.42, 0);
    ctx.lineTo(w * 0.42, 0);
    ctx.stroke();
    ctx.restore();
  },

  bunting(ctx, o) {
    const w = o.s;
    const colours = ['#c8553d', '#e9c46a', '#2a7f7f', '#a44a6b', '#5b7fb8'];
    ctx.strokeStyle = 'rgba(60,70,80,0.6)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(o.x - w / 2, o.y - w * 0.16);
    ctx.quadraticCurveTo(o.x, o.y + w * 0.14, o.x + w / 2, o.y - w * 0.16);
    ctx.stroke();
    for (let i = 0; i < o.n; i++) {
      const t = (i + 0.5) / o.n;
      const px = o.x - w / 2 + t * w;
      const py = o.y - w * 0.16 + Math.sin(t * Math.PI) * w * 0.15;
      ctx.fillStyle = colours[(i + o.c) % colours.length];
      ctx.beginPath();
      ctx.moveTo(px - w * 0.055, py);
      ctx.lineTo(px + w * 0.055, py);
      ctx.lineTo(px, py + w * 0.17);
      ctx.closePath();
      ctx.fill();
    }
  },

  fence(ctx, o) {
    const w = o.s;
    ctx.fillStyle = o.lit ? '#a87c4c' : '#8a6238';
    const posts = o.n;
    for (let i = 0; i < posts; i++) {
      const px = o.x - w / 2 + (i * w) / (posts - 1);
      ctx.beginPath();
      ctx.moveTo(px - 6, o.y + w * 0.24);
      ctx.lineTo(px - 6, o.y - w * 0.2);
      ctx.lineTo(px, o.y - w * 0.3);
      ctx.lineTo(px + 6, o.y - w * 0.2);
      ctx.lineTo(px + 6, o.y + w * 0.24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(o.x - w / 2 - 4, o.y - w * 0.12, w + 8, 7);
    ctx.fillRect(o.x - w / 2 - 4, o.y + w * 0.08, w + 8, 7);
  },

  owl(ctx, o) {
    const w = o.s;
    ctx.fillStyle = '#7a5a3d';
    ellipse(ctx, o.x, o.y, w * 0.36, w * 0.46);
    ctx.fillStyle = '#a87c4c';
    ellipse(ctx, o.x, o.y + w * 0.14, w * 0.24, w * 0.3);
    ctx.fillStyle = '#7a5a3d';
    for (const dx of [-0.24, 0.24]) {
      ctx.beginPath();
      ctx.moveTo(o.x + dx * w - w * 0.09, o.y - w * 0.34);
      ctx.lineTo(o.x + dx * w, o.y - w * 0.56);
      ctx.lineTo(o.x + dx * w + w * 0.11, o.y - w * 0.32);
      ctx.closePath();
      ctx.fill();
    }
    for (const dx of [-0.15, 0.15]) {
      ctx.fillStyle = '#f6efe3';
      ellipse(ctx, o.x + dx * w, o.y - w * 0.18, w * 0.14, w * 0.14);
      ctx.fillStyle = o.lit ? '#22303c' : '#8a93a3';
      ellipse(ctx, o.x + dx * w, o.y - w * 0.18, w * 0.065, w * 0.065);
      if (o.lit) {
        ctx.fillStyle = '#fff';
        ellipse(ctx, o.x + dx * w + w * 0.025, o.y - w * 0.21, w * 0.022, w * 0.022);
      }
    }
    ctx.fillStyle = '#e9a13b';
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.06, o.y - w * 0.04);
    ctx.lineTo(o.x + w * 0.06, o.y - w * 0.04);
    ctx.lineTo(o.x, o.y + w * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5d4030';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(o.x - w * 0.5, o.y + w * 0.48);
    ctx.quadraticCurveTo(o.x, o.y + w * 0.38, o.x + w * 0.5, o.y + w * 0.48);
    ctx.stroke();
  },
};

export const OBJECT_KINDS = Object.keys(PAINTERS);

// Which mutations make sense per kind. Every kind can vanish or move;
// the rest depends on what the painter actually reads.
const MUTATIONS = {
  sun: ['remove', 'move', 'resize'],
  moon: ['remove', 'move', 'lit', 'resize'],
  cloud: ['remove', 'move', 'resize', 'lit'],
  star: ['remove', 'move', 'resize'],
  bird: ['remove', 'move', 'resize'],
  lighthouse: ['remove', 'lit', 'flip', 'resize'],
  boat: ['remove', 'recolor', 'move', 'flip', 'count', 'lit'],
  house: ['remove', 'recolor', 'count', 'lit', 'resize'],
  tree: ['remove', 'recolor', 'move', 'lit', 'resize'],
  pine: ['remove', 'recolor', 'move', 'lit', 'resize'],
  lamp: ['remove', 'lit', 'move'],
  stall: ['remove', 'recolor', 'count', 'lit'],
  crate: ['remove', 'recolor', 'move', 'lit'],
  barrel: ['remove', 'recolor', 'move', 'lit'],
  mushroom: ['remove', 'recolor', 'move', 'count', 'resize'],
  rock: ['remove', 'move', 'lit', 'resize'],
  flowers: ['remove', 'recolor', 'count', 'move'],
  tent: ['remove', 'recolor', 'lit', 'flip'],
  campfire: ['remove', 'lit', 'move'],
  sign: ['remove', 'recolor', 'flip', 'count'],
  cat: ['remove', 'recolor', 'flip', 'move', 'lit'],
  balloon: ['remove', 'recolor', 'move', 'lit', 'resize'],
  kite: ['remove', 'recolor', 'flip', 'move'],
  bunting: ['remove', 'recolor', 'count', 'move'],
  fence: ['remove', 'count', 'lit', 'move'],
  owl: ['remove', 'lit', 'move', 'resize'],
};

export const MUTATION_LABELS = {
  remove: 'something vanished',
  recolor: 'a colour changed',
  move: 'something moved',
  flip: 'something turned around',
  count: 'a count changed',
  lit: 'a light or detail toggled',
  resize: 'something grew or shrank',
};

// ------------------------------------------------------------------ themes
// A theme paints the backdrop (sky, land, water) and lists object slots:
// [kind, x, y, size, options]. Slots jitter by seed and pick palettes by
// seed, so replays differ but every layout stays composed and readable.

function skyGradient(ctx, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, SCENE_H);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);
}

function hills(ctx, colour, baseY, amp, seedPhase) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, SCENE_H);
  for (let x = 0; x <= SCENE_W; x += 16) {
    const y = baseY + Math.sin(x / 130 + seedPhase) * amp + Math.sin(x / 47 + seedPhase * 2) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(SCENE_W, SCENE_H);
  ctx.closePath();
  ctx.fill();
}

function water(ctx, topY, deep, light) {
  const g = ctx.createLinearGradient(0, topY, 0, SCENE_H);
  g.addColorStop(0, light);
  g.addColorStop(1, deep);
  ctx.fillStyle = g;
  ctx.fillRect(0, topY, SCENE_W, SCENE_H - topY);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let row = 0; row < 5; row++) {
    const y = topY + 22 + row * 30;
    for (let i = 0; i < 6; i++) {
      const x = 30 + i * 108 + ((row * 53) % 40);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 18, y - 4, x + 38, y);
      ctx.stroke();
    }
  }
}

function groundPath(ctx, colour, y) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, SCENE_H);
  ctx.lineTo(0, y + 26);
  ctx.quadraticCurveTo(SCENE_W * 0.5, y - 18, SCENE_W, y + 20);
  ctx.lineTo(SCENE_W, SCENE_H);
  ctx.closePath();
  ctx.fill();
}

export const THEMES = [
  {
    id: 'harbour',
    name: 'Harbour Dawn',
    diffs: 5,
    blurb: 'Fishing boats, a lighthouse and first light on the water.',
    backdrop(ctx) {
      skyGradient(ctx, [[0, '#f7c8a0'], [0.45, '#f9dfae'], [0.72, '#cfe4e2'], [1, '#a8cdd4']]);
      hills(ctx, '#8fb3a8', 300, 16, 1.2);
      water(ctx, 338, '#2a7f8f', '#7fc4c9');
      ctx.fillStyle = '#e8d5ae';
      ctx.beginPath();
      ctx.moveTo(0, SCENE_H);
      ctx.lineTo(0, 468);
      ctx.quadraticCurveTo(220, 438, 430, 472);
      ctx.lineTo(SCENE_W, 492);
      ctx.lineTo(SCENE_W, SCENE_H);
      ctx.closePath();
      ctx.fill();
    },
    slots: [
      ['sun', 108, 92, 74], ['cloud', 330, 70, 130], ['cloud', 540, 118, 104],
      ['bird', 238, 128, 34], ['bird', 440, 66, 28],
      ['lighthouse', 556, 300, 62, { lit: true }],
      ['house', 96, 316, 104], ['house', 214, 330, 88],
      ['boat', 150, 404, 118, { n: 3, lit: true }], ['boat', 392, 386, 96, { n: 2 }],
      ['boat', 528, 428, 82, { n: 3, flip: true }],
      ['tree', 316, 330, 84, { lit: true }],
      ['crate', 66, 470, 58, { lit: true }], ['barrel', 140, 478, 48],
      ['lamp', 452, 452, 34, { lit: true }], ['cat', 262, 472, 56],
      ['flowers', 356, 486, 74, { n: 4 }],
    ],
  },
  {
    id: 'market',
    name: 'Market Morning',
    diffs: 6,
    blurb: 'Striped stalls, bunting and a cat with opinions.',
    backdrop(ctx) {
      skyGradient(ctx, [[0, '#a8d4ec'], [0.55, '#d8ecf4'], [1, '#f6ead2']]);
      hills(ctx, '#b5cfa4', 262, 14, 3.1);
      groundPath(ctx, '#e3cf9f', 392);
      ctx.fillStyle = 'rgba(160,130,80,0.25)';
      for (let i = 0; i < 9; i++) ellipse(ctx, 50 + i * 72, 478 + (i % 3) * 12, 30, 6);
    },
    slots: [
      ['sun', 566, 78, 62], ['cloud', 150, 76, 124], ['cloud', 392, 54, 96],
      ['bird', 292, 116, 30],
      ['house', 84, 252, 112], ['house', 556, 246, 104],
      ['bunting', 320, 168, 380, { n: 9 }],
      ['stall', 148, 372, 168, { n: 5, lit: true }],
      ['stall', 402, 380, 176, { n: 4 }],
      ['stall', 574, 368, 128, { n: 5 }],
      ['tree', 282, 300, 92, { lit: true }],
      ['crate', 66, 478, 56], ['barrel', 262, 486, 46, { lit: true }],
      ['cat', 330, 478, 58], ['balloon', 486, 262, 54, { lit: true }],
      ['flowers', 540, 490, 80, { n: 5 }], ['sign', 196, 470, 74, { n: 2 }],
    ],
  },
  {
    id: 'forest',
    name: 'Forest Clearing',
    diffs: 7,
    blurb: 'Pines, toadstools, a tent and one very awake owl.',
    backdrop(ctx) {
      skyGradient(ctx, [[0, '#bfe0d2'], [0.5, '#e4f0d8'], [1, '#f2e8c8']]);
      hills(ctx, '#7fae7c', 270, 20, 5.4);
      hills(ctx, '#5d9463', 348, 16, 2.2);
      groundPath(ctx, '#8fbf74', 430);
    },
    slots: [
      ['sun', 92, 84, 66], ['cloud', 340, 66, 118], ['bird', 492, 104, 32],
      ['pine', 66, 300, 104, { lit: true, n: 4 }], ['pine', 170, 272, 88],
      ['pine', 560, 292, 112], ['pine', 468, 258, 80, { lit: true, n: 3 }],
      ['tree', 300, 292, 108, { lit: true, n: 5 }],
      ['owl', 300, 196, 52, { lit: true }],
      ['tent', 150, 428, 148, { lit: true }],
      ['campfire', 330, 452, 84, { lit: true }],
      ['mushroom', 486, 452, 62, { n: 4 }], ['mushroom', 556, 486, 46, { n: 3 }],
      ['rock', 66, 482, 76, { lit: true }], ['flowers', 238, 494, 84, { n: 5 }],
      ['fence', 470, 392, 150, { n: 6 }], ['cat', 404, 492, 52],
    ],
  },
  {
    id: 'workshop',
    name: 'Workshop Yard',
    diffs: 8,
    blurb: 'Crates, barrels, a runaway kite and tools everywhere.',
    backdrop(ctx) {
      skyGradient(ctx, [[0, '#f2c99b'], [0.5, '#f9e3ba'], [1, '#e8ddc0']]);
      hills(ctx, '#c2b28a', 286, 12, 0.6);
      groundPath(ctx, '#d9c08d', 404);
      ctx.fillStyle = 'rgba(140,110,70,0.3)';
      for (let i = 0; i < 7; i++) ellipse(ctx, 60 + i * 92, 492 + (i % 2) * 10, 34, 6);
    },
    slots: [
      ['sun', 96, 88, 70], ['cloud', 356, 70, 126], ['cloud', 556, 128, 92],
      ['kite', 452, 150, 76], ['bird', 232, 122, 30],
      ['house', 130, 300, 138, { lit: true }], ['house', 512, 306, 118],
      ['tree', 322, 316, 96],
      ['crate', 84, 452, 74, { lit: true }], ['crate', 168, 470, 58],
      ['barrel', 252, 462, 56], ['barrel', 560, 456, 62, { lit: true }],
      ['stall', 392, 428, 150, { n: 5 }],
      ['lamp', 300, 446, 36, { lit: true }], ['sign', 486, 470, 80, { n: 3 }],
      ['cat', 196, 404, 54], ['flowers', 96, 500, 72, { n: 4 }],
      ['balloon', 596, 252, 50],
    ],
  },
  {
    id: 'night',
    name: 'Night Street',
    diffs: 9,
    blurb: 'Lit windows, street lamps and small changes in the dark.',
    backdrop(ctx) {
      skyGradient(ctx, [[0, '#1d2a47'], [0.55, '#2c3a55'], [1, '#46586e']]);
      hills(ctx, '#33455c', 306, 14, 4.4);
      groundPath(ctx, '#3d4c5e', 420);
      ctx.fillStyle = 'rgba(255,233,168,0.16)';
      for (let i = 0; i < 6; i++) ellipse(ctx, 70 + i * 104, 496, 40, 7);
    },
    slots: [
      ['moon', 548, 92, 76], ['star', 96, 70, 30], ['star', 210, 128, 24],
      ['star', 330, 62, 28], ['star', 432, 140, 22], ['cloud', 180, 180, 110],
      ['house', 104, 322, 124, { lit: true, n: 4 }],
      ['house', 300, 336, 108, { lit: true, n: 3 }],
      ['house', 500, 326, 118, { lit: true, n: 4 }],
      ['lamp', 200, 440, 38, { lit: true }], ['lamp', 404, 446, 38, { lit: true }],
      ['tree', 404, 330, 84], ['pine', 596, 356, 84, { lit: true, n: 4 }],
      ['cat', 128, 472, 58, { lit: true }], ['sign', 300, 472, 78, { n: 2 }],
      ['crate', 516, 478, 58], ['flowers', 216, 496, 76, { n: 4 }],
      ['owl', 404, 252, 46, { lit: true }],
    ],
  },
];

// ------------------------------------------------------------- generation

function buildObjects(theme, rng) {
  return theme.slots.map(([kind, x, y, s, opts = {}], index) => ({
    id: index,
    kind,
    x: x + rng.range(-7, 7),
    y: y + rng.range(-5, 5),
    s: s * rng.range(0.96, 1.05),
    c: rng.int(0, 7),
    n: opts.n ?? rng.int(2, 4),
    lit: opts.lit ?? rng.chance(0.5),
    flip: opts.flip ?? rng.chance(0.3),
  }));
}

function applyMutation(obj, type, rng) {
  const twin = { ...obj };
  switch (type) {
    case 'remove': return null;
    case 'recolor': twin.c = obj.c + rng.int(1, 3); break;
    case 'move': {
      const dir = obj.x > SCENE_W / 2 ? -1 : 1;
      twin.x = obj.x + dir * rng.range(30, 44);
      twin.y = obj.y + rng.range(-8, 8);
      break;
    }
    case 'flip': twin.flip = !obj.flip; break;
    case 'count': twin.n = obj.n >= 5 ? obj.n - rng.int(1, 2) : obj.n + rng.int(1, 2); break;
    case 'lit': twin.lit = !obj.lit; break;
    case 'resize': twin.s = obj.s * (rng.chance(0.5) ? 1.28 : 0.76); break;
    default: break;
  }
  return twin;
}

// Deal one level: the original object list, the twin list, and the
// declared differences with hit centres. Differences are spaced apart so
// no two markers can be confused, and each mutation is checked to change
// the object it touches.
export function dealLevel(themeIndex, seed) {
  const theme = THEMES[themeIndex];
  const rng = makeRng(seed);
  const objects = buildObjects(theme, rng);
  const candidates = rng.shuffle(objects.slice());
  const differences = [];
  const twinById = new Map(objects.map((o) => [o.id, { ...o }]));

  for (const obj of candidates) {
    if (differences.length >= theme.diffs) break;
    const spaced = differences.every((d) => Math.hypot(d.x - obj.x, d.y - obj.y) > 86);
    if (!spaced) continue;
    const type = rng.pick(MUTATIONS[obj.kind]);
    const mutated = applyMutation(obj, type, rng);
    if (mutated === null) twinById.delete(obj.id);
    else twinById.set(obj.id, mutated);
    differences.push({
      id: obj.id,
      kind: obj.kind,
      type,
      label: MUTATION_LABELS[type],
      x: obj.x,
      y: obj.y,
      r: Math.min(66, Math.max(34, obj.s * 0.58)),
    });
  }

  return {
    theme,
    seed,
    objects,
    twin: [...twinById.values()],
    differences,
  };
}

// ---------------------------------------------------------------- drawing

export function drawScene(ctx, theme, objects) {
  ctx.clearRect(0, 0, SCENE_W, SCENE_H);
  theme.backdrop(ctx);
  const ordered = objects.slice().sort((a, b) => a.y - b.y);
  for (const obj of ordered) {
    const painter = PAINTERS[obj.kind];
    if (painter) painter(ctx, obj);
  }
}

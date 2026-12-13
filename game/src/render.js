// Rendering: a bright dawn meadow you can read at a glance, big unit
// silhouettes per class, move/attack overlays that never hide the board,
// and a command panel showing turn order, forecasts and enemy intent.

import { TILE, COLS, ROWS, BOARD_X, BOARD_Y, PHASE_LABEL, terrainAt } from './config.js';
import { heroesOf, foesOf } from './engine.js';

export const PANEL_X = 884;
export const PANEL_W = 368;

const INK = '#21312b';
const PAPER = '#fff8e7';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color || INK;
  ctx.font = (weight || 700) + ' ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function tileCenter(x, y) {
  return { cx: BOARD_X + x * TILE + TILE / 2, cy: BOARD_Y + y * TILE + TILE / 2 };
}

function drawTerrain(ctx, state, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    const ch = state.map.grid[y][x];
    const base = (x + y) % 2 === 0 ? '#b7e39a' : '#a8da8c';
    ctx.fillStyle = ch === 'w' ? '#7fd4e8' : ch === 's' ? '#ffe9a8' : ch === 'f' ? '#cdeeb0' : base;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(33,49,43,0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    const { cx, cy } = tileCenter(x, y);
    if (ch === 'g') {
      for (const [ox, oy, r] of [[-16, 6, 17], [14, 8, 15], [0, -12, 19]]) {
        ctx.fillStyle = '#2f7d4f';
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, 7); ctx.fill();
        ctx.fillStyle = '#46a86a';
        ctx.beginPath(); ctx.arc(cx + ox - 5, cy + oy - 6, r * 0.55, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#6d4c2f';
      ctx.fillRect(cx - 3, cy + 12, 6, 14);
    } else if (ch === 's') {
      ctx.fillStyle = '#ffb703';
      ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fb8500'; ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + time * 0.0002;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17);
        ctx.lineTo(cx + Math.cos(a) * 25, cy + Math.sin(a) * 25);
        ctx.stroke();
      }
    } else if (ch === 'w') {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const wy = cy - 16 + i * 16 + Math.sin(time * 0.002 + x + i) * 2;
        ctx.beginPath();
        ctx.moveTo(px + 10, wy);
        ctx.quadraticCurveTo(px + TILE / 2, wy - 7, px + TILE - 10, wy);
        ctx.stroke();
      }
    } else if (ch === 'f') {
      const cols = ['#ff8fab', '#ffd166', '#c77dff', '#ff8fab', '#ffffff'];
      for (let i = 0; i < 5; i++) {
        const fx = px + 14 + (i * 17) % 48, fy = py + 16 + ((i * 23) % 44);
        ctx.fillStyle = cols[i];
        for (let p = 0; p < 5; p++) {
          const a = p * Math.PI * 2 / 5;
          ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 4.5, 0, 7); ctx.fill();
        }
        ctx.fillStyle = '#ffb703';
        ctx.beginPath(); ctx.arc(fx, fy, 3.4, 0, 7); ctx.fill();
      }
    } else if (ch === '#') {
      ctx.fillStyle = '#8d99ae';
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy + 26); ctx.lineTo(cx - 14, cy - 22);
      ctx.lineTo(cx + 6, cy - 30); ctx.lineTo(cx + 24, cy + 26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#aebacd';
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 22); ctx.lineTo(cx + 6, cy - 30);
      ctx.lineTo(cx + 8, cy + 26); ctx.lineTo(cx - 6, cy + 26);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(47,125,79,0.5)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const gx = px + 14 + ((x * 31 + y * 17 + i * 19) % 48);
        const gy = py + TILE - 12 - ((x * 13 + i * 7) % 10);
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 9);
        ctx.moveTo(gx + 5, gy); ctx.lineTo(gx + 8, gy - 10); ctx.stroke();
      }
    }
  }
}

function drawOverlays(ctx, state, ui) {
  if (ui.reach && ui.selected && !ui.selected.acted) {
    for (const [key] of ui.reach) {
      const [x, y] = key.split(',').map(Number);
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      ctx.fillStyle = 'rgba(0,150,199,0.30)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 4, 0, 7); ctx.fill();
    }
  }
  if (ui.attackTiles && ui.selected && !ui.selected.acted) {
    for (const t of ui.attackTiles) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      ctx.strokeStyle = 'rgba(214,40,40,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
    }
  }
  if (ui.path && ui.path.length > 1) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
    ctx.beginPath();
    ui.path.forEach((p, i) => {
      const { cx, cy } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.strokeStyle = '#0077b6'; ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (ui.cursor) {
    const px = BOARD_X + ui.cursor.x * TILE, py = BOARD_Y + ui.cursor.y * TILE;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
  }
  // Enemy intent: a red thread from each foe to the hero it will strike.
  if (state.phase === 'player') {
    for (const foe of foesOf(state)) {
      if (!foe.intentTarget || !foe.intentTarget.alive) continue;
      const a = tileCenter(foe.x, foe.y), b = tileCenter(foe.intentTarget.x, foe.intentTarget.y);
      ctx.strokeStyle = 'rgba(214,40,40,0.45)'; ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

// One silhouette per class: horned beetle, striped bee, wide moth wings,
// glowing firefly, squat frog — and ember shapes for the swarm.
export function drawUnitBody(ctx, u, cx, cy, scale, time) {
  const s = scale || 1;
  const bob = Math.sin(time * 0.004 + u.uid * 1.7) * 2 * s;
  cy += bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  // shadow
  ctx.fillStyle = 'rgba(33,49,43,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 26, 24, 7, 0, 0, 7); ctx.fill();
  const body = u.flash > 0.4 ? '#ffffff' : u.color;
  if (u.kind === 'beetle') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 4, 22, 24, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 26); ctx.stroke();
    ctx.fillStyle = u.accent;
    ctx.beginPath(); ctx.arc(-10, 2, 4, 0, 7); ctx.arc(11, 12, 4, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(2, -36, 14, -40); ctx.stroke();
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath(); ctx.moveTo(24, -6); ctx.lineTo(38, 2); ctx.lineTo(24, 18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  } else if (u.kind === 'bee') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-16, -16, 17, 8, -0.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(16, -16, 17, 8, 0.6, 0, 7); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 4, 19, 23, 0, 0, 7); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(-18, -4, 36, 7); ctx.fillRect(-15, 10, 30, 7);
    ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(-6, 38); ctx.lineTo(6, 38); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8d99ae'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(36, -18); ctx.stroke();
  } else if (u.kind === 'moth') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(-22, -2, 20, 13, -0.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, -2, 20, 13, 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = u.accent;
    ctx.beginPath(); ctx.arc(-24, -4, 5, 0, 7); ctx.arc(24, -4, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#5e4b8b';
    ctx.beginPath(); ctx.ellipse(0, 6, 10, 22, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(24, 2, 20, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(24 + Math.cos(-1.2) * 20, 2 + Math.sin(-1.2) * 20);
    ctx.lineTo(24 + Math.cos(1.2) * 20, 2 + Math.sin(1.2) * 20);
    ctx.stroke();
  } else if (u.kind === 'firefly') {
    const glow = ctx.createRadialGradient(0, 14, 2, 0, 14, 34);
    glow.addColorStop(0, 'rgba(255,243,176,0.95)');
    glow.addColorStop(1, 'rgba(255,243,176,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 14, 34, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(-15, -12, 15, 7, -0.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(15, -12, 15, 7, 0.6, 0, 7); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 2, 15, 21, 0, 0, 7); ctx.fill();
    ctx.fillStyle = u.accent;
    ctx.beginPath(); ctx.ellipse(0, 15, 10, 11, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(14, 10); ctx.lineTo(26, -16); ctx.stroke();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.arc(27, -19, 6, 0, 7); ctx.fill();
  } else if (u.kind === 'frog') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 10, 25, 19, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8f8d8';
    ctx.beginPath(); ctx.ellipse(0, 16, 15, 11, 0, 0, 7); ctx.fill();
    for (const ex of [-13, 13]) {
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(ex, -10, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex, -11, 6, 0, 7); ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(ex, -11, 3, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 6, 13, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.fillStyle = '#7fd4e8';
    ctx.beginPath(); ctx.arc(26, -8, 7, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(23, -11, 2.6, 0, 7); ctx.fill();
  } else if (u.kind === 'mite' || u.kind === 'spitter') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 6, 20, 19, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    for (const lx of [-16, -6, 6, 16]) {
      ctx.beginPath(); ctx.moveTo(lx, 18); ctx.lineTo(lx * 1.5, 30); ctx.stroke();
    }
    ctx.fillStyle = u.accent;
    ctx.beginPath(); ctx.arc(0, 2, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(0, 2, 4, 0, 7); ctx.fill();
    if (u.kind === 'spitter') {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath(); ctx.ellipse(0, -16, 10, 13, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffb703';
      ctx.beginPath(); ctx.arc(0, -24, 5, 0, 7); ctx.fill();
    } else {
      ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-18, -24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(18, -24); ctx.stroke();
    }
  } else if (u.kind === 'brute' || u.kind === 'queen') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 6, 27, 26, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,66,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-16, -8); ctx.lineTo(-4, 4); ctx.lineTo(-12, 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -12); ctx.lineTo(6, 2); ctx.lineTo(16, 14); ctx.stroke();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.arc(-9, -12, 4.5, 0, 7); ctx.arc(9, -12, 4.5, 0, 7); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-9, -12, 2, 0, 7); ctx.arc(9, -12, 2, 0, 7); ctx.fill();
    if (u.kind === 'queen') {
      ctx.fillStyle = u.accent;
      ctx.beginPath();
      ctx.moveTo(-16, -26); ctx.lineTo(-16, -40); ctx.lineTo(-6, -30);
      ctx.lineTo(0, -44); ctx.lineTo(6, -30); ctx.lineTo(16, -40); ctx.lineTo(16, -26);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    } else {
      ctx.strokeStyle = INK; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-20, -16); ctx.quadraticCurveTo(-34, -30, -28, -42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(20, -16); ctx.quadraticCurveTo(34, -30, 28, -42); ctx.stroke();
    }
  } else if (u.kind === 'wisp') {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.quadraticCurveTo(22, -8, 16, 14);
    ctx.quadraticCurveTo(10, 30, 0, 20);
    ctx.quadraticCurveTo(-10, 32, -16, 14);
    ctx.quadraticCurveTo(-22, -8, 0, -30);
    ctx.fill();
    ctx.fillStyle = u.accent;
    ctx.beginPath(); ctx.arc(-7, -4, 4, 0, 7); ctx.arc(7, -4, 4, 0, 7); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-7, -4, 1.8, 0, 7); ctx.arc(7, -4, 1.8, 0, 7); ctx.fill();
  }
  // eyes for heroes
  if (u.side === 'hero' && u.kind !== 'frog') {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-6, -12, 3, 0, 7); ctx.arc(6, -12, 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-5, -13, 1.2, 0, 7); ctx.arc(7, -13, 1.2, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawUnits(ctx, state, ui, time) {
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    const cx = BOARD_X + u.px * TILE + TILE / 2;
    const cy = BOARD_Y + u.py * TILE + TILE / 2;
    const done = u.side === 'hero' && u.acted && state.phase === 'player';
    if (ui.selected === u) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, cy + 4, 34 + Math.sin(time * 0.006) * 2, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#fb8500'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy + 4, 34 + Math.sin(time * 0.006) * 2, 0, 7); ctx.stroke();
    }
    ctx.save();
    if (done) ctx.globalAlpha = 0.55;
    drawUnitBody(ctx, u, cx, cy, u.kind === 'queen' || u.kind === 'brute' ? 1.05 : 0.95, time);
    ctx.restore();
    // name + HP bar
    const bw = 62, bx = cx - bw / 2, by = cy + 30;
    ctx.fillStyle = 'rgba(33,49,43,0.82)';
    roundRect(ctx, bx - 2, by - 2, bw + 4, 13, 6); ctx.fill();
    ctx.fillStyle = u.side === 'hero' ? '#57cc99' : '#ef476f';
    const frac = Math.max(0, u.hp / u.maxHp);
    if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 9, 4); ctx.fill(); }
    ctx.font = '800 13px "Trebuchet MS", Verdana, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(23,63,53,0.85)'; ctx.strokeText(u.name + ' ' + u.hp, cx, by - 11); text(ctx, u.name + ' ' + u.hp, cx, by - 11, 13, '#ffffff', 'center', 800);
    ctx.strokeStyle = 'rgba(33,49,43,0.0)';
    if (u.side === 'foe' && state.phase === 'player' && u.intentTarget) {
      ctx.fillStyle = '#d62828';
      ctx.beginPath(); ctx.arc(cx + 28, cy - 30, 11, 0, 7); ctx.fill();
      text(ctx, '!', cx + 28, cy - 29, 15, '#ffffff', 'center', 900);
    }
    if (u.shield > 0) {
      ctx.strokeStyle = 'rgba(0,150,199,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy + 2, 30, 0, 7); ctx.stroke();
    }
    if (done) text(ctx, 'DONE', cx, cy - 34, 12, '#ffffff', 'center', 900);
  }
}

function drawTopBar(ctx, state, ui) {
  ctx.fillStyle = '#173f35';
  ctx.fillRect(0, 0, 1280, 80);
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.arc(44, 40, 22, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fb8500'; ctx.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(44 + Math.cos(a) * 27, 40 + Math.sin(a) * 27);
    ctx.lineTo(44 + Math.cos(a) * 35, 40 + Math.sin(a) * 35);
    ctx.stroke();
  }
  text(ctx, 'SUNPETAL COMMAND', 92, 30, 30, '#fff8e7', 'left', 900);
  text(ctx, 'Turn-based tactics · 5 pollinators vs the ember swarm · 3 maps', 92, 58, 15, '#b7e4c7', 'left', 600);
  const foes = foesOf(state).length, heroes = heroesOf(state).length;
  const chips = [
    state.map.name,
    'TURN ' + state.turn,
    PHASE_LABEL[state.phase] || state.phase,
    'Foes left ' + foes,
    'Heroes ' + heroes + '/5',
    'Pollen ' + state.pollen,
  ];
  let x = 560;
  for (const chip of chips) {
    ctx.font = '800 14px "Trebuchet MS", Verdana, sans-serif';
    const w = ctx.measureText(chip).width + 22;
    if (x + w > 1268) break;
    ctx.fillStyle = chip.includes('ENEMY') ? '#9d2c2c' : chip.includes('PLAYER') ? '#2e7d6b' : 'rgba(255,248,231,0.16)';
    roundRect(ctx, x, 24, w, 32, 16); ctx.fill();
    text(ctx, chip, x + w / 2, 41, 14, '#fff8e7', 'center', 800);
    x += w + 8;
  }
}

function drawBanner(ctx, ui) {
  if (!ui.banner) return;
  ctx.fillStyle = 'rgba(23,63,53,0.94)';
  roundRect(ctx, 300, 300, 540, 92, 18); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, ui.banner.title, 570, 332, 34, '#fff8e7', 'center', 900);
  text(ctx, ui.banner.sub, 570, 364, 16, '#b7e4c7', 'center', 700);
}

function drawPanel(ctx, state, ui) {
  ctx.fillStyle = PAPER;
  roundRect(ctx, PANEL_X, 92, PANEL_W, 608, 16); ctx.fill();
  ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2; ctx.stroke();
  const x = PANEL_X + 18;
  let y = 118;
  text(ctx, 'OBJECTIVE', x, y, 13, '#8a6d3b', 'left', 900);
  text(ctx, state.map.objective, x, y + 22, 17, INK, 'left', 800);
  y += 52;
  // Turn order strip: heroes act, then the swarm answers.
  text(ctx, 'TURN ORDER', x, y, 13, '#8a6d3b', 'left', 900);
  y += 26;
  const order = [...heroesOf(state), ...foesOf(state)];
  order.slice(0, 11).forEach((u, i) => {
    const cx = x + 16 + i * 31;
    ctx.fillStyle = u.side === 'hero' ? '#d8f3dc' : '#ffe0d6';
    if (ui.selected === u) { ctx.fillStyle = '#ffe9a8'; }
    ctx.beginPath(); ctx.arc(cx, y, 14, 0, 7); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? '#2e7d6b' : '#d62828'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, u.name[0], cx, y + 1, 14, INK, 'center', 900);
    if (u.acted && u.side === 'hero') {
      ctx.strokeStyle = 'rgba(33,49,43,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 9, y + 9); ctx.lineTo(cx + 9, y - 9); ctx.stroke();
    }
  });
  text(ctx, 'you first, then the swarm', PANEL_X + PANEL_W - 18, y - 26, 12, '#8a6d3b', 'right', 700);
  y += 34;

  const sel = ui.selected;
  if (sel) {
    ctx.fillStyle = sel.side === 'hero' ? '#eafaf1' : '#fff0e6';
    roundRect(ctx, x - 6, y - 16, PANEL_W - 24, 118, 12); ctx.fill();
    drawUnitBody(ctx, sel, x + 34, y + 34, 0.85, 0);
    text(ctx, sel.name + ' · ' + sel.title, x + 74, y + 2, 19, INK, 'left', 900);
    text(ctx, 'HP ' + sel.hp + '/' + sel.maxHp + '   ATK ' + sel.atk + '   DEF ' + sel.def + (sel.shield ? '+' + sel.shield : ''), x + 74, y + 26, 15, INK, 'left', 800);
    text(ctx, 'MOVE ' + sel.move + '   RANGE ' + (sel.range[0] === sel.range[1] ? sel.range[0] : sel.range[0] + '-' + sel.range[1]) + '   HIT ' + sel.hit + '%   CRIT ' + sel.crit + '%', x + 74, y + 48, 13.5, '#43655a', 'left', 700);
    const terr = terrainAt(state.map, sel.x, sel.y);
    text(ctx, 'On ' + terr.name + ': ' + terr.note, x + 74, y + 70, 13, '#43655a', 'left', 600);
    if (sel.side === 'foe') {
      text(ctx, 'Intent: ' + (sel.intent || '—'), x + 74, y + 90, 14, '#b02318', 'left', 800);
    } else if (sel.ability) {
      const ready = sel.cooldown === 0 && !sel.acted;
      text(ctx, '[1] ' + sel.ability.name + (sel.cooldown ? ' (ready in ' + sel.cooldown + ')' : ready ? ' — READY' : ''), x + 74, y + 90, 14, ready ? '#1b7a43' : '#8a6d3b', 'left', 800);
    }
    y += 122;
  }

  // Forecast box — the heart of the game: know the blow before you commit.
  if (ui.forecast && ui.forecastTarget && sel) {
    const f = ui.forecast, t = ui.forecastTarget;
    ctx.fillStyle = '#21312b';
    roundRect(ctx, x - 6, y - 14, PANEL_W - 24, 104, 12); ctx.fill();
    text(ctx, 'FORECAST  ' + sel.name + ' → ' + t.name, x + 8, y + 2, 15, '#ffd166', 'left', 900);
    text(ctx, f.dmg + ' dmg · ' + f.hit + '% hit · ' + f.crit + '% crit (' + f.critDmg + ')' + (f.lethal ? ' · LETHAL!' : ''), x + 8, y + 28, 17, f.lethal ? '#ffd166' : '#ffffff', 'left', 800);
    text(ctx, f.counter ? 'Counter: ' + f.counter.dmg + ' dmg at ' + f.counter.hit + '% if ' + t.name + ' survives' : 'No counter — outside ' + t.name + '\'s range', x + 8, y + 52, 14, '#b7e4c7', 'left', 700);
    text(ctx, f.reasons.length ? f.reasons.join(' · ') : 'Clean ground, no terrain modifiers', x + 8, y + 74, 13, '#d8f3dc', 'left', 600);
    y += 112;
  } else {
    ctx.fillStyle = '#f3ead2';
    roundRect(ctx, x - 6, y - 14, PANEL_W - 24, 104, 12); ctx.fill();
    text(ctx, 'HOW TO PLAY', x + 8, y + 2, 14, '#8a6d3b', 'left', 900);
    const lines = [
      'Click a hero: blue tiles = move range,',
      'red frames = attack range. Hover a foe',
      'for the damage forecast, click to strike.',
      'Keys: Tab next hero · Arrows+Enter aim ·',
      '1 ability · U undo move · Space end turn.',
    ];
    lines.forEach((ln, i) => text(ctx, ln, x + 8, y + 26 + i * 17, 13.5, INK, 'left', 600));
    y += 112;
  }

  // Buttons
  ui.buttons = [];
  const bw = (PANEL_W - 44) / 2;
  const mkBtn = (id, label, bx, by, w, fill, enabled) => {
    ctx.fillStyle = enabled ? fill : '#cfc7ae';
    roundRect(ctx, bx, by, w, 44, 12); ctx.fill();
    text(ctx, label, bx + w / 2, by + 23, 16, '#ffffff', 'center', 900);
    if (enabled) ui.buttons.push({ id, x: bx, y: by, w, h: 44 });
  };
  const canAct = state.phase === 'player' && !state.over;
  mkBtn('ability', ui.abilityArmed ? '★ ARMED — pick target' : sel && sel.ability ? '★ ' + sel.ability.name : '★ Ability', x - 6, y, bw, ui.abilityArmed ? '#b02318' : '#7b5ea7', canAct && sel && sel.side === 'hero' && !sel.acted && sel.cooldown === 0);
  mkBtn('wait', 'Wait (W)', x - 6 + bw + 8, y, bw, '#43655a', canAct && sel && sel.side === 'hero' && !sel.acted);
  y += 54;
  mkBtn('endturn', state.phase === 'enemy' ? 'SWARM MOVING…' : '▶ END TURN  (Space)', x - 6, y, PANEL_W - 24, '#d62828', canAct);
  y += 56;
  mkBtn('undo', '↩ Undo move', x - 6, y, bw, '#0077b6', canAct && !!ui.undo);
  mkBtn('restart', '↻ Restart map', x - 6 + bw + 8, y, bw, '#8a6d3b', true);
  y += 60;

  text(ctx, 'BATTLE LOG', x, y, 13, '#8a6d3b', 'left', 900);
  y += 20;
  state.log.slice(0, 3).forEach((ln) => {
    const shown = ln.length > 52 ? ln.slice(0, 52) + '…' : ln;
    text(ctx, '• ' + shown, x, y, 12.5, '#43655a', 'left', 600);
    y += 17;
  });
}

function drawFloaters(ctx, ui) {
  for (const f of ui.floaters) {
    const a = Math.max(0, 1 - f.age / 1100);
    ctx.save();
    ctx.globalAlpha = a;
    text(ctx, f.text, f.x, f.y - f.age * 0.045, f.big ? 26 : 20, f.color, 'center', 900);
    ctx.restore();
  }
  for (const p of ui.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    ctx.restore();
  }
}

function drawEndScreen(ctx, state, ui) {
  if (!state.over && !ui.campaignWon) return;
  ctx.fillStyle = 'rgba(23,63,53,0.78)';
  ctx.fillRect(0, 80, 880, 640);
  const won = ui.campaignWon || state.result === 'won';
  text(ctx, ui.campaignWon ? 'THE GARDEN BLOOMS AGAIN' : won ? 'MAP CLEARED!' : 'THE SQUAD HAS FALLEN', 440, 250, 44, '#fff8e7', 'center', 900);
  const sub = ui.campaignWon
    ? 'Kiln Queen defeated · Pollen ' + state.pollen + ' · Rank ' + ui.rank + ' · ' + ui.totalTurns + ' turns'
    : won
      ? state.map.name + ' cleared in ' + state.turn + ' turns · Pollen ' + state.pollen
      : 'The ember swarm takes ' + state.map.name + '. Replan the grove line and retry.';
  text(ctx, sub, 440, 300, 19, '#b7e4c7', 'center', 700);
  const alive = heroesOf(state).map((h) => h.name + ' ' + h.hp + 'HP').join(' · ');
  text(ctx, alive || 'No heroes standing', 440, 340, 16, '#ffd166', 'center', 700);
  ui.buttons = ui.buttons || [];
  const label = ui.campaignWon ? '▶ PLAY AGAIN' : won ? '▶ NEXT MAP' : '↻ RETRY MAP';
  ctx.fillStyle = '#ffb703';
  roundRect(ctx, 320, 380, 240, 56, 14); ctx.fill();
  text(ctx, label, 440, 409, 21, INK, 'center', 900);
  ui.buttons.push({ id: 'advance', x: 320, y: 380, w: 240, h: 56 });
}

export function draw(ctx, state, ui, time) {
  ctx.fillStyle = '#8fd0a8';
  ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, state, ui);
  // board frame
  ctx.fillStyle = '#5d8a66';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); ctx.fill();
  drawTerrain(ctx, state, time);
  drawOverlays(ctx, state, ui);
  drawUnits(ctx, state, ui, time);
  drawPanel(ctx, state, ui);
  drawFloaters(ctx, ui);
  drawBanner(ctx, ui);
  drawEndScreen(ctx, state, ui);
}

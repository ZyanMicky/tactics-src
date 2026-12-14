// Rendering: a bright dawn meadow you can read at a glance. Units are
// drawn oversized with expressive faces so both sides read instantly,
// terrain clusters carry one short label pill (GROVE +DEF, SUNPATCH +ATK,
// POND SLOW, BLOOM HEAL), each foe that will strike telegraphs its intent
// with a red thread plus a bold "strikes <hero>" callout (foes that are
// merely advancing stay silent — v4 declutter), and hits land with a
// slash arc and a big outlined damage number. The command panel shows
// the squad roster, turn order, forecasts and enemy intent.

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

// v5: headline lines shrink to fit their box instead of clipping —
// a forecast that loses its last digit to the panel edge is a lie.
function fitText(ctx, str, x, y, size, maxW, color) {
  ctx.font = '900 ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(str).width;
  const fitted = w > maxW ? Math.max(12, size * maxW / w) : size;
  text(ctx, str, x, y, fitted, color, 'left', 900);
}

export function tileCenter(x, y) {
  return { cx: BOARD_X + x * TILE + TILE / 2, cy: BOARD_Y + y * TILE + TILE / 2 };
}

function drawTerrain(ctx, state, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    const ch = state.map.grid[y][x];
    // v4: stronger checker + grid so the tactics board reads at thumbnail size.
    const base = (x + y) % 2 === 0 ? '#bdeaa2' : '#97d47e';
    ctx.fillStyle = ch === 'w' ? '#6fcbe8' : ch === 's' ? '#ffe08a' : ch === 'f' ? '#cdeeb0' : base;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(23,63,53,0.34)';
    ctx.lineWidth = 1.6;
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

// Terrain label pills: the rule of each special tile, written on the
// tile itself so the plan is readable without opening any panel.
const TERRAIN_LABEL = {
  g: ['GROVE +DEF', '#d8f3dc', 'rgba(27,67,50,0.96)'],
  s: ['SUNPATCH +ATK', '#7c4a03', 'rgba(255,214,102,0.97)'],
  w: ['POND SLOW', '#ffffff', 'rgba(0,95,140,0.96)'],
  f: ['BLOOM HEAL', '#7a1f3d', 'rgba(255,209,220,0.97)'],
};

function drawTerrainLabels(ctx, state, ui) {
  // v4 declutter: ONE label per terrain cluster (first tile of a run),
  // bigger type — no more POND SLOW repeated on every pond tile.
  // v5: a label is only drawn where it fits WHOLE — try six spots on
  // its tile (bottom/top × center/left/right) and skip the label if a
  // unit body, name pill, the legend or the boss bar would clip it.
  // A missing label beats a truncated one ("BLOOM HEA" taught nothing).
  const blockers = [
    { x: BOARD_X + 8, y: BOARD_Y + 8, w: 168, h: 84 }, // range legend
  ];
  const queen = state.units.find((u) => u.kind === 'queen' && u.alive);
  if (queen && !state.over) {
    blockers.push({ x: BOARD_X + (COLS * TILE - 460) / 2, y: BOARD_Y + 8, w: 460, h: 46 });
  }
  if (ui && ui.banner) blockers.push({ x: 196, y: 96, w: 500, h: 62 });
  for (const u of state.units) {
    if (!u.alive) continue;
    const { cx, cy } = tileCenter(u.x, u.y);
    const boss = u.kind === 'queen';
    const hw = boss ? 64 : u.kind === 'brute' ? 52 : 48;
    blockers.push({ x: cx - hw, y: cy - (boss ? 118 : 66), w: hw * 2, h: boss ? 220 : 142 });
    // keep labels out from under intent callouts too
    if (u.side === 'foe' && u.intentTarget && u.intentTarget.alive
        && (state.phase === 'player' || state.phase === 'enemy')) {
      blockers.push({
        x: cx - 82, y: cy - (boss ? 138 : u.kind === 'brute' ? 114 : 90), w: 164, h: 29,
      });
    }
  }
  const hits = (r) => blockers.some((b) =>
    r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y);
  const seen = new Map();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = state.map.grid[y][x];
    const label = TERRAIN_LABEL[ch];
    if (!label) continue;
    const leftSame = x > 0 && state.map.grid[y][x - 1] === ch;
    const upSame = y > 0 && state.map.grid[y - 1][x] === ch;
    if (leftSame || upSame) continue;
    if (y === 0) continue; // top row sits under legend/boss bar — skip
    if ((seen.get(ch) || 0) >= 2) continue; // at most two labels per terrain type
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    ctx.font = '900 12.5px "Trebuchet MS", Verdana, sans-serif';
    const pw = ctx.measureText(label[0]).width + 18;
    const clampX = (lx) => Math.max(BOARD_X + 2, Math.min(lx, BOARD_X + COLS * TILE - pw - 2));
    const spots = [
      [clampX(px + TILE / 2 - pw / 2), py + TILE - 23],
      [clampX(px + TILE / 2 - pw / 2), py + 2],
      [clampX(px - pw + TILE - 2), py + TILE - 23],
      [clampX(px + 2), py + TILE - 23],
      [clampX(px - pw + TILE - 2), py + 2],
      [clampX(px + 2), py + 2],
    ];
    const spot = spots.map(([lx, ly]) => ({ x: lx, y: ly, w: pw, h: 21 })).find((r) => !hits(r));
    if (!spot) continue; // every spot clipped — skip, stay clean
    seen.set(ch, (seen.get(ch) || 0) + 1);
    blockers.push(spot);
    ctx.fillStyle = label[2];
    roundRect(ctx, spot.x, spot.y, pw, 21, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, label[0], spot.x + pw / 2, spot.y + 11, 12.5, label[1], 'center', 900);
  }
}

function drawOverlays(ctx, state, ui) {
  if (ui.reach && ui.selected && !ui.selected.acted) {
    for (const [key] of ui.reach) {
      const [x, y] = key.split(',').map(Number);
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      // v5: still lighter blue wash — terrain, labels and units stay
      // readable under the move range; the border alone marks the zone.
      ctx.fillStyle = 'rgba(0,119,255,0.16)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(0,70,200,0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  if (ui.attackTiles && ui.selected && !ui.selected.acted) {
    for (const t of ui.attackTiles) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      // v3: attack range gets a red wash + corner brackets, not just
      // an outline, so "red = strike zone" is unmistakable.
      ctx.fillStyle = 'rgba(230,30,40,0.34)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 6;
      ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
      ctx.strokeStyle = 'rgba(214,40,40,0.98)';
      ctx.lineWidth = 4;
      ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (const [ox, oy, dx, dy] of [[8, 8, 1, 1], [TILE - 8, 8, -1, 1], [8, TILE - 8, 1, -1], [TILE - 8, TILE - 8, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(px + ox + dx * 14, py + oy);
        ctx.lineTo(px + ox, py + oy);
        ctx.lineTo(px + ox, py + oy + dy * 14);
        ctx.stroke();
      }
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
  // Enemy intent: a thick red thread from each foe to the hero it will
  // strike, with an arrowhead and a target ring on the victim.
  if (state.phase === 'player' || state.phase === 'enemy') {
    for (const foe of foesOf(state)) {
      if (!foe.intentTarget || !foe.intentTarget.alive) continue;
      const a = tileCenter(foe.x, foe.y), b = tileCenter(foe.intentTarget.x, foe.intentTarget.y);
      const ang = Math.atan2(b.cy - a.cy, b.cx - a.cx);
      const tx = b.cx - Math.cos(ang) * 30, ty = b.cy - Math.sin(ang) * 30;
      ctx.lineCap = 'round';
      // v4: slimmer intent threads — the bold callout carries the message.
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 6;
      ctx.setLineDash([12, 9]);
      ctx.beginPath(); ctx.moveTo(a.cx, a.cy - 6); ctx.lineTo(tx, ty - 6); ctx.stroke();
      ctx.strokeStyle = 'rgba(214,40,40,0.95)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(a.cx, a.cy - 6); ctx.lineTo(tx, ty - 6); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#d62828';
      ctx.beginPath();
      ctx.moveTo(b.cx - Math.cos(ang) * 22, b.cy - 6 - Math.sin(ang) * 22);
      ctx.lineTo(tx + Math.cos(ang + 2.5) * 13, ty - 6 + Math.sin(ang + 2.5) * 13);
      ctx.lineTo(tx + Math.cos(ang - 2.5) * 13, ty - 6 + Math.sin(ang - 2.5) * 13);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(b.cx, b.cy + 2, 38, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(214,40,40,0.95)'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(b.cx, b.cy + 2, 38, 0, 7); ctx.stroke();
    }
  }
}

// v5 FLANK pincer: when the forecast carries the flank bonus, gold
// chevrons squeeze the target from the attacker and the opposite ally
// — the sandwich is visible on the board, not just in the panel.
// Drawn AFTER the units so the chevrons ride over the big bodies.
function drawFlankPincer(ctx, ui) {
  if (ui.forecast && ui.forecast.flank && ui.forecastTarget && ui.selected) {
    const t = tileCenter(ui.forecastTarget.x, ui.forecastTarget.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(t.cx, t.cy + 2, 46, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(t.cx, t.cy + 2, 46, 0, 7); ctx.stroke();
    for (const src of [ui.selected, ui.forecast.flank]) {
      const a = tileCenter(src.x, src.y);
      const ang = Math.atan2(t.cy - a.cy, t.cx - a.cx);
      // one big chevron on the seam between flanker and target
      const px = (a.cx + t.cx) / 2, py = (a.cy + t.cy) / 2 + 2;
      ctx.save();
      ctx.translate(px, py); ctx.rotate(ang);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-11, -16); ctx.lineTo(9, 0); ctx.lineTo(-11, 16); ctx.stroke();
      ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(-11, -16); ctx.lineTo(9, 0); ctx.lineTo(-11, 16); ctx.stroke();
      ctx.restore();
    }
  }
}

// v4 compact range legend, v5 adds the FLANK row: three bold rows
// (blue move / red attack / gold flank); the ⚠ intent callouts explain
// themselves. Small box, big type.
function drawRangeLegend(ctx, state, ui) {
  if (state.phase !== 'player' && state.phase !== 'enemy') return;
  const lx = BOARD_X + 8, ly = BOARD_Y + 8;
  ctx.fillStyle = 'rgba(23,63,53,0.94)';
  roundRect(ctx, lx, ly, 168, 84, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(0,119,255,0.95)';
  roundRect(ctx, lx + 10, ly + 7, 19, 19, 5); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, '= MOVE', lx + 37, ly + 17, 15.5, '#ffffff', 'left', 900);
  ctx.fillStyle = 'rgba(230,30,40,0.95)';
  roundRect(ctx, lx + 10, ly + 32, 19, 19, 5); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.stroke();
  text(ctx, '= ATTACK', lx + 37, ly + 42, 15.5, '#ffffff', 'left', 900);
  ctx.fillStyle = 'rgba(255,183,3,0.95)';
  roundRect(ctx, lx + 10, ly + 57, 19, 19, 5); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.stroke();
  text(ctx, '⚔', lx + 19.5, ly + 67, 13, '#5a3200', 'center', 900);
  text(ctx, '= FLANK +3', lx + 37, ly + 67, 15.5, '#ffd166', 'left', 900);
}

// v3 boss bar: while the Kiln Queen lives, her name + HP bar crown the
// board like a raid boss — the objective is visible in every frame.
function drawBossBar(ctx, state) {
  const queen = state.units.find((u) => u.kind === 'queen' && u.alive);
  if (!queen || state.over) return;
  const bw = 460, bx = BOARD_X + (COLS * TILE - bw) / 2, by = BOARD_Y + 8;
  ctx.fillStyle = 'rgba(74,16,16,0.96)';
  roundRect(ctx, bx, by, bw, 46, 13); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '★ BOSS · KILN QUEEN', bx + 16, by + 16, 17, '#ffd166', 'left', 900);
  text(ctx, queen.hp + ' / ' + queen.maxHp + ' HP', bx + bw - 16, by + 16, 17, '#ffffff', 'right', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, bx + 16, by + 29, bw - 32, 11, 5.5); ctx.fill();
  const frac = Math.max(0, queen.hp / queen.maxHp);
  ctx.fillStyle = frac > 0.35 ? '#ef476f' : '#ff2e2e';
  if (frac > 0) { roundRect(ctx, bx + 16, by + 29, (bw - 32) * frac, 11, 5.5); ctx.fill(); }
}

// Expressive face: big white eyes with pupils and highlights, a smile
// and cheeks for heroes; angled brows and a fanged grin for the swarm.
function drawFace(ctx, u, ey) {
  const foe = u.side === 'foe';
  for (const ex of [-8, 8]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(ex, ey, 6, 7, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = foe ? '#9d2c2c' : INK;
    ctx.beginPath(); ctx.arc(ex + (foe ? 0 : 1), ey + 1, 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex + 1.4, ey - 1.4, 1.3, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = INK; ctx.lineCap = 'round';
  if (foe) {
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-14, ey - 11); ctx.lineTo(-3, ey - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, ey - 11); ctx.lineTo(3, ey - 6); ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, ey + 16, 8, Math.PI + 0.4, -0.4); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const fx of [-5, 5]) {
      ctx.beginPath(); ctx.moveTo(fx - 2.4, ey + 10); ctx.lineTo(fx + 2.4, ey + 10);
      ctx.lineTo(fx, ey + 16); ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, ey + 6, 7, 0.3, Math.PI - 0.3); ctx.stroke();
    ctx.fillStyle = 'rgba(255,143,171,0.75)';
    ctx.beginPath(); ctx.arc(-14, ey + 6, 4, 0, 7); ctx.arc(14, ey + 6, 4, 0, 7); ctx.fill();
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
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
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
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(-18, 2, 36, 7); ctx.fillRect(-15, 15, 30, 7);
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
    ctx.beginPath(); ctx.ellipse(0, 6, 12, 22, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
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
    ctx.beginPath(); ctx.ellipse(0, 2, 16, 21, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = u.accent;
    ctx.beginPath(); ctx.ellipse(0, 16, 10, 10, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(14, 10); ctx.lineTo(26, -16); ctx.stroke();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.arc(27, -19, 6, 0, 7); ctx.fill();
  } else if (u.kind === 'frog') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 10, 25, 19, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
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
    ctx.beginPath(); ctx.ellipse(0, 6, 21, 20, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    for (const lx of [-16, -6, 6, 16]) {
      ctx.beginPath(); ctx.moveTo(lx, 18); ctx.lineTo(lx * 1.5, 30); ctx.stroke();
    }
    ctx.fillStyle = u.accent;
    ctx.beginPath(); ctx.arc(0, 19, 5, 0, 7); ctx.fill();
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
    if (u.kind === 'queen') {
      // Flame mane: layered ember spikes so the boss reads from across
      // the board before you even see her crown.
      for (const [fx, fh, fc] of [[-26, 34, '#e4572e'], [-14, 46, '#fb8500'], [0, 52, '#ffb703'], [14, 46, '#fb8500'], [26, 34, '#e4572e']]) {
        ctx.fillStyle = fc;
        ctx.beginPath();
        ctx.moveTo(fx - 11, -8);
        ctx.quadraticCurveTo(fx - 4, -8 - fh * 0.6, fx + 3, -8 - fh);
        ctx.quadraticCurveTo(fx + 10, -8 - fh * 0.5, fx + 11, -8);
        ctx.closePath(); ctx.fill();
      }
      const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 58);
      halo.addColorStop(0, 'rgba(255,183,3,0.4)');
      halo.addColorStop(1, 'rgba(255,183,3,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 0, 58, 0, 7); ctx.fill();
    }
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 6, 27, 26, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,140,66,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-20, 2); ctx.lineTo(-12, 12); ctx.lineTo(-18, 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(13, 11); ctx.lineTo(19, 21); ctx.stroke();
    if (u.kind === 'queen') {
      ctx.fillStyle = u.accent;
      ctx.beginPath();
      ctx.moveTo(-19, -22); ctx.lineTo(-19, -42); ctx.lineTo(-7, -29);
      ctx.lineTo(0, -48); ctx.lineTo(7, -29); ctx.lineTo(19, -42); ctx.lineTo(19, -22);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#d62828';
      ctx.beginPath(); ctx.arc(0, -27, 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-11, -27, 3, 0, 7); ctx.arc(11, -27, 3, 0, 7); ctx.fill();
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
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
  }
  // Expressive face on every unit (the frog's stalk eyes are its face).
  if (u.kind === 'queen') drawFace(ctx, u, -8);
  else if (u.kind === 'brute') drawFace(ctx, u, -6);
  else if (u.kind === 'mite' || u.kind === 'spitter') drawFace(ctx, u, 0);
  else if (u.kind === 'wisp') drawFace(ctx, u, -8);
  else if (u.kind !== 'frog') drawFace(ctx, u, -13);
  ctx.restore();
}

const BOARD_NAME = {
  'Ember Mite': 'Mite', 'Cinder Spitter': 'Spitter', 'Ash Brute': 'Brute',
  'Smoke Wisp': 'Wisp', 'Kiln Queen': '★ KILN QUEEN',
};

function unitScale(u) {
  // v4: giant boss, big brutes, chunky heroes/foes — faces first.
  return u.kind === 'queen' ? 2.18 : u.kind === 'brute' ? 1.72 : 1.54;
}

function drawUnits(ctx, state, ui, time) {
  // v5: heroes draw in front of foes on the same row — a flanking
  // hero's face must survive standing next to the giant Queen.
  const sorted = [...state.units].filter((u) => u.alive)
    .sort((a, b) => (a.py - b.py)
      || ((a.side === 'hero') - (b.side === 'hero'))
      || ((a === ui.selected) - (b === ui.selected)));
  // Pass 1: bodies (selected unit last). Pass 2 (below): name/HP pills
  // and intent callouts, so a big neighbour never buries a label.
  for (const u of sorted) {
    const cx = BOARD_X + u.px * TILE + TILE / 2;
    const cy = BOARD_Y + u.py * TILE + TILE / 2;
    const done = u.side === 'hero' && u.acted && state.phase === 'player';
    const scale = unitScale(u);
    if (ui.selected === u) {
      const r = 40 * scale * 0.82 + Math.sin(time * 0.006) * 2;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(cx, cy + 6, r, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#fb8500'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(cx, cy + 6, r, 0, 7); ctx.stroke();
    }
    ctx.save();
    if (done) ctx.globalAlpha = 0.55;
    drawUnitBody(ctx, u, cx, cy, scale, time);
    ctx.restore();
    if (u.shield > 0) {
      ctx.strokeStyle = 'rgba(0,150,199,0.9)'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(cx, cy + 2, 36 * scale * 0.85, 0, 7); ctx.stroke();
    }
  }
  // v5 merged intent callouts: foes striking the SAME hero share one
  // callout ("⚠ strikes Bram ×3") carried by the topmost of them —
  // every foe still draws its own red thread and target ring, but the
  // board stops shouting the same name four times.
  const calloutCarrier = new Map();
  if (state.phase === 'player' || state.phase === 'enemy') {
    for (const foe of foesOf(state)) {
      if (!foe.intentTarget || !foe.intentTarget.alive) continue;
      const key = foe.intentTarget.uid;
      const prev = calloutCarrier.get(key);
      if (!prev) calloutCarrier.set(key, { foe, count: 1 });
      else {
        prev.count++;
        if (foe.py < prev.foe.py || (foe.py === prev.foe.py && foe.px < prev.foe.px)) prev.foe = foe;
      }
    }
  }
  const placedCallouts = [];
  for (const u of sorted) {
    const cx = BOARD_X + u.px * TILE + TILE / 2;
    const cy = BOARD_Y + u.py * TILE + TILE / 2;
    const done = u.side === 'hero' && u.acted && state.phase === 'player';
    // Name + HP pill: readable at thumbnail size, bar inside the pill.
    const label = (BOARD_NAME[u.name] || u.name) + '  ' + u.hp + '/' + u.maxHp;
    const boss = u.kind === 'queen';
    ctx.font = '900 ' + (boss ? 18 : 16) + 'px "Trebuchet MS", Verdana, sans-serif';
    const pw = ctx.measureText(label).width + 24;
    const px = Math.max(BOARD_X + 2, Math.min(cx - pw / 2, BOARD_X + COLS * TILE - pw - 2));
    const py = cy + (boss ? 72 : 44);
    ctx.fillStyle = boss ? 'rgba(90,16,16,0.96)' : u.side === 'hero' ? 'rgba(23,63,53,0.94)' : 'rgba(74,24,20,0.94)';
    roundRect(ctx, px, py, pw, 30, 15); ctx.fill();
    ctx.strokeStyle = boss ? '#ffd166' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = boss ? 3 : 2; ctx.stroke();
    text(ctx, label, px + pw / 2, py + 11.5, boss ? 18 : 16, '#ffffff', 'center', 900);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, px + 8, py + 21, pw - 16, 6, 3); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    if (frac > 0) {
      ctx.fillStyle = u.side === 'hero' ? '#57cc99' : '#ef476f';
      roundRect(ctx, px + 8, py + 21, (pw - 16) * frac, 6, 3); ctx.fill();
    }
    // v4 intent callout: ONLY foes that will strike speak, in big type.
    // (v3's purple "» advancing" pills are gone — pure clutter.)
    // v5: one merged callout per target hero, stacked clear of the rest.
    const carrier = u.side === 'foe' && u.intentTarget
      ? calloutCarrier.get(u.intentTarget.uid) : null;
    if (carrier && carrier.foe === u) {
      const call = '⚠ strikes ' + u.intentTarget.name
        + (carrier.count > 1 ? ' ×' + carrier.count : '');
      ctx.font = '900 15.5px "Trebuchet MS", Verdana, sans-serif';
      const iw = ctx.measureText(call).width + 24;
      const ix = Math.max(BOARD_X + 2, Math.min(cx - iw / 2, BOARD_X + COLS * TILE - iw - 2));
      let iy = cy - (boss ? 138 : u.kind === 'brute' ? 114 : 90);
      // stack upward until this callout clears the ones already placed
      for (let guard = 0; guard < 6; guard++) {
        const clash = placedCallouts.find((r) =>
          ix < r.x + r.w && ix + iw > r.x && iy < r.y + r.h && iy + 29 > r.y);
        if (!clash) break;
        iy = clash.y - 33;
      }
      iy = Math.max(BOARD_Y + 2, iy);
      placedCallouts.push({ x: ix, y: iy, w: iw, h: 29 });
      const callBg = 'rgba(157,44,44,0.97)';
      ctx.fillStyle = callBg;
      roundRect(ctx, ix, iy, iw, 29, 14); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = callBg;
      ctx.beginPath();
      ctx.moveTo(cx - 7, iy + 26); ctx.lineTo(cx + 7, iy + 26); ctx.lineTo(cx, iy + 36);
      ctx.closePath(); ctx.fill();
      text(ctx, call, ix + iw / 2, iy + 15, 15.5, '#ffffff', 'center', 900);
    }
    if (done) {
      ctx.fillStyle = 'rgba(33,49,43,0.85)';
      roundRect(ctx, cx - 30, cy - 66, 60, 22, 11); ctx.fill();
      text(ctx, '✓ DONE', cx, cy - 54.5, 13, '#ffffff', 'center', 900);
    }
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
    ctx.font = '900 15px "Trebuchet MS", Verdana, sans-serif';
    const w = ctx.measureText(chip).width + 24;
    if (x + w > 1268) break;
    ctx.fillStyle = chip.includes('ENEMY') ? '#b02318' : chip.includes('PLAYER') ? '#2e7d6b' : 'rgba(255,248,231,0.16)';
    roundRect(ctx, x, 23, w, 34, 17); ctx.fill();
    text(ctx, chip, x + w / 2, 41, 15, '#fff8e7', 'center', 900);
    x += w + 8;
  }
}

function drawBanner(ctx, ui) {
  if (!ui.banner) return;
  // Slim banner along the top of the board: announces the phase without
  // burying the units underneath it.
  const enemy = ui.banner.title.includes('ENEMY');
  ctx.fillStyle = enemy ? 'rgba(122,18,18,0.96)' : 'rgba(23,63,53,0.94)';
  roundRect(ctx, 196, 96, 500, 62, 16); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3.5; ctx.stroke();
  text(ctx, (enemy ? '⚔ ' : '☀ ') + ui.banner.title + (enemy ? ' ⚔' : ''), 446, 120, 30, '#fff8e7', 'center', 900);
  text(ctx, ui.banner.sub, 446, 145, 15, enemy ? '#ffd9c9' : '#b7e4c7', 'center', 700);
}

function drawPanel(ctx, state, ui) {
  ctx.fillStyle = PAPER;
  roundRect(ctx, PANEL_X, 92, PANEL_W, 608, 16); ctx.fill();
  ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2; ctx.stroke();
  const x = PANEL_X + 18;
  let y = 108;
  text(ctx, 'OBJECTIVE', x, y, 13, '#8a6d3b', 'left', 900);
  text(ctx, state.map.objective, x, y + 22, 18.5, INK, 'left', 900);
  y += 42;
  // Squad roster: all five pollinators, named, with HP and ability state.
  text(ctx, 'YOUR SQUAD · 5 POLLINATORS', x, y, 13, '#8a6d3b', 'left', 900);
  const roster = state.units.filter((u) => u.side === 'hero');
  const cellW = (PANEL_W - 24 - 24) / 5;
  roster.forEach((h, i) => {
    const cx0 = x - 6 + i * (cellW + 6);
    ctx.fillStyle = !h.alive ? '#d8cfc0' : ui.selected === h ? '#ffe9a8' : h.acted ? '#e9e2cf' : '#eafaf1';
    roundRect(ctx, cx0, y + 9, cellW, 68, 10); ctx.fill();
    ctx.strokeStyle = ui.selected === h ? '#fb8500' : '#b7d8c2';
    ctx.lineWidth = ui.selected === h ? 2.5 : 1.5; ctx.stroke();
    ctx.save();
    if (!h.alive || h.acted) ctx.globalAlpha = 0.45;
    drawUnitBody(ctx, h, cx0 + cellW / 2, y + 29, 0.54, 0);
    ctx.restore();
    text(ctx, h.alive ? h.name + ' ' + h.hp : h.name + ' DOWN', cx0 + cellW / 2, y + 56, 13, INK, 'center', 900);
    ctx.fillStyle = 'rgba(33,49,43,0.18)';
    roundRect(ctx, cx0 + 6, y + 64, cellW - 12, 5, 2.5); ctx.fill();
    ctx.fillStyle = h.hp / h.maxHp > 0.35 ? '#2e9e63' : '#ef476f';
    if (h.alive) { roundRect(ctx, cx0 + 6, y + 64, (cellW - 12) * h.hp / h.maxHp, 5, 2.5); ctx.fill(); }
    // v4 cooldownBadge: only a big ★ when the ability is READY;
    // v3's numbered cooldown discs were thumbnail clutter.
    if (h.alive && !h.acted && h.cooldown === 0) {
      ctx.fillStyle = '#7b5ea7';
      ctx.beginPath(); ctx.arc(cx0 + cellW - 11, y + 18, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, '★', cx0 + cellW - 11, y + 19, 14, '#ffffff', 'center', 900);
    }
    if (h.acted && h.alive) text(ctx, '✓', cx0 + 10, y + 19, 14, '#43655a', 'center', 900);
  });
  y += 82;
  // Turn order strip: heroes act, then the swarm answers.
  text(ctx, 'TURN ORDER — YOU FIRST, THEN THE SWARM', x, y, 13, '#8a6d3b', 'left', 900);
  y += 23;
  const order = [...heroesOf(state), ...foesOf(state)];
  order.slice(0, 11).forEach((u, i) => {
    const cx = x + 16 + i * 31;
    ctx.fillStyle = u.side === 'hero' ? '#d8f3dc' : '#ffe0d6';
    if (ui.selected === u) { ctx.fillStyle = '#ffe9a8'; }
    ctx.beginPath(); ctx.arc(cx, y, 14.5, 0, 7); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? '#2e7d6b' : '#d62828'; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, u.name[0], cx, y + 1, 15, INK, 'center', 900);
    if (u.acted && u.side === 'hero') {
      ctx.strokeStyle = 'rgba(33,49,43,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 9, y + 9); ctx.lineTo(cx + 9, y - 9); ctx.stroke();
    }
  });
  y += 24;

  const sel = ui.selected;
  if (sel) {
    ctx.fillStyle = sel.side === 'hero' ? '#eafaf1' : '#fff0e6';
    roundRect(ctx, x - 6, y - 16, PANEL_W - 24, 100, 12); ctx.fill();
    drawUnitBody(ctx, sel, x + 36, y + 32, sel.kind === 'queen' ? 0.7 : 0.95, 0);
    text(ctx, sel.title === sel.name ? sel.name : sel.name + ' · ' + sel.title, x + 78, y, 20, INK, 'left', 900);
    text(ctx, 'HP ' + sel.hp + '/' + sel.maxHp + '   ATK ' + sel.atk + '   DEF ' + sel.def + (sel.shield ? '+' + sel.shield : ''), x + 78, y + 25, 16.5, INK, 'left', 900);
    // v4: one bold stat line; terrain note dropped (board labels say it).
    text(ctx, 'MOVE ' + sel.move + ' · RANGE ' + (sel.range[0] === sel.range[1] ? sel.range[0] : sel.range[0] + '-' + sel.range[1]) + ' · HIT ' + sel.hit + '% · CRIT ' + sel.crit + '%', x + 78, y + 48, 13.5, '#43655a', 'left', 800);
    if (sel.side === 'foe') {
      text(ctx, '⚠ Intent: ' + (sel.intent || '—'), x + 78, y + 74, 16, '#b02318', 'left', 900);
    } else if (sel.ability) {
      const ready = sel.cooldown === 0 && !sel.acted;
      // cooldown pips: filled = charged, hollow = still cooling down
      const total = sel.ability.cooldown || 1;
      const pips = '●'.repeat(Math.max(0, total - sel.cooldown)) + '○'.repeat(Math.min(total, sel.cooldown));
      text(ctx, '[1] ★ ' + sel.ability.name + '  ' + pips + (sel.cooldown ? ' in ' + sel.cooldown : ready ? ' READY' : ''), x + 78, y + 74, 16, ready ? '#1b7a43' : '#8a6d3b', 'left', 900);
    }
    y += 100;
  }

  // Forecast box — the heart of the game: know the blow before you commit.
  if (ui.forecast && ui.forecastTarget && sel) {
    const f = ui.forecast, t = ui.forecastTarget;
    // v3: forecast is the hero panel — bigger type, gold frame, and an
    // HP outcome bar showing exactly where the target's HP lands.
    ctx.fillStyle = '#1b2a24';
    roundRect(ctx, x - 6, y - 14, PANEL_W - 24, 120, 12); ctx.fill();
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2.5; ctx.stroke();
    // v4: forecast numbers are the panel's headline — 20px, no fine print.
    fitText(ctx, '⚔ FORECAST  ' + sel.name + ' → ' + t.name, x + 10, y + 2, 17, PANEL_W - 44, '#ffd166');
    fitText(ctx, f.dmg + ' DMG · ' + f.hit + '% HIT · ' + f.crit + '% CRIT (' + f.critDmg + ')' + (f.lethal ? ' LETHAL!' : ''), x + 10, y + 30, 20, PANEL_W - 44, f.lethal ? '#ffd166' : '#ffffff');
    // v5 FLANK line: gold when the pincer is on, a quiet hint when it
    // is not — the bonus is never a surprise either way.
    if (f.flank) {
      fitText(ctx, '⚔ FLANK +3 DMG · +10 HIT — ' + f.flank.name + ' opposite!', x + 10, y + 55, 15.5, PANEL_W - 44, '#ffd166');
    } else {
      text(ctx, 'No flank — ally opposite the foe = +3 DMG', x + 10, y + 55, 14.5, '#9db8a8', 'left', 700);
    }
    const after = Math.max(0, t.hp - f.dmg);
    text(ctx, t.name + ' HP ' + t.hp + ' → ' + after, x + 10, y + 79, 16, '#ffb3ab', 'left', 900);
    const barX = x + 186, barW = PANEL_W - 24 - 186 - 18;
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, barX, y + 71, barW, 15, 7.5); ctx.fill();
    ctx.fillStyle = '#ef476f';
    if (after > 0) { roundRect(ctx, barX, y + 71, barW * after / t.maxHp, 15, 7.5); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,209,102,0.9)';
    const lostW = barW * Math.min(f.dmg, t.hp) / t.maxHp;
    if (lostW > 0) { roundRect(ctx, barX + barW * after / t.maxHp, y + 71, lostW, 15, 7.5); ctx.fill(); }
    text(ctx, f.counter ? '↩ Counter: ' + f.counter.dmg + ' dmg · ' + f.counter.hit + '% hit' + (f.counter.flank ? ' (flanked!)' : '') : '✓ No counter — out of ' + t.name + '\'s range', x + 10, y + 100, 16, '#b7e4c7', 'left', 900);
    y += 128;
  } else if (ui.campaignWon) {
    // v5 victory panel: the campaign summary replaces HOW TO PLAY —
    // the final frame reports the result instead of re-teaching rules.
    ctx.fillStyle = '#1b2a24';
    roundRect(ctx, x - 6, y - 14, PANEL_W - 24, 120, 12); ctx.fill();
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, '★ CAMPAIGN COMPLETE', x + 10, y + 4, 17, '#ffd166', 'left', 900);
    fitText(ctx, 'RANK ' + (ui.rank || 'S') + ' · Pollen ' + state.pollen + ' · ' + ui.totalTurns + ' turns', x + 10, y + 34, 20, PANEL_W - 44, '#ffffff');
    text(ctx, 'Kiln Queen defeated · 5/5 heroes standing', x + 10, y + 62, 15.5, '#b7e4c7', 'left', 900);
    text(ctx, '3 maps cleared — the garden blooms again.', x + 10, y + 86, 14.5, '#9db8a8', 'left', 700);
    y += 128;
  } else {
    ctx.fillStyle = '#f3ead2';
    roundRect(ctx, x - 6, y - 14, PANEL_W - 24, 120, 12); ctx.fill();
    text(ctx, 'HOW TO PLAY', x + 10, y + 2, 15, '#8a6d3b', 'left', 900);
    const lines = [
      'Click a hero: blue = move, red = attack.',
      'Hover a foe for the forecast, click to strike.',
      '⚔ FLANK: ally opposite a foe = +3 DMG, +10 HIT.',
      '⚠ callouts show who each foe will strike.',
      'Tab next · 1 ability · Space end turn.',
    ];
    lines.forEach((ln, i) => text(ctx, ln, x + 10, y + 26 + i * 19, 14.5, INK, 'left', 700));
    y += 128;
  }

  // Buttons (label auto-fits so nothing is ever clipped)
  ui.buttons = [];
  const bw = (PANEL_W - 44) / 2;
  const mkBtn = (id, label, bx, by, w, fill, enabled) => {
    ctx.fillStyle = enabled ? fill : '#cfc7ae';
    roundRect(ctx, bx, by, w, 40, 12); ctx.fill();
    ctx.font = '900 16px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(label).width;
    const size = tw > w - 16 ? Math.max(11, 16 * (w - 16) / tw) : 16;
    text(ctx, label, bx + w / 2, by + 21, size, '#ffffff', 'center', 900);
    if (enabled) ui.buttons.push({ id, x: bx, y: by, w, h: 40 });
  };
  const canAct = state.phase === 'player' && !state.over;
  if (state.over) {
    // v5: a finished map shows ONE big way forward, not four dead
    // buttons. (The board's own advance button stays too.)
    mkBtn('advance', ui.campaignWon ? '▶ PLAY AGAIN' : state.result === 'won' ? '▶ NEXT MAP' : '↻ RETRY MAP', x - 6, y, PANEL_W - 24, '#d62828', true);
    y += 46;
    mkBtn('restart', '↻ Restart map', x - 6, y, PANEL_W - 24, '#8a6d3b', true);
    y += 94;
  } else {
    mkBtn('ability', ui.abilityArmed ? '★ ARMED — pick target' : sel && sel.ability ? '★ ' + sel.ability.name : '★ Ability', x - 6, y, bw, ui.abilityArmed ? '#b02318' : '#7b5ea7', canAct && sel && sel.side === 'hero' && !sel.acted && sel.cooldown === 0);
    mkBtn('wait', 'Wait (W)', x - 6 + bw + 8, y, bw, '#43655a', canAct && sel && sel.side === 'hero' && !sel.acted);
    y += 46;
    mkBtn('endturn', state.phase === 'enemy' ? 'SWARM MOVING…' : '▶ END TURN  (Space)', x - 6, y, PANEL_W - 24, '#d62828', canAct);
    y += 46;
    mkBtn('undo', '↩ Undo move', x - 6, y, bw, '#0077b6', canAct && !!ui.undo);
    mkBtn('restart', '↻ Restart map', x - 6 + bw + 8, y, bw, '#8a6d3b', true);
    y += 48;
  }

  text(ctx, 'BATTLE LOG', x, y, 13, '#8a6d3b', 'left', 900);
  y += 19;
  state.log.slice(0, 2).forEach((ln) => {
    const shown = ln.length > 48 ? ln.slice(0, 48) + '…' : ln;
    text(ctx, '• ' + shown, x, y, 13.5, '#43655a', 'left', 700);
    y += 18;
  });
}

// Slash arcs and splash rings: the dramatic beat when a blow lands.
function drawFx(ctx, ui) {
  for (const r of ui.rings || []) {
    const t = r.age / 650;
    if (t > 1) continue;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.9;
    ctx.strokeStyle = r.color; ctx.lineWidth = 7 - t * 4;
    ctx.beginPath(); ctx.ellipse(r.x, r.y + 14, 30 + t * 118, 16 + t * 58, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(r.x, r.y + 14, 22 + t * 98, 12 + t * 47, 0, 0, 7); ctx.stroke();
    // v3 droplet crown around the splash ring
    ctx.fillStyle = r.color;
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + 0.3;
      ctx.beginPath();
      ctx.arc(r.x + Math.cos(a) * (30 + t * 118), r.y + 14 + Math.sin(a) * (16 + t * 58) - 8, 4.5, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const s of ui.slashes || []) {
    const t = s.age / 620;
    if (t > 1) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot || -0.7);
    ctx.globalAlpha = 1 - t * t;
    const R = (s.big ? 92 : 66) * (0.75 + t * 0.45);
    // crescent: gold body, white-hot core
    for (const [w, col] of [[21, '#ffb703'], [11, '#fff3b0'], [5, '#ffffff']]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, R, -1.15 + t * 0.5, 0.75 + t * 0.5); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
    for (let i = 0; i < 6; i++) {
      const a = -0.9 + i * 0.36;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (R - 6), Math.sin(a) * (R - 6));
      ctx.lineTo(Math.cos(a) * (R + 20), Math.sin(a) * (R + 20));
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawFloaters(ctx, ui) {
  for (const f of ui.floaters) {
    const a = Math.max(0, 1 - f.age / 1100);
    // v3: damage numbers pop — overshoot early, settle big
    const pop = 1 + Math.max(0, 0.35 - f.age / 500);
    const size = (f.big ? 47 : 35) * pop;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '900 ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(33,20,16,0.92)'; ctx.lineWidth = 10;
    const fy = f.y - f.age * 0.045;
    ctx.strokeText(f.text, f.x, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, fy);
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

// v3 rank medallion: a giant gold seal with the campaign rank letter —
// the victory frame's exclamation point, readable across the room.
function drawRankMedallion(ctx, rank, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  // ribbon tails
  ctx.fillStyle = '#b02318';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 18, 34); ctx.lineTo(dir * 44, 96); ctx.lineTo(dir * 20, 84);
    ctx.lineTo(dir * 6, 102); ctx.lineTo(dir * 2, 40);
    ctx.closePath(); ctx.fill();
  }
  const gold = ctx.createRadialGradient(-18, -20, 8, 0, 0, 66);
  gold.addColorStop(0, '#ffe9a8'); gold.addColorStop(0.55, '#ffb703'); gold.addColorStop(1, '#e07b00');
  ctx.fillStyle = gold;
  ctx.beginPath(); ctx.arc(0, 0, 64, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = 'rgba(124,74,3,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, 7); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.fillStyle = '#fff8e7';
    ctx.beginPath(); ctx.arc(Math.cos(a) * 58, Math.sin(a) * 58, 3.2, 0, 7); ctx.fill();
  }
  text(ctx, 'RANK', 0, -32, 17, '#7c4a03', 'center', 900);
  text(ctx, rank || 'S', 0, 14, 84, '#5a3200', 'center', 900);
  ctx.restore();
}

function drawEndScreen(ctx, state, ui) {
  if (!state.over && !ui.campaignWon) return;
  const won = ui.campaignWon || state.result === 'won';
  // v3: lighter dawn overlay + sunburst so victory glows instead of
  // muddying the board; defeat stays somber.
  ctx.fillStyle = won ? 'rgba(23,63,53,0.76)' : 'rgba(40,26,26,0.82)';
  ctx.fillRect(0, 80, 880, 640);
  if (won) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 80, 880, 640); ctx.clip();
    ctx.translate(440, 330);
    ctx.fillStyle = 'rgba(255,214,102,0.13)';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(560, -46); ctx.lineTo(560, 46);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // deterministic petal confetti (seeded positions, no Math.random)
    const cols = ['#ff8fab', '#ffd166', '#ffffff', '#c77dff', '#57cc99'];
    for (let i = 0; i < 36; i++) { // v4: half the confetti, heroes shine
      const px = 30 + ((i * 173) % 820), py = 96 + ((i * 211) % 590);
      ctx.save();
      ctx.translate(px, py); ctx.rotate(i * 0.9);
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 4, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
  }
  text(ctx, ui.campaignWon ? 'THE GARDEN BLOOMS AGAIN' : won ? 'MAP CLEARED!' : 'THE SQUAD HAS FALLEN', 420, 166, 50, '#fff8e7', 'center', 900);
  const sub = ui.campaignWon
    ? 'Kiln Queen defeated · Pollen ' + state.pollen + ' · ' + ui.totalTurns + ' turns · 5/5 heroes standing'
    : won
      ? state.map.name + ' cleared in ' + state.turn + ' turns · Pollen ' + state.pollen
      : 'The ember swarm takes ' + state.map.name + '. Replan the grove line and retry.';
  text(ctx, sub, 420, 206, 19, '#d8f3dc', 'center', 800);
  if (ui.campaignWon) drawRankMedallion(ctx, ui.rank, 766, 318);
  // The five heroes, big and named, standing over the fallen Queen.
  const heroes = state.units.filter((u) => u.side === 'hero');
  heroes.forEach((h, i) => {
    const cx = 122 + i * 130, cy = 340;
    ctx.save();
    if (!h.alive) ctx.globalAlpha = 0.35;
    drawUnitBody(ctx, h, cx, cy, 1.7, i * 400);
    ctx.restore();
    const label = h.alive ? h.name + '  ' + h.hp + '/' + h.maxHp : h.name + ' DOWN';
    ctx.font = '900 15px "Trebuchet MS", Verdana, sans-serif';
    const pw = ctx.measureText(label).width + 20;
    ctx.fillStyle = 'rgba(23,63,53,0.94)';
    roundRect(ctx, cx - pw / 2, cy + 56, pw, 27, 13); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, label, cx, cy + 70, 15, '#ffffff', 'center', 900);
  });
  const queen = state.units.find((u) => u.kind === 'queen');
  if (ui.campaignWon && queen) {
    ctx.save();
    ctx.translate(392, 532);
    ctx.rotate(1.45);
    ctx.globalAlpha = 0.95;
    drawUnitBody(ctx, queen, 0, 0, 1.55, 0);
    ctx.restore();
    text(ctx, '★ KILN QUEEN — DEFEATED', 392, 622, 19, '#ffd166', 'center', 900);
  }
  ui.buttons = ui.buttons || [];
  const label = ui.campaignWon ? '▶ PLAY AGAIN' : won ? '▶ NEXT MAP' : '↻ RETRY MAP';
  ctx.fillStyle = '#ffb703';
  roundRect(ctx, 640, 628, 216, 52, 14); ctx.fill();
  ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, label, 748, 655, 21, INK, 'center', 900);
  ui.buttons.push({ id: 'advance', x: 640, y: 628, w: 216, h: 52 });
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
  // v5: labels ride over the move/attack washes so they stay legible.
  drawTerrainLabels(ctx, state, ui);
  drawUnits(ctx, state, ui, time);
  drawFlankPincer(ctx, ui);
  drawRangeLegend(ctx, state, ui);
  drawBossBar(ctx, state);
  drawPanel(ctx, state, ui);
  drawFx(ctx, ui);
  drawFloaters(ctx, ui);
  drawBanner(ctx, ui);
  drawEndScreen(ctx, state, ui);
}

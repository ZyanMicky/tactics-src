// Sunpetal Command — controller. Mouse and keyboard command five
// pollinator heroes across three maps; every strike is forecast first,
// every enemy telegraphs its intent, and the swarm answers as one phase.

import { TILE, COLS, ROWS, BOARD_X, BOARD_Y } from './config.js';
import {
  newBattle, reachableTiles, attackTiles, forecast, resolveAttack,
  planEnemy, refreshIntents, startPlayerPhase, checkEnd, campaignRank,
  heroesOf, foesOf, unitAt, canHit,
} from './engine.js';
import { draw, tileCenter } from './render.js';
import { unlockAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let mapIndex = 0;
let carry = null;
let totalTurns = 0;
let state = newBattle(0, null);
refreshIntents(state);
state.log.unshift(state.map.intro);
state.log.unshift('Turn 1 — click a hero. Blue = move, red = attack range.');

const ui = {
  selected: null, reach: null, attackTiles: null, path: null,
  cursor: { x: 1, y: 6 }, forecast: null, forecastTarget: null,
  floaters: [], particles: [], slashes: [], rings: [], buttons: [], banner: null,
  undo: null, abilityArmed: false, campaignWon: false, rank: '', totalTurns: 0,
};

let enemyQueue = [];
let enemyTimer = 0;
let animating = null;

function select(unit) {
  ui.selected = unit;
  ui.abilityArmed = false;
  ui.forecast = null;
  ui.forecastTarget = null;
  if (unit && unit.side === 'hero' && !unit.acted && state.phase === 'player') {
    ui.reach = unit.moved ? new Map([[unit.x + ',' + unit.y, { cost: 0, path: [{ x: unit.x, y: unit.y }] }]])
      : reachableTiles(state, unit);
    ui.attackTiles = attackTiles(state, unit);
  } else {
    ui.reach = null;
    ui.attackTiles = unit ? attackTiles(state, unit) : null;
  }
  if (unit) ui.cursor = { x: unit.x, y: unit.y };
}

// v3: seeded particle bursts — same blow, same sparks, every run.
// (Deterministic staging: screenshots and replays match frame for frame.)
let burstSeed = 1234567;
function burstRand() {
  burstSeed = (burstSeed * 1103515245 + 12345) % 2147483648;
  return burstSeed / 2147483648;
}
function burst(x, y, color, n) {
  burstSeed = 987654321 + Math.round(x * 31 + y * 17 + (n || 14) * 131);
  for (let i = 0; i < (n || 14); i++) {
    const a = burstRand() * Math.PI * 2;
    const sp = 0.6 + burstRand() * 2.2;
    ui.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
      r: 2 + burstRand() * 3.5, color, age: 0, life: 550 + burstRand() * 450,
    });
  }
}

function showEvents(events) {
  for (const e of events) {
    const { cx, cy } = tileCenter(e.unit.x, e.unit.y);
    const color = e.type === 'miss' ? '#ffffff' : e.type === 'crit' ? '#ffd166' : e.type === 'heal' ? '#57cc99' : '#ff5d5d';
    ui.floaters.push({ text: e.text, x: cx, y: cy - 52, color, age: 0, big: e.type === 'crit' || e.type === 'fall' });
    if (e.type === 'hit' || e.type === 'crit') {
      // Slash arc across the victim: every landed blow reads dramatically.
      ui.slashes.push({ x: cx, y: cy - 4, age: 0, big: e.type === 'crit', rot: -0.7 + ((e.unit.uid * 37) % 10) * 0.05 });
      burst(cx, cy, '#ffb703', e.type === 'crit' ? 26 : 16);
      sfx[e.type === 'crit' ? 'crit' : 'hit']();
    }
    if (e.type === 'miss') sfx.miss();
    if (e.type === 'fall') { burst(cx, cy, '#e4572e', 26); sfx.fall(); }
    if (e.type === 'heal') { burst(cx, cy, '#57cc99'); sfx.heal(); }
  }
}

function afterHeroActs(hero) {
  ui.undo = null;
  ui.abilityArmed = false;
  if (state.over) { onMapEnd(); return; }
  const next = heroesOf(state).find((h) => !h.acted);
  select(next || hero);
  if (!next) state.log.unshift('All heroes have acted — press Space to end the turn.');
}

function heroAttack(hero, foe, opts) {
  const events = resolveAttack(state, hero, foe, opts || {});
  showEvents(events);
  hero.acted = true;
  if (opts && opts.dashAgain && hero.alive && !state.over) {
    hero.acted = false;
    hero.moved = false;
    state.log.unshift('Pippa stings and darts away — she may move again!');
    select(hero);
    return;
  }
  afterHeroActs(hero);
}

function useAbility(hero, targetUnit, tile) {
  const name = hero.ability.name;
  hero.cooldown = hero.ability.cooldown;
  sfx.ability();
  if (name === 'Shieldwall') {
    hero.shield = 4;
    for (const ally of heroesOf(state)) {
      if (Math.abs(ally.x - hero.x) + Math.abs(ally.y - hero.y) === 1) ally.shield = 4;
    }
    const { cx, cy } = tileCenter(hero.x, hero.y);
    burst(cx, cy, '#48cae4', 22);
    ui.floaters.push({ text: 'SHIELDWALL +4 DEF', x: cx, y: cy - 40, color: '#caf0f8', age: 0, big: true });
    state.log.unshift('Bram raises Shieldwall: +4 DEF for him and adjacent allies.');
    hero.acted = true;
    afterHeroActs(hero);
  } else if (name === 'Pollen Mend') {
    const healed = Math.min(9, targetUnit.maxHp - targetUnit.hp);
    targetUnit.hp += healed;
    showEvents([{ type: 'heal', unit: targetUnit, text: '+' + healed + ' HP' }]);
    state.log.unshift('Lumen mends ' + targetUnit.name + ' for ' + healed + ' HP.');
    hero.acted = true;
    afterHeroActs(hero);
  } else if (name === 'Splash Croak') {
    const events = [];
    for (const foe of foesOf(state)) {
      if (Math.abs(foe.x - tile.x) + Math.abs(foe.y - tile.y) <= 1) {
        foe.hp -= 6;
        foe.flash = 1;
        events.push({ type: 'hit', unit: foe, text: 'SPLASH -6' });
        if (foe.hp <= 0) {
          foe.hp = 0; foe.alive = false; state.kills++; state.pollen += 12;
          events.push({ type: 'fall', unit: foe, text: 'FALLEN' });
        }
      }
    }
    const { cx, cy } = tileCenter(tile.x, tile.y);
    burst(cx, cy, '#7fd4e8', 30);
    ui.rings.push({ x: cx, y: cy, age: 0, color: '#48cae4' });
    showEvents(events);
    state.log.unshift('Tiko croaks a splash over the swarm!');
    checkEnd(state);
    hero.acted = true;
    afterHeroActs(hero);
  } else if (name === 'Sun Arrow') {
    state.log.unshift('Sora looses a Sun Arrow — cover means nothing.');
    heroAttack(hero, targetUnit, { ignoreCover: true, bonus: 2 });
  } else if (name === 'Sting Dash') {
    heroAttack(hero, targetUnit, { bonus: 4, dashAgain: true });
  }
}

function armAbility() {
  const hero = ui.selected;
  if (!hero || hero.side !== 'hero' || hero.acted || hero.cooldown > 0 || state.phase !== 'player') return;
  if (hero.ability.name === 'Shieldwall') { useAbility(hero); return; }
  ui.abilityArmed = true;
  const hints = {
    'Pollen Mend': 'Click an ally within range 3 to mend.',
    'Splash Croak': 'Click a foe: splash hits it and its neighbours.',
    'Sun Arrow': 'Click a foe in range: piercing shot, +2 damage.',
    'Sting Dash': 'Click an adjacent foe: +4 damage, then move again.',
  };
  state.log.unshift(hints[hero.ability.name] || 'Choose a target.');
  sfx.select();
}

function moveHero(hero, x, y, path) {
  ui.undo = { hero, x: hero.x, y: hero.y };
  hero.x = x; hero.y = y; hero.moved = true;
  animating = { unit: hero, path: path && path.length > 1 ? path : null, t: 0 };
  sfx.move();
  select(hero);
  ui.undo = ui.undo; // keep undo across re-select
  refreshIntents(state);
}

function clickTile(x, y) {
  if (state.phase !== 'player' || state.over) return;
  ui.cursor = { x, y };
  const clicked = unitAt(state, x, y);
  const sel = ui.selected;

  if (ui.abilityArmed && sel && sel.side === 'hero') {
    const name = sel.ability.name;
    if (name === 'Pollen Mend' && clicked && clicked.side === 'hero'
      && Math.abs(clicked.x - sel.x) + Math.abs(clicked.y - sel.y) <= 3) {
      useAbility(sel, clicked); return;
    }
    if ((name === 'Sun Arrow' || name === 'Sting Dash') && clicked && clicked.side === 'foe' && canHit(sel, clicked)) {
      useAbility(sel, clicked); return;
    }
    if (name === 'Splash Croak' && clicked && clicked.side === 'foe'
      && Math.abs(clicked.x - x) + Math.abs(clicked.y - y) === 0
      && Math.abs(clicked.x - sel.x) + Math.abs(clicked.y - sel.y) <= 3) {
      useAbility(sel, clicked, { x, y }); return;
    }
    ui.abilityArmed = false;
  }

  if (sel && sel.side === 'hero' && !sel.acted && clicked && clicked.side === 'foe' && canHit(sel, clicked)) {
    heroAttack(sel, clicked);
    return;
  }
  if (sel && sel.side === 'hero' && !sel.acted && !sel.moved && ui.reach && ui.reach.has(x + ',' + y)
    && !(x === sel.x && y === sel.y)) {
    moveHero(sel, x, y, ui.reach.get(x + ',' + y).path);
    return;
  }
  if (clicked) { select(clicked); sfx.select(); }
}

function endTurn() {
  if (state.phase !== 'player' || state.over) return;
  state.phase = 'enemy';
  ui.banner = { title: 'ENEMY PHASE', sub: 'The ember swarm answers…' };
  setTimeout(() => { ui.banner = null; }, 1100);
  sfx.turn();
  enemyQueue = foesOf(state).slice();
  enemyTimer = 650;
  ui.reach = null; ui.attackTiles = null; ui.forecast = null; ui.forecastTarget = null;
}

function stepEnemy() {
  const foe = enemyQueue.shift();
  if (!foe) {
    if (!state.over) {
      startPlayerPhase(state);
      ui.banner = { title: 'TURN ' + state.turn, sub: 'Dawn breaks. Your move, Commander.' };
      setTimeout(() => { ui.banner = null; }, 1100);
      sfx.turn();
      const first = heroesOf(state).find((h) => !h.acted);
      if (first) select(first);
    } else onMapEnd();
    return;
  }
  if (!foe.alive) { enemyTimer = 60; return; }
  select(foe);
  const plan = planEnemy(state, foe);
  foe.x = plan.x; foe.y = plan.y;
  animating = { unit: foe, path: plan.path && plan.path.length > 1 ? plan.path : null, t: 0 };
  if (plan.action === 'attack' && plan.target && plan.target.alive) {
    const events = resolveAttack(state, foe, plan.target);
    setTimeout(() => showEvents(events), 340);
    enemyTimer = 780;
  } else {
    enemyTimer = 420;
  }
  if (state.over) enemyQueue = [];
}

function onMapEnd() {
  totalTurns += state.turn;
  ui.totalTurns = totalTurns;
  if (state.result === 'won') {
    sfx.win();
    if (mapIndex === 2) {
      ui.campaignWon = true;
      ui.rank = campaignRank(state, totalTurns, heroesOf(state).length);
    }
  } else sfx.lose();
}

function advance() {
  if (ui.campaignWon) {
    mapIndex = 0; carry = null; totalTurns = 0; ui.campaignWon = false;
    state = newBattle(0, null);
  } else if (state.result === 'won') {
    carry = state.units.filter((u) => u.side === 'hero').map((u) => (u.alive ? u.hp : 10));
    mapIndex++;
    state = newBattle(mapIndex, carry);
  } else {
    state = newBattle(mapIndex, carry);
  }
  refreshIntents(state);
  ui.undo = null;
  state.log.unshift(state.map.intro);
  state.log.unshift(state.map.name + ' — ' + state.map.objective + '.');
  const first = heroesOf(state)[0];
  if (first) select(first);
}

function restartMap() {
  state = newBattle(mapIndex, carry);
  refreshIntents(state);
  ui.campaignWon = false;
  ui.undo = null;
  state.log.unshift(state.map.name + ' restarted. ' + state.map.objective + '.');
  select(heroesOf(state)[0]);
}

function handleButton(id) {
  unlockAudio();
  if (id === 'endturn') endTurn();
  else if (id === 'ability') armAbility();
  else if (id === 'wait') {
    const hero = ui.selected;
    if (hero && hero.side === 'hero' && !hero.acted) {
      hero.acted = true;
      state.log.unshift(hero.name + ' waits, watching the swarm.');
      afterHeroActs(hero);
    }
  } else if (id === 'undo' && ui.undo) {
    const { hero, x, y } = ui.undo;
    hero.x = x; hero.y = y; hero.px = x; hero.py = y; hero.moved = false;
    ui.undo = null;
    select(hero);
    refreshIntents(state);
    state.log.unshift(hero.name + ' steps back. Move undone.');
  } else if (id === 'restart') restartMap();
  else if (id === 'advance') advance();
}

function canvasPos(evt) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - r.left) * (canvas.width / r.width),
    y: (evt.clientY - r.top) * (canvas.height / r.height),
  };
}

canvas.addEventListener('pointerdown', (evt) => {
  unlockAudio();
  const p = canvasPos(evt);
  for (const b of ui.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  const tx = Math.floor((p.x - BOARD_X) / TILE);
  const ty = Math.floor((p.y - BOARD_Y) / TILE);
  if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) clickTile(tx, ty);
});

canvas.addEventListener('pointermove', (evt) => {
  const p = canvasPos(evt);
  const tx = Math.floor((p.x - BOARD_X) / TILE);
  const ty = Math.floor((p.y - BOARD_Y) / TILE);
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) { ui.path = null; return; }
  ui.cursor = { x: tx, y: ty };
  const sel = ui.selected;
  ui.path = sel && ui.reach && ui.reach.has(tx + ',' + ty) ? ui.reach.get(tx + ',' + ty).path : null;
  const hovered = unitAt(state, tx, ty);
  if (sel && sel.side === 'hero' && !sel.acted && hovered && hovered.side === 'foe' && canHit(sel, hovered)) {
    const opts = ui.abilityArmed && sel.ability.name === 'Sun Arrow' ? { ignoreCover: true, bonus: 2 }
      : ui.abilityArmed && sel.ability.name === 'Sting Dash' ? { bonus: 4 } : {};
    ui.forecast = forecast(state, sel, hovered, opts);
    ui.forecastTarget = hovered;
  } else if (!ui.abilityArmed) {
    ui.forecast = null;
    ui.forecastTarget = null;
  }
});

window.addEventListener('keydown', (evt) => {
  unlockAudio();
  const k = evt.key.toLowerCase();
  if (k === ' ') { evt.preventDefault(); endTurn(); }
  else if (k === 'tab') {
    evt.preventDefault();
    const ready = heroesOf(state).filter((h) => !h.acted);
    if (ready.length) {
      const idx = ready.indexOf(ui.selected);
      select(ready[(idx + 1) % ready.length]);
      sfx.select();
    }
  } else if (k === '1') armAbility();
  else if (k === 'w') handleButton('wait');
  else if (k === 'u') handleButton('undo');
  else if (k === 'm') { state.log.unshift(toggleMute() ? 'Sound off.' : 'Sound on.'); }
  else if (k.startsWith('arrow')) {
    evt.preventDefault();
    const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    ui.cursor = {
      x: Math.max(0, Math.min(COLS - 1, ui.cursor.x + d[0])),
      y: Math.max(0, Math.min(ROWS - 1, ui.cursor.y + d[1])),
    };
    const sel = ui.selected;
    const hovered = unitAt(state, ui.cursor.x, ui.cursor.y);
    if (sel && sel.side === 'hero' && hovered && hovered.side === 'foe' && canHit(sel, hovered)) {
      ui.forecast = forecast(state, sel, hovered);
      ui.forecastTarget = hovered;
    }
  } else if (k === 'enter') clickTile(ui.cursor.x, ui.cursor.y);
});

// ---- staged screenshot states: real battles, posed mid-action ----
function stageShot(n) {
  if (n === 1) {
    // Cover: the real boss encounter on map 3, mid-battle. Pippa has just
    // crit the Kiln Queen with Sting Dash from a sunpatch while Bram
    // flanks her from the opposite tile (slash + CRIT -23 still on
    // screen, gold pincer chevrons squeezing the Queen); her forecast
    // for the follow-up, every foe's intent callout and the labeled
    // terrain all read in one frame.
    mapIndex = 2;
    state = newBattle(2, [26, 20, 18, 21, 22]);
    state.turn = 5;
    const pos = { Bram: [7, 3], Pippa: [5, 3], Sora: [2, 2], Lumen: [1, 6], Tiko: [5, 6] };
    const hp = { Bram: 24, Pippa: 19, Sora: 17, Lumen: 21, Tiko: 22 };
    for (const h of heroesOf(state)) {
      const p = pos[h.name]; h.x = h.px = p[0]; h.y = h.py = p[1]; h.hp = hp[h.name];
    }
    const byKind = (kind, nth) => state.units.filter((u) => u.kind === kind)[nth || 0];
    const queen = byKind('queen');
    const court = [
      [queen, 6, 3, 23], [byKind('brute', 1), 9, 4, 26],
      [byKind('spitter', 1), 9, 1, 14], [byKind('wisp', 1), 9, 6, 13],
      [byKind('mite'), 10, 3, 9],
    ];
    for (const f of foesOf(state)) { f.alive = false; f.hp = 0; }
    for (const [f, x, y, fhp] of court) { f.alive = true; f.x = f.px = x; f.y = f.py = y; f.hp = fhp; }
    state.pollen = 132; state.kills = 3;
    refreshIntents(state);
    const pippa = heroesOf(state).find((h) => h.name === 'Pippa');
    select(pippa);
    ui.abilityArmed = true;
    ui.forecast = forecast(state, pippa, queen, { bonus: 4 });
    ui.forecastTarget = queen;
    ui.cursor = { x: queen.x, y: queen.y };
    const qc = tileCenter(queen.x, queen.y);
    ui.slashes.push({ x: qc.cx, y: qc.cy - 6, age: 110, big: true, rot: -0.65 });
    ui.floaters.push({ text: 'CRIT -23', x: qc.cx + 132, y: qc.cy - 164, color: '#ffd166', age: 60, big: true });
    burst(qc.cx, qc.cy, '#ffb703', 22);
    // v3 staging: varied ability cooldowns (★ ready vs numbered discs in
    // the roster), Bram's Shieldwall ring up, and Pippa's blue move-range
    // + retreat path previewed so blue/red/⚠ all read in the cover frame.
    const cd = { Bram: 2, Pippa: 0, Sora: 0, Lumen: 1, Tiko: 0 };
    for (const h of heroesOf(state)) h.cooldown = cd[h.name] || 0;
    heroesOf(state).find((h) => h.name === 'Bram').shield = 4;
    ui.path = [{ x: 5, y: 3 }, { x: 4, y: 3 }, { x: 4, y: 2 }];
    state.log = [
      'Pippa crits the Kiln Queen for 23 — FLANK with Bram!',
      'Forecast: the follow-up sting, counter included.',
      'Red callouts: who each foe will strike next.',
    ];
  } else if (n === 2) {
    // Enemy phase on Dawn Meadow: the swarm answers, banner up top.
    state.turn = 3;
    const pos = { Bram: [3, 4], Pippa: [5, 5], Sora: [3, 2], Lumen: [2, 5], Tiko: [4, 6] };
    for (const h of heroesOf(state)) { const p = pos[h.name]; h.x = h.px = p[0]; h.y = h.py = p[1]; }
    const foes = foesOf(state);
    const fpos = [[6, 5], [7, 3], [8, 5], [9, 2], [7, 6], [9, 6]];
    foes.forEach((f, i) => { f.x = f.px = fpos[i][0]; f.y = f.py = fpos[i][1]; });
    foes[0].hp = 9; foes[1].hp = 12;
    heroesOf(state)[0].hp = 24;
    state.pollen = 36; state.kills = 0;
    refreshIntents(state);
    state.phase = 'enemy';
    ui.banner = { title: 'ENEMY PHASE', sub: 'The ember swarm answers…' };
    const bram = heroesOf(state).find((h) => h.name === 'Bram');
    select(foes[1]);
    const { cx, cy } = tileCenter(bram.x, bram.y);
    ui.slashes.push({ x: cx - 8, y: cy - 20, age: 130, big: false, rot: 0.55 });
    ui.floaters.push({ text: '-5', x: cx + 34, y: cy - 62, color: '#ff5d5d', age: 80, big: true });
    const p2 = tileCenter(foes[0].x, foes[0].y);
    ui.floaters.push({ text: 'MISS', x: p2.cx + 96, y: p2.cy - 118, color: '#ffffff', age: 120, big: false });
    burst(cx, cy, '#ffb703', 18);
    // v3: cooldown discs + Bram's shield ring visible under fire
    const cd2 = { Bram: 1, Pippa: 0, Sora: 2, Lumen: 0, Tiko: 3 };
    for (const h of heroesOf(state)) h.cooldown = cd2[h.name] || 0;
    bram.shield = 4;
    state.log = [
      'Ember Mite hits Bram for 5 — grove cover softened it.',
      'Cinder Spitter misses Pippa at 78% to hit.',
      'Smoke Wisp hunts Lumen, your weakest hero.',
    ];
  } else if (n === 3) {
    mapIndex = 1;
    state = newBattle(1, [26, 20, 18, 21, 22]);
    state.turn = 4;
    const pos = { Bram: [3, 4], Pippa: [3, 6], Sora: [2, 2], Lumen: [2, 5], Tiko: [6, 5] };
    for (const h of heroesOf(state)) { const p = pos[h.name]; h.x = h.px = p[0]; h.y = h.py = p[1]; }
    const foes = foesOf(state);
    const fpos = [[8, 1], [9, 5], [9, 3], [7, 4], [7, 5], [10, 6], [10, 1]];
    foes.forEach((f, i) => { f.x = f.px = fpos[i][0]; f.y = f.py = fpos[i][1]; });
    foes[3].hp = 26; foes[4].hp = 10;
    state.pollen = 84;
    refreshIntents(state);
    const tiko = heroesOf(state).find((h) => h.name === 'Tiko');
    select(tiko);
    ui.abilityArmed = true;
    ui.forecast = forecast(state, tiko, foes[3]);
    ui.forecastTarget = foes[3];
    ui.cursor = { x: foes[3].x, y: foes[3].y };
    // Splash Croak just landed on the brute and the mite beside it.
    const bc = tileCenter(foes[3].x, foes[3].y);
    ui.rings.push({ x: bc.cx, y: bc.cy, age: 300, color: '#48cae4' });
    ui.rings.push({ x: bc.cx, y: bc.cy, age: 120, color: '#caf0f8' });
    // v3: Tiko's Splash Croak just spent (cooldown 3 disc), others varied
    const cd3 = { Bram: 0, Pippa: 1, Sora: 0, Lumen: 2, Tiko: 3 };
    for (const h of heroesOf(state)) h.cooldown = cd3[h.name] || 0;
    tiko.cooldown = 0; // forecast panel shows READY for the armed croak
    ui.floaters.push({ text: 'SPLASH -6', x: bc.cx - 88, y: bc.cy - 124, color: '#caf0f8', age: 60, big: true });
    const mc = tileCenter(foes[4].x, foes[4].y);
    ui.floaters.push({ text: '-6', x: mc.cx + 66, y: mc.cy + 2, color: '#ff5d5d', age: 90, big: false });
    burst(bc.cx, bc.cy, '#7fd4e8', 26);
    state.log = [
      'Splash Croak: brute and mite soaked for 6 each.',
      'The pond squeezed them together — POND SLOW.',
      'Red callouts: who each foe will strike.',
    ];
  } else if (n === 4) {
    mapIndex = 2;
    state = newBattle(2, [28, 21, 19, 20, 23]);
    state.turn = 7;
    state.pollen = 268;
    for (const f of foesOf(state)) { f.alive = false; f.hp = 0; }
    state.over = true; state.result = 'won'; state.phase = 'won';
    ui.campaignWon = true;
    ui.rank = 'S';
    ui.totalTurns = 16;
    const pos = { Bram: [4, 4], Pippa: [6, 4], Sora: [3, 3], Lumen: [5, 5], Tiko: [7, 5] };
    const hp = { Bram: 22, Pippa: 18, Sora: 15, Lumen: 20, Tiko: 19 };
    for (const h of heroesOf(state)) { const p = pos[h.name]; h.x = h.px = p[0]; h.y = h.py = p[1]; h.hp = hp[h.name]; }
    select(heroesOf(state)[0]);
    state.log = ['Kiln Queen falls! The garden blooms again.', 'Rank S — every hero standing.'];
  }
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) stageShot(Number(shotParam));
else select(heroesOf(state)[0]);

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  // unit gliding along paths / toward tiles
  for (const u of state.units) {
    if (animating && animating.unit === u && animating.path) {
      animating.t += dt / 90;
      const path = animating.path;
      const seg = Math.min(path.length - 2, Math.floor(animating.t));
      const frac = Math.min(1, animating.t - seg);
      if (seg >= 0 && path[seg + 1]) {
        u.px = path[seg].x + (path[seg + 1].x - path[seg].x) * frac;
        u.py = path[seg].y + (path[seg + 1].y - path[seg].y) * frac;
      }
      if (animating.t >= path.length - 1) { u.px = u.x; u.py = u.y; animating = null; }
    } else {
      u.px += (u.x - u.px) * Math.min(1, dt / 90);
      u.py += (u.y - u.py) * Math.min(1, dt / 90);
    }
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 300);
    if (u.lunge > 0) u.lunge = Math.max(0, u.lunge - dt / 260);
  }
  if (!shotParam) {
    // Staged screenshot states freeze mid-action; real play ages the fx.
    for (const f of ui.floaters) f.age += dt;
    ui.floaters = ui.floaters.filter((f) => f.age < 1150);
    for (const s of ui.slashes) s.age += dt;
    ui.slashes = ui.slashes.filter((s) => s.age < 700);
    for (const r of ui.rings) r.age += dt;
    ui.rings = ui.rings.filter((r) => r.age < 750);
    for (const p of ui.particles) {
      p.age += dt; p.x += p.vx; p.y += p.vy; p.vy += 0.05;
    }
    ui.particles = ui.particles.filter((p) => p.age < p.life);
  }
  if (state.phase === 'enemy' && !shotParam) {
    enemyTimer -= dt;
    if (enemyTimer <= 0) stepEnemy();
  }
  draw(ctx, state, ui, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__sunpetal = { get state() { return state; }, ui, clickTile, endTurn, select, stageShot };

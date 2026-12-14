// Tactics engine: movement ranges, damage forecasts, combat resolution
// and the enemy brain. Pure logic — rendering and input live elsewhere,
// so the forecast the player reads is computed by the same code that
// resolves the blow.

import { COLS, ROWS, HEROES, ENEMIES, terrainAt, manhattan } from './config.js';
import { MAPS } from './maps.js';

let uid = 1;

export function makeUnit(spec, side, x, y) {
  return {
    uid: uid++, side, x, y, px: x, py: y,
    name: spec.name, title: spec.title || spec.name, kind: spec.kind,
    color: spec.color, accent: spec.accent, blurb: spec.blurb,
    hp: spec.hp, maxHp: spec.hp, atk: spec.atk, def: spec.def,
    move: spec.move, range: spec.range, hit: spec.hit, crit: spec.crit,
    ability: spec.ability || null, cooldown: 0, shield: 0,
    acted: false, moved: false, alive: true, flash: 0, lunge: 0,
    intent: '', intentTarget: null,
  };
}

export function newBattle(mapIndex, carry) {
  const map = MAPS[mapIndex];
  const heroes = HEROES.map((spec, i) => {
    const u = makeUnit(spec, 'hero', map.heroes[i][0], map.heroes[i][1]);
    if (carry && carry[i] != null) u.hp = Math.max(1, Math.min(u.maxHp, carry[i] + 8));
    return u;
  });
  const foes = map.foes.map(([kind, x, y]) => makeUnit(ENEMIES[kind], 'foe', x, y));
  return {
    map, mapIndex, units: [...heroes, ...foes],
    turn: 1, phase: 'player', log: [], pollen: 0, kills: 0,
    seed: 1234567 + mapIndex * 99991, over: false, result: null,
  };
}

export function rng(state) {
  state.seed = (state.seed * 1103515245 + 12345) & 0x7fffffff;
  return state.seed / 0x7fffffff;
}

export const heroesOf = (s) => s.units.filter((u) => u.side === 'hero' && u.alive);
export const foesOf = (s) => s.units.filter((u) => u.side === 'foe' && u.alive);
export const unitAt = (s, x, y) => s.units.find((u) => u.alive && u.x === x && u.y === y);

// Dijkstra over terrain costs. Allies can be passed through, enemies block,
// nobody may stop on an occupied tile. Returns Map "x,y" -> {cost, path}.
export function reachableTiles(state, unit, budget) {
  const limit = budget == null ? unit.move : budget;
  const best = new Map();
  const startKey = unit.x + ',' + unit.y;
  best.set(startKey, { cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    const curEntry = best.get(cur.x + ',' + cur.y);
    if (!curEntry || cur.cost > curEntry.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const terr = terrainAt(state.map, x, y);
      if (terr.cost >= 99) continue;
      const occupant = unitAt(state, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terr.cost;
      if (cost > limit) continue;
      const key = x + ',' + y;
      const prev = best.get(key);
      if (!prev || cost < prev.cost) {
        best.set(key, { cost, path: [...curEntry.path, { x, y }] });
        queue.push({ x, y, cost });
      }
    }
  }
  for (const [key] of best) {
    const [x, y] = key.split(',').map(Number);
    const occupant = unitAt(state, x, y);
    if (occupant && occupant !== unit) best.delete(key);
  }
  return best;
}

// Tiles a unit could strike from where it stands (range ring, stones block
// only the tile itself — shots arc over the meadow but not through stone).
export function attackTiles(state, unit, from) {
  const origin = from || unit;
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - origin.x) + Math.abs(y - origin.y);
    if (d >= unit.range[0] && d <= unit.range[1] && terrainAt(state.map, x, y).cost < 99) {
      tiles.push({ x, y });
    }
  }
  return tiles;
}

export function canHit(attacker, defender) {
  const d = manhattan(attacker, defender);
  return d >= attacker.range[0] && d <= attacker.range[1];
}

// v5 FLANK: when an ally of the attacker stands on the tile directly
// opposite the defender (the defender is sandwiched between them), the
// strike gains +3 DMG and +10 HIT. One rule, both sides — the swarm
// flanks you right back, and the forecast says so before you commit.
export function flankAlly(state, attacker, defender) {
  const dx = defender.x - attacker.x, dy = defender.y - attacker.y;
  if (dx === 0 && dy === 0) return null;
  const ox = Math.abs(dx) >= Math.abs(dy) ? defender.x + Math.sign(dx) : defender.x;
  const oy = Math.abs(dx) >= Math.abs(dy) ? defender.y : defender.y + Math.sign(dy);
  const ally = unitAt(state, ox, oy);
  return ally && ally.side === attacker.side && ally.uid !== attacker.uid ? ally : null;
}

// The forecast: damage, hit chance, crit chance, and the counter-blow the
// defender would answer with. Terrain on both tiles and any FLANK are
// folded in, and the reasons are spelled out so a miss never feels
// arbitrary. strike() resolves through this same function, so the
// numbers shown are the numbers rolled.
export function forecast(state, attacker, defender, opts) {
  const o = opts || {};
  const aTerr = terrainAt(state.map, attacker.x, attacker.y);
  const dTerr = terrainAt(state.map, defender.x, defender.y);
  const cover = o.ignoreCover ? 0 : dTerr.cover;
  const flank = flankAlly(state, attacker, defender);
  const dmg = Math.max(1, attacker.atk + aTerr.atk + (o.bonus || 0) + (flank ? 3 : 0)
    - defender.def - defender.shield - cover);
  const hit = Math.max(35, Math.min(100,
    attacker.hit + aTerr.hit + (flank ? 10 : 0) - (o.ignoreCover ? 0 : cover * 4)));
  const critDmg = Math.round(dmg * 1.5);
  let counter = null;
  if (defender.alive && canHit(defender, attacker) && !o.noCounter) {
    const cTerr = terrainAt(state.map, defender.x, defender.y);
    const aCover = aTerr.cover;
    const cFlank = flankAlly(state, defender, attacker);
    counter = {
      dmg: Math.max(1, defender.atk + cTerr.atk + (cFlank ? 3 : 0)
        - attacker.def - attacker.shield - aCover),
      hit: Math.max(35, Math.min(100,
        defender.hit + cTerr.hit + (cFlank ? 10 : 0) - aCover * 4)),
      flank: cFlank ? cFlank.name : null,
    };
  }
  const reasons = [];
  if (flank) reasons.push('FLANK +3 DMG (ally opposite)');
  if (aTerr.atk) reasons.push(aTerr.name + ' +' + aTerr.atk + ' ATK');
  if (cover) reasons.push(dTerr.name + ' cover +' + cover + ' DEF');
  if (aTerr.hit) reasons.push(aTerr.name + ' ' + (aTerr.hit > 0 ? '+' : '') + aTerr.hit + ' HIT');
  if (defender.shield) reasons.push('Shieldwall +' + defender.shield + ' DEF');
  return {
    dmg, hit, crit: attacker.crit, critDmg, counter, reasons,
    flank: flank ? { name: flank.name, x: flank.x, y: flank.y } : null,
    lethal: dmg >= defender.hp,
  };
}

function strike(state, attacker, defender, opts, events) {
  const f = forecast(state, attacker, defender, opts);
  const roll = rng(state) * 100;
  attacker.lunge = 1;
  if (roll >= f.hit) {
    const why = f.reasons.length ? ' (' + f.reasons.join(', ') + ')' : '';
    events.push({ type: 'miss', unit: defender, text: 'MISS' });
    state.log.unshift(attacker.name + ' misses ' + defender.name + ' — ' + f.hit + '% to hit' + why + '.');
    return f;
  }
  const crit = rng(state) * 100 < f.crit;
  const dmg = crit ? f.critDmg : f.dmg;
  defender.hp -= dmg;
  defender.flash = 1;
  events.push({ type: crit ? 'crit' : 'hit', unit: defender, text: (crit ? 'CRIT ' : '') + '-' + dmg });
  state.log.unshift(attacker.name + ' hits ' + defender.name + ' for ' + dmg
    + (crit ? ' (critical!)' : '') + (f.flank ? ' — FLANK with ' + f.flank.name + '!' : '') + '.');
  if (defender.hp <= 0) {
    defender.hp = 0;
    defender.alive = false;
    events.push({ type: 'fall', unit: defender, text: 'FALLEN' });
    state.log.unshift(defender.name + ' falls!');
    if (defender.side === 'foe') { state.kills++; state.pollen += 12; }
  }
  return f;
}

// Full exchange: attacker strikes, defender counters if still standing
// and the attacker is inside its range.
export function resolveAttack(state, attacker, defender, opts) {
  const events = [];
  const f = strike(state, attacker, defender, opts, events);
  if (defender.alive && f.counter) {
    strike(state, defender, attacker, { noCounter: true }, events);
  }
  checkEnd(state);
  return events;
}

export function checkEnd(state) {
  if (state.over) return;
  if (foesOf(state).length === 0) {
    state.over = true; state.result = 'won'; state.phase = 'won';
    state.pollen += 40;
  } else if (heroesOf(state).length === 0) {
    state.over = true; state.result = 'lost'; state.phase = 'lost';
  }
}

// Enemy brain: each foe picks the hero it can hurt most this turn —
// reachable tile plus a strike — preferring kills, then low HP, then
// closeness. Wisps weight weak heroes double. The chosen intent is
// written on the unit so the player can read it before ending the turn.
export function planEnemy(state, foe) {
  const reach = reachableTiles(state, foe);
  let best = null;
  for (const hero of heroesOf(state)) {
    for (const [key, entry] of reach) {
      const [x, y] = key.split(',').map(Number);
      const ghost = { ...foe, x, y };
      if (!canHit(ghost, hero)) continue;
      const f = forecast(state, ghost, hero);
      let score = f.dmg * (f.hit / 100) + (f.lethal ? 60 : 0) - entry.cost * 0.4;
      score += (hero.maxHp - hero.hp) * (foe.kind === 'wisp' ? 0.9 : 0.35);
      if (hero.kind === 'firefly') score += 3;
      if (!best || score > best.score) best = { score, x, y, path: entry.path, target: hero };
    }
  }
  if (best) return { ...best, action: 'attack' };
  // No strike available: advance toward the nearest hero.
  let advance = null;
  for (const [key, entry] of reach) {
    const [x, y] = key.split(',').map(Number);
    const nearest = Math.min(...heroesOf(state).map((h) => Math.abs(h.x - x) + Math.abs(h.y - y)));
    const score = -nearest * 10 - entry.cost;
    if (!advance || score > advance.score) advance = { score, x, y, path: entry.path };
  }
  return { ...advance, action: 'advance', target: null };
}

export function refreshIntents(state) {
  for (const foe of foesOf(state)) {
    const plan = planEnemy(state, foe);
    foe.intentTarget = plan.target;
    foe.intent = plan.action === 'attack'
      ? 'Will strike ' + plan.target.name
      : 'Advancing';
  }
}

export function startPlayerPhase(state) {
  state.turn++;
  state.phase = 'player';
  for (const u of state.units) {
    u.acted = false; u.moved = false;
    if (u.side === 'hero') {
      u.shield = 0;
      if (u.cooldown > 0) u.cooldown--;
      if (u.alive && state.map.grid[u.y][u.x] === 'f') {
        u.hp = Math.min(u.maxHp, u.hp + 2);
      }
    }
  }
  refreshIntents(state);
  state.log.unshift('— Dawn of turn ' + state.turn + '. Your move, Commander.');
}

export function campaignRank(state, totalTurns, heroesAlive) {
  const score = state.pollen + heroesAlive * 30 - totalTurns * 4;
  if (score >= 420) return 'S';
  if (score >= 340) return 'A';
  if (score >= 260) return 'B';
  return 'C';
}

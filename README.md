# tactics-src

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ZyanMicky/tactics-src/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ZyanMicky/tactics-src/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Sunpetal Command** — a complete turn-based tactics game: five pollinator heroes (beetle knight, bee lancer, moth archer, firefly medic, frog splashmage) defend a dawn garden from the ember swarm across 3 hand-built maps. An 11×8 grid where every special tile is labeled on the board (GROVE +DEF, SUNPATCH +ATK, POND SLOW, BLOOM HEAL), oversized expressive units carry name+HP pills, every strike is forecast first (damage, hit %, crit, counter-blow, terrain reasons), and every enemy telegraphs its intent with a thick red thread plus a "⚠ strikes <hero>" callout. Hits land with slash arcs and big outlined damage numbers, the command panel tracks your 5-hero squad roster and turn order, and each hero carries a signature ability on a cooldown. Defeat the Kiln Queen — the flame-maned boss of map 3 — to win the campaign and earn your S/A/B/C rank.

Controls: click a hero (blue = move range, red = attack range), hover a foe for the forecast, click to strike. Tab next hero · 1 ability · W wait · U undo move · Space end turn · M mute.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Or hand the entry in exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=3p4skphc&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>

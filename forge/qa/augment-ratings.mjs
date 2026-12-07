import assert from "node:assert/strict";
import { growth } from "../growth.js";
import { DIFFICULTIES, ForgeGame } from "../sim.js";

// Each card gets the same arena, seed, starting health, and input policy as the no-card run.
const seeds = [17, 28, 39, 50, 61, 72];
const modes = ["mini", "cannon", "mixed"];
const desiredRange = { mini: 5.2, cannon: 6.6, mixed: 3.6 };
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const closest = (enemies, player) => enemies.reduce((best, enemy) =>
  distance(enemy, player) < distance(best, player) ? enemy : best);

function inputs(game, mode, tick) {
  const player = game.p;
  const enemies = game.enemies.filter(enemy => enemy.hp > 0);
  if (!enemies.length) return {};
  const nearest = closest(enemies, player);
  const boss = enemies.find(enemy => enemy.kind === "boss");
  const support = enemies.filter(enemy => enemy.kind !== "boss");
  const atThrone = game.hell && boss?.throne;
  let target = boss?.exposure ? boss : nearest;
  if (atThrone && support.length) target = closest(support, player);
  const range = distance(target, player);
  let dx, dz;
  if (atThrone && boss.exposure === "flank" && !support.length) {
    const safe = { x: boss.x - 2.9 * Math.sin(boss.angle), z: boss.z - 2.9 * Math.cos(boss.angle) };
    const remaining = Math.max(.4, distance(player, safe));
    dx = (safe.x - player.x) / remaining;
    dz = (safe.z - player.z) / remaining;
  } else {
    const heading = Math.atan2(nearest.x - player.x, nearest.z - player.z);
    const sin = Math.sin(heading), cos = Math.cos(heading);
    const nearWall = Math.abs(player.x - 1.7 * sin) > 10.8 || Math.abs(player.z - 1.7 * cos) > 6.8;
    const side = player.x * cos - player.z * sin < 0 ? 1 : -1;
    const retreat = range < desiredRange[mode] - .8;
    let advance = range > desiredRange[mode] + .8 ? .68 : 0;
    if (retreat && !nearWall) advance = -.78;
    let tangent = side * (nearWall && retreat ? 1 : .38);
    if (nearest.phase === "windup" && nearest.t < .3) tangent = side * .90;
    const speed = mode === "mixed" ? .75 : .87;
    dx = (sin * advance + cos * tangent) * speed;
    dz = (cos * advance - sin * tangent) * speed;
  }
  const crowd = enemies.filter(enemy => distance(enemy, target) < 2.8).length >= 2;
  const weapon = mode === "mixed" ? (crowd ? "cannon" : "mini") : mode;
  const aimError = Math.sin(tick / 19 + game.seed) * .23;
  return {
    dx, dz, aimX: target.x + aimError, aimZ: target.z - .6 * aimError,
    fire: tick % 60 < 49 && range < 12,
    swap: player.weapon !== weapon && !player.swapT && tick % 30 === 0,
    dash: nearest.phase === "windup" && nearest.t < .21 && tick % 9 === 0 && distance(player, nearest) < 5,
    skill: range < 3.1 && tick % 12 === 0,
  };
}

function run({ seed, wave, mode, difficulty, health }, card) {
  const game = new ForgeGame(seed, { difficulty }).start();
  // Collect prior rooms' normal kill rewards instantly. Optional boss summons are excluded.
  for (let previous = 1; previous < wave; previous++) {
    game.enterWave(previous);
    const groups = game.campaign[previous - 1].groups ?? 1;
    for (let i = 0; i < groups; i++) {
      if (i) {
        game.enemies = [];
        game.nextGroup();
      }
      for (const enemy of game.enemies) game.damageEnemy(enemy, 4 * enemy.maxHp, "cannon", game.p.x, game.p.z);
    }
  }
  game.p.hp = Math.round(game.p.maxHp * health);
  if (card) {
    game.state = "upgrade";
    game.choices = [{ ...card, rank: 1 }];
    assert(game.choose(0));
  }
  game.enterWave(wave);
  for (let tick = 0; tick < 110 * 60 && game.state === "playing"; tick++) {
    game.step(1 / 60, inputs(game, mode, tick));
  }
  return { cleared: ["upgrade", "victory"].includes(game.state), hp: game.p.hp, time: game.elapsed };
}

const scenarios = [];
for (const difficulty of Object.keys(DIFFICULTIES)) {
  for (const wave of [2, 3, 4, 5]) {
    for (const mode of modes) {
      for (const [index, seed] of seeds.entries()) {
        scenarios.push({ difficulty, wave, mode, seed, health: [.43, .74, 1][index % 3] });
      }
    }
  }
}
const baselines = scenarios.map(scenario => run(scenario));
const baseClears = baselines.filter(result => result.cleared).length;
const rows = growth.map(card => {
  assert(["S", "A", "B"].includes(card.tier), card.name);
  const pairs = scenarios.map((scenario, index) =>
    ({ mode: scenario.mode, base: baselines[index], result: run(scenario, card) }));
  const clears = pairs.filter(({ result }) => result.cleared).length;
  const meanHpGain = pairs.reduce((sum, { base, result }) => sum + result.hp - base.hp, 0) / pairs.length;
  const paired = pairs.filter(({ base, result }) => base.cleared && result.cleared);
  function timeSaved(subset) {
    const baseline = subset.reduce((sum, pair) => sum + pair.base.time, 0);
    const actual = subset.reduce((sum, pair) => sum + pair.result.time, 0);
    return baseline ? +(100 * (1 - actual / baseline)).toFixed(1) : null;
  }
  const byWeapon = Object.fromEntries(modes.map(mode =>
    [mode, timeSaved(paired.filter(pair => pair.mode === mode))]));
  return { card: card.name, tier: card.tier, clears, meanHpGain: +meanHpGain.toFixed(1), timeSavedPct: timeSaved(paired), ...byWeapon };
});
console.log(`${scenarios.length * (growth.length + 1)} seeded combat segments. Baseline cleared ${baseClears}/${scenarios.length}.`);
console.log("Time saved (%) compares only pairs that both cleared. HP compares all pairs.");
console.table(rows);

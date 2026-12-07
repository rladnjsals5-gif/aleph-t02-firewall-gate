import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { ForgeGame } from "../sim.js";

const results = [];
const dt = 1 / 60;
const nearly = (actual, expected) => assert(Math.abs(actual - expected) < .001, { actual, expected });
const run = (game, frames, input) => {
  const events = [];
  for (let i = 0; i < frames; i += 1) events.push(...game.step(dt, typeof input === "function" ? input(i) : input));
  return events;
};
const record = (name, facts) => results.push({ name, passed: true, facts });

{
  const game = new ForgeGame(8).start();
  game.enemies = [];
  const main = game.spawn("hound", 0, 0, { delay: 10 });
  const adjacent = game.spawn("hound", 1.08, 0, { delay: 10 });
  const outside = game.spawn("hound", 4, -4, { delay: 10 });
  const mini = run(game, 12, i => ({ aimX: 0, aimZ: 0, fire: i === 0 }));
  assert.equal(mini.filter(event => event.type === "hit").length, 1);
  assert.equal(main.hp, main.maxHp - 13);
  assert.equal(adjacent.hp, adjacent.maxHp);
  const swaps = run(game, 40, i => ({ aimX: 0, aimZ: 0, fire: true, swap: i === 0 }));
  assert.equal(swaps.filter(event => event.type === "swap").length, 1);
  const switchEnd = swaps.findIndex(event => event.type === "swapEnd");
  const cannon = swaps.findIndex(event => event.type === "shot");
  assert(switchEnd >= 0 && cannon >= switchEnd);
  assert.equal(game.p.weapon, "cannon");
  const impact = run(game, 30, { aimX: 0, aimZ: 0 });
  assert.equal(impact.filter(event => event.type === "explode").length, 1);
  assert(main.hp === 0 && adjacent.hp < adjacent.maxHp && outside.hp === outside.maxHp);
  record("연사 1표적 및 대포 인접 2표적", { miniDamage: 13, cannonNearbyDamage: adjacent.maxHp - adjacent.hp, outsideDamage: 0, shotsDuringSwap: cannon < switchEnd ? 1 : 0 });
}
{
  const game = new ForgeGame(44).start();
  game.enterWave(2);
  game.enemies = [];
  const hound = game.spawn("hound", game.p.x, game.p.z-2.3, { delay: 0 });
  let events = game.step(dt);
  const tell = events.find(event => event.type === "telegraph");
  assert.equal(tell.kind, "hound");
  assert.equal(tell.type === tell.kind, false);
  assert.equal(hound.plan.type, "leap");
  assert.equal(game.p.hp, game.p.maxHp);
  events = run(game, 120);
  const attack = events.find(event => event.type === "attack");
  assert.equal(attack.kind, "hound");
  assert(events.some(event => event.type === "playerHit" && event.kind === "hound" && event.damage === 10));

  const guard = game.spawn("guard", 1, 1, { delay: 0 });
  guard.angle = Math.PI;
  const initial = guard.hp;
  game.damageEnemy(guard, 13, "mini", 1, -1);
  const front = initial - guard.hp;
  const defense = guard.hp;
  game.damageEnemy(guard, 13, "mini", 1, 3);
  const back = defense - guard.hp;
  assert(front < back);
  record("사냥개 공격 예고 및 파수꾼 정면 방어", { warningSeconds: tell.windup, houndDamage: 10, guardFrontDamage: front, guardBackDamage: back });
}
{
  const game = new ForgeGame(4).start();
  game.enterWave(3);
  const boss = game.enemies[0];
  const moves = [];
  for (let turn = 0; turn < 3; turn += 1) {
    game.beginAttack(boss);
    moves.push(boss.plan.type);
    game.executeAttack(boss);
  }
  assert.deepEqual(moves, ["slam", "charge", "summon"]);
  assert.equal(game.enemies.filter(enemy => enemy.kind === "hound").length, 2);
  const planted = game.elapsed;
  game.pause();
  run(game, 15, { dx: 1 });
  nearly(game.elapsed, planted);
  game.resume();
  game.damageEnemy(boss, boss.maxHp * 4, "mini", 0, 0);
  game.step(dt);
  assert.equal(game.state, "playing"); // Summoned survivors still defend the lift.
  game.enterWave(5);
  const king=game.enemies.find(enemy=>enemy.throne);
  game.damageEnemy(king, king.maxHp*5, "cannon", king.x-3, king.z-3);
  game.step(dt);
  assert.equal(game.state, "victory");
  game.start();
  assert.equal(game.state, "playing");
  assert.equal(game.wave, 1);
  assert.equal(game.p.hp, game.p.maxHp);
  game.p.hp = 0;
  game.step(dt);
  assert.equal(game.state, "defeat");
  record("보스 3패턴, 소환, 정지, 승패, 재도전", { moves, houndsSummoned: 2, restartedHp: game.p.maxHp });
}
{
  const game = new ForgeGame(2).start();
  game.gainXp(1);
  const firstXp = game.p.xp;
  assert.equal(firstXp,1);
  for (let i = 0; i < 7; i += 1) {
    const enemy = game.spawn("hound", 0, -3);
    game.damageEnemy(enemy, enemy.maxHp * 3, "mini", 0, 3);
  }
  assert(game.p.level > 1);
  assert(game.p.maxHp > 120);
  record("처치와 성장", { firstXp, level: game.p.level, maxHp: game.p.maxHp, kills: game.kills });
}
const output = new URL("./results/", import.meta.url);
await mkdir(output, { recursive: true });
await writeFile(new URL("sim-checks.json", output), JSON.stringify({ runtime: process.version, results }, null, 2) + "\n");
console.log(results);

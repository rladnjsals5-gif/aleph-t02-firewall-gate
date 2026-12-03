import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { ForgeGame } from "../sim.js";

const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const durationLimit = 300;
const step = 1 / 60;
const values = [10, 12];
const out = new URL("./results/", import.meta.url);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function policy(game, tick) {
  const living = game.enemies.filter(enemy => enemy.hp > 0);
  const nearest = [...living].sort((a, b) => distance(game.p, a) - distance(game.p, b));
  const boss = living.find(enemy => enemy.kind === "boss");
  const exposed = boss?.phase === "recover" && boss.plan?.type !== "charge";
  const target = exposed ? boss : nearest[0];
  if (!target) return {};
  const cluster = living.filter(enemy => distance(enemy, target) < 2.35);
  const desired = !exposed && cluster.length >= 2 ? "cannon" : "mini";
  const d = distance(target, game.p);
  const heading = Math.atan2(target.x - game.p.x, target.z - game.p.z);
  const cantRetreat = Math.abs(game.p.x - 2.3 * Math.sin(heading)) > 11 ||
    Math.abs(game.p.z - 2.3 * Math.cos(heading)) > 7;
  const flank = cantRetreat ? Math.PI * .54 : Math.PI;
  const avoid = d < 3.8 && tick % 60 < 35;
  const dash = avoid && tick % 30 === 0 && target.phase === "windup" && target.t < .20;
  const drift = Math.sin(tick / 12) * .11;
  return {
    dx: avoid ? Math.sin(heading + flank) : 0,
    dz: avoid ? Math.cos(heading + flank) : 0,
    aimX: target.x + drift,
    aimZ: target.z - drift,
    fire: tick % 60 < 49 && d < 11,
    swap: game.p.weapon !== desired && game.p.swapT === 0 && tick % 45 === 0,
    dash,
  };
}

function run(houndDamage, seed) {
  const game = new ForgeGame(seed, { houndDamage }).start();
  let houndHits = 0;
  let lastHitKind = "";
  let damageReceived = 0;
  for (let tick = 0; tick < durationLimit / step; tick += 1) {
    if (game.state === "upgrade") game.choose(1);
    if (game.state !== "playing") break;
    const events = game.step(step, policy(game, tick));
    for (const event of events) {
      if (event.type === "playerHit") {
        lastHitKind = event.kind;
        houndHits += Number(event.kind === "hound");
        damageReceived += event.damage;
      }
    }
  }
  // Mirror the deliberately simple runtime scoring rule in main.js getScore().
  const score = game.kills * 80 + game.gold * 2 + game.upgrades.length * 150 +
    (game.state === "victory" ? 1500 + Math.max(0, Math.round(900 - game.elapsed * 3)) : 0);
  return {
    houndDamage, seed, formation: game.formation, state: game.state === "playing" ? "limit" : game.state,
    elapsedSeconds: Number(game.elapsed.toFixed(3)), wave: game.wave, hp: game.p.hp,
    score, kills: game.kills, swaps: game.swaps, shotsFired: game.shotsFired, shotHits: game.shotHits,
    houndHits, damageReceived, endingReason: game.state === "defeat" ? "마지막 피해 " + lastHitKind : game.state === "victory" ? "보스 처치" : "시간 제한",
  };
}

function statistics(rows) {
  const mean = field => Number((rows.reduce((sum, row) => sum + row[field], 0) / rows.length).toFixed(2));
  return {
    games: rows.length,
    victories: rows.filter(row => row.state === "victory").length,
    defeats: rows.filter(row => row.state === "defeat").length,
    limits: rows.filter(row => row.state === "limit").length,
    averageActiveSeconds: mean("elapsedSeconds"),
    averageScore: mean("score"),
    averageEndingHp: mean("hp"),
    averageHoundHits: mean("houndHits"),
    averageDamageReceived: mean("damageReceived"),
    averageSwaps: mean("swaps"),
  };
}

const rows = values.flatMap(houndDamage => seeds.map(seed => run(houndDamage, seed)));
const columns = Object.keys(rows[0]);
const csv = [columns.join(","), ...rows.map(row => columns.map(column => row[column]).join(","))].join("\n") + "\n";
const systemFile = new URL("../sim.js", import.meta.url);
const summary = {
  executedAt: new Date().toISOString(),
  runtime: process.version,
  method: "Node에서 실제 forge/sim.js를 불러와 60Hz 가속 자동 플레이. 수동 플레이나 브라우저 지속 검사가 아님.",
  simSha256: createHash("sha256").update(await readFile(systemFile)).digest("hex"),
  soleChangedVariable: "houndDamage",
  values, seeds, durationLimit, fixedStepSeconds: step,
  policies: "노출된 보스 우선, 그 외 최단거리 표적. 인접 적 2마리 이상이면 대포, 아니면 미니건. 일정 구간에만 공격·후퇴·회피·교체. 항상 강화 2번.",
  results: Object.fromEntries(values.map(value => [value, statistics(rows.filter(row => row.houndDamage === value))])),
};
await mkdir(out, { recursive: true });
await Promise.all([
  writeFile(new URL("balance-auto.csv", out), "\uFEFF" + csv),
  writeFile(new URL("balance-summary.json", out), JSON.stringify(summary, null, 2) + "\n"),
]);
console.log(summary);

// Fixed inputs for replaying old and current Hell encounters on the same build presets.
import { resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
const root = process.env.FORGE_TEST_ROOT
  ? resolve(process.env.FORGE_TEST_ROOT)
  : fileURLToPath(new URL("../../", import.meta.url));
const { ForgeGame } = await import(pathToFileURL(root + "/forge/sim.js"));
const { waypointInArena, isInArena, firstArenaExit } = await import(
  pathToFileURL(root + "/forge/arena-layout.js")
);
const learned = process.argv.includes("--learned");
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const move = (p, q) => {
  const r = distance(p, q) || 1;
  return { dx: (q.x - p.x) / r, dz: (q.z - p.z) / r };
};
const travel = (g, q) => move(g.p, waypointInArena(g.layout, g.p, q, 0.43));
function clearance(plan, p) {
  const angle = bearing(plan, p),
    d = distance(plan, p);
  if (
    plan.type === "sweep" &&
    Math.abs(Math.atan2(Math.sin(angle - plan.angle), Math.cos(angle - plan.angle))) > plan.arc + 0.1
  )
    return 1;
  if (plan.type === "charge" || plan.type === "leap") {
    const dx = plan.endX - plan.x,
      dz = plan.endZ - plan.z,
      u = Math.max(0, Math.min(1, ((p.x - plan.x) * dx + (p.z - plan.z) * dz) / (plan.length ** 2 || 1)));
    return Math.hypot(p.x - plan.x - u * dx, p.z - plan.z - u * dz) - plan.width;
  }
  if (plan.innerRadius) return Math.max(plan.innerRadius - d, d - plan.radius);
  return plan.type === "summon" ? 10 : d - plan.radius;
}
function drive(g, dir) {
  const p = g.p;
  if (g.portal) return travel(g, g.portal.armed ? g.portal : g.layout.entry);
  const live = g.enemies.filter((e) => e.hp > 0);
  if (!live.length) return {};
  const boss = live.find((e) => e.kind === "boss"),
    allies = live
      .filter((e) => e !== boss && !firstArenaExit(g.layout, p, e))
      .sort((a, b) => distance(a, p) - distance(b, p));
  const exposed = boss?.throne && boss.exposure === "flank",
    target = (exposed ? boss : allies[0]) || boss || live[0],
    near = live.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b));
  if (firstArenaExit(g.layout, p, target)) return travel(g, target);
  const danger = live.filter((e) => e.phase === "windup" || e.phase === "attack");
  const counter =
    boss?.throne && (exposed || (!allies.length && ["charge", "sweep"].includes(boss.plan?.type)));
  let goal;
  if (counter) {
    goal = { x: boss.x - 2.1 * Math.sin(boss.angle), z: boss.z - 2.1 * Math.cos(boss.angle) };
  } else {
    const anchor = boss?.throne && !allies.length ? boss : near;
    const approach = anchor === boss && boss?.throne;
    const a = bearing(anchor, p) + (approach ? 0.77 : 0.52) * dir,
      range = approach ? 2.65 : boss ? 5.5 : 5.7;
    goal = { x: anchor.x + range * Math.sin(a), z: anchor.z + range * Math.cos(a) };
  }

  // The learned route holds the inner rim, then runs out as soon as the floor changes.
  if (learned && boss?.lastStand && boss.plan?.followup && ["windup", "attack"].includes(boss.phase)) {
    const a = bearing(boss, p),
      d = distance(boss, p);
    const r = boss.plan.type === "ring" ? (d < 5 ? 2.4 : 8.7) : boss.plan.type === "slam" ? 5.05 : null;
    if (r) goal = { x: boss.x + r * Math.sin(a), z: boss.z + r * Math.cos(a) };
  }
  const holdOutside =
    learned &&
    boss?.lastStand &&
    boss.plan?.type === "sweep" &&
    boss.phase === "windup" &&
    distance(p, boss) > 4.7;
  if (holdOutside) {
    const a = bearing(boss, p) + 0.5 * dir;
    goal = { x: boss.x + 6.3 * Math.sin(a), z: boss.z + 6.3 * Math.cos(a) };
  }
  let m,
    score = -Infinity;
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10,
      dx = Math.sin(a),
      dz = Math.cos(a),
      q = { x: p.x + 1.12 * dx, z: p.z + 1.12 * dz };
    if (!isInArena(g.layout, q, 0.43)) continue;
    let value = 2.1 * (distance(p, goal) - distance(q, goal));
    if (!isInArena(g.layout, { x: q.x + 0.73 * dx, z: q.z + 0.73 * dz }, 0.43)) value -= 0.85;
    for (const e of danger) {
      if (e.t > 0.28 && counter && e === boss) continue;
      const gap = clearance(e.plan, q);
      if (gap < 0.2) value -= (0.22 - gap) * (e === boss ? 6 : 2.5);
    }
    for (const e of allies) {
      const d = distance(q, e);
      if (d < 2.2) value -= (2.2 - d) * 0.8;
    }
    if (value > score) {
      m = { dx, dz };
      score = value;
    }
  }
  m ??= travel(g, goal);
  let dash = danger.some((e) => e.phase === "windup" && e.t <= 0.2 && clearance(e.plan, p) <= 0.2);
  if (
    !holdOutside &&
    counter &&
    boss.phase === "windup" &&
    boss.plan.type === "sweep" &&
    boss.t < 0.26 &&
    distance(p, goal) > 1.85
  ) {
    const v = move(p, goal);
    if (isInArena(g.layout, { x: p.x + v.dx * 2.8, z: p.z + v.dz * 2.8 }, 0.43)) {
      m = v;
      dash = true;
    }
  }
  const pack = allies.filter((e) => distance(e, target) < 3).length;
  const desired = exposed ? "mini" : pack >= 2 || target.kind === "guard" ? "cannon" : "mini";
  return {
    ...m,
    fire: true,
    aimX: target.x,
    aimZ: target.z,
    swap: p.weapon !== desired && !p.swapT,
    dash: dash && !p.dashCd,
    skill: distance(near, p) < 2.2 || distance(p, target) < 3.05,
  };
}
const prefs = [
  "bullet",
  "volt",
  "crit",
  "spin",
  "armor",
  "repair",
  "step",
  "shell",
  "life",
  "shield",
  "dash",
  "recycle",
  "pierce",
  "cool",
  "chain",
];
const whole = process.argv[2] === "full";
const seedArg = process.argv[3];
const seeds =
  seedArg && !seedArg.startsWith("--")
    ? seedArg.split(",").map(Number)
    : Array.from({ length: 64 }, (_, i) => 201 + i);
for (const seed of seeds) {
  const g = new ForgeGame(seed, { difficulty: "hell" }).start();
  if (!whole) {
    g.enterWave(5);
    g.gainXp(410);
    g.p.hp = g.p.maxHp;
    g.weaponTuning = 3;
    for (const id of [
      ["bullet", "volt", "bullet", "spin"],
      ["bullet", "crit", "bullet", "volt"],
      ["shell", "armor", "bullet", "spin"],
      ["crit", "repair", "bullet", "volt"],
    ][seed % 4])
      g.ranks[id] = (g.ranks[id] || 0) + 1;
  }
  let low = 100,
    left = 100,
    events = 0;
  for (let frame = 0; frame < 60 * (whole ? 420 : 240); frame++) {
    if (g.state === "upgrade") {
      if (g.p.hp < g.p.maxHp * 0.6) {
        g.buy("repair") || g.buy("tune");
      } else {
        g.buy("tune") || g.buy("repair");
      }
      if (!g.choices.some((c) => prefs.indexOf(c.id) < 5)) g.rerollGrowth();
      const best = g.choices.reduce(
        (i, c, j) => (prefs.indexOf(c.id) < prefs.indexOf(g.choices[i].id) ? j : i),
        0,
      );
      g.choose(best);
    }
    if (g.state !== "playing") break;
    const boss = g.enemies.find((e) => e.throne);
    const input = drive(g, seed % 2 ? 1 : -1);
    const es = g.step(1 / 60, input);
    if (boss) {
      left = (100 * boss.hp) / boss.maxHp;
      low = Math.min(low, left);
      events += es.filter((e) => e.type === "bossHeal").length;
    }
  }
  console.log(
    JSON.stringify({
      seed,
      state: g.state,
      hp: g.p.hp,
      wave: g.wave,
      t: +g.elapsed.toFixed(1),
      left: +left.toFixed(1),
      low: +low.toFixed(1),
      heals: events,
    }),
  );
}

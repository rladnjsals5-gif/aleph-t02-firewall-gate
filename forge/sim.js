import {growth, MAX_LEVEL, xpFor} from "./growth.js";
import {FIELD_PATCH, purchaseShop, weaponTuningMultiplier} from "./shop.js";
import {arenaLayout, constrainToArena, firstArenaExit, moveInArena, waypointInArena} from "./arena-layout.js";

export const FORGE_ARENA = Object.freeze({ halfX: 12, halfZ: 8 });
export const CAMPAIGN = [
  {name:"소각로 입구",area:1,groups:5},
  {name:"폐열 회랑",area:1,groups:5},
  {name:"용광로 심장",area:1,boss:"용광로 짐승"},
  {name:"왕좌의 방벽",area:2,groups:4},
  {name:"기계 왕좌",area:2,boss:"기계왕"},
];
const THRONE_ATTACKS = ["summon", "sweep", "charge", "slam"];
const FORGE_ATTACKS = ["slam", "charge", "summon"];
export const DIFFICULTIES = {
  normal: {label:"보통", warning:1.13, patch:10, repair:40, damage:1},
  hard: {label:"어려움", warning:.90, patch:5, repair:25, damage:1.18},
  hell: {label:"지옥", warning:.66, patch:2, repair:17, damage:1.40, health:.67, pursuit:1.30, recovery:.69},
};
export const HELL_BOSS_RULES = Object.freeze({ awaken:1, warning:.65, healAt:90, healFraction:.30, lastStandFraction:.10 });
const OPTIONS = Object.freeze({ houndDamage: 10 });
const SPECS = {
  hound: { hp: 42, speed: 4.1, radius: .43, damage: 10, gold: 5, xp: 3 },
  imp: { hp: 108, speed: 3.85, radius: .55, damage: 6, gold: 12, xp: 7 },
  guard: { hp: 124, speed: 2.1, radius: .68, damage: 20, gold: 14, xp: 8 },
  boss: { hp: 1010, speed: 1.65, radius: 1.17, damage: 28, gold: 100, xp: 26 },
};
const ENCOUNTERS = [
  {
    name: "군집 진입",
    hound: [[-2.2,-3],[-1.1,-3.6],[0,-3.2],[1.1,-3.6],[2.2,-3],[0,-4.6]],
    guard: [[-1.4,-4.9],[1.4,-4.9]],
  },
  {
    name: "양면 매복",
    hound: [[-7.2,-2],[7.2,-2],[-7.2,1.4],[7.2,1.4],[-5,-4.1],[5,-4.1]],
    guard: [[-5.6,-3.2],[5.6,-3.2]],
  },
  {
    name: "방패 호위",
    hound: [[-2.2,-3.6],[2.2,-3.6],[-3.3,-4.9],[3.3,-4.9],[-4,1],[4,1]],
    guard: [[0,-2.1],[0,-5]],
  },
];
const ATTACK_SECONDS = { leap:.31, sweep:.20, ring:.20, slam:.25, charge:.42, summon:.22 };
const positionOf = p => ({ x:p.x, z:p.z });
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const wrap = (n) => Math.atan2(Math.sin(n), Math.cos(n));
const length = Math.hypot;
const distance = (a, b) => length(a.x - b.x, a.z - b.z);
const direction = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
export const PLAYER_RADIUS = .43;
const PORTAL_RADIUS = 1.15;
const projectileRadius = weapon => weapon === "cannon" ? .16 : .10;
function slide(layout, entity, dx, dz, radius) {
  if (!dx && !dz) return;
  const point = moveInArena(layout, entity, { x:entity.x + dx, z:entity.z + dz }, radius);
  entity.x = point.x;
  entity.z = point.z;
}
function moveEnemy(layout, enemy, angle, amount) {
  slide(layout, enemy, Math.sin(angle) * amount, Math.cos(angle) * amount, enemy.radius);
}
function move(entity, angle, amount) {
  entity.x += Math.sin(angle) * amount;
  entity.z += Math.cos(angle) * amount;
}
function pointLineDistance(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const fraction = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return length(px - ax - fraction * dx, pz - az - fraction * dz);
}

const RAGE_PURSUIT = [0, .50, .80];
const RAGE_DAMAGE = [0, .30, .60];
const RAGE_WARNING_CUT = [0, .30, .50];

export class ForgeGame {
  constructor(seed = 1, options = {}) {
    this.seed = seed >>> 0 || 1;
    this.options = { ...OPTIONS, ...options };
    this.difficulty = DIFFICULTIES[options.difficulty] ?? DIFFICULTIES.normal;
    this.hell = options.difficulty === "hell";
    this.rageScale = this.hell ? 2 : 1;
    this.reset();
  }

  reset() {
    this.state = "title";
    this.portal = null;
    this.rescue = null;
    this.layout = arenaLayout(1);
    this.training = null;
    this.shieldReclosed = false;
    this.rng = this.seed;
    this.elapsed = 0;
    this.kills = 0;
    this.gold = 0;
    this.goldSpent = 0;
    this.shopPurchase = null;
    this.weaponTuning = 0;
    this.combatStats = {
      coreDamage: {mini:0,cannon:0}, flankDamage: {mini:0,cannon:0},
      summonedKills: {mini:0,cannon:0}, summonClearSeconds: [], flankOpenings:0,
      absorbed:0, recovered:0,
    };
    this.summonStartedAt = null;
    this.wave = 0;
    this.campaign = CAMPAIGN;
    this.checkpoint = false;
    this.upgrades = [];
    this.ranks = Object.create(null);
    this.buildRng = this.seed ^ 0x486b230a;
    this.autoReadyAt = 0;
    this.autoEndsAt = 0;
    this.trainingPulseHit = false;
    this.skillCd = 0;
    this.shieldCd = 0;
    this.miniFired = 0;
    this.choices = [];
    this.rerollState = "unavailable";
    this.shots = [];
    this.enemies = [];
    this.events = [];
    this.nextId = 0;
    this.waveClearT = null;
    this.group = 0;
    this.swaps = 0;
    this.shotsFired = 0;
    this.shotHits = 0;
    this.p = {
      x: this.layout.entry.x, z: this.layout.entry.z, angle: Math.PI, hp: 120, maxHp: 120, weapon: "mini",
      xp: 0, maxXp: xpFor(1), level: 1,
      nextWeapon: "mini", dashCd: 0, dashT: 0, dashAngle: Math.PI, swapT: 0, swapMax: .52,
      fireT: 0, hitT: 0, invulnerable: 0, vx: 0, vz: 0, spin: 0, recoil: 0, moving: false, snaredUntil:0,
    };
  }

  start() {
    this.reset();
    this.state = "playing";
    this.enterWave(1);
    return this;
  }

  startTraining() {
    this.reset();
    this.state = "playing";
    this.wave = 1;
    this.training = "move";
    this.trainingDistance = 0;
    return this;
  }

  train(dt) {
    const live = this.enemies.some(enemy => enemy.hp > 0);
    const next = (stage, targets) => {
      this.training = stage;
      this.shots = [];
      this.enemies = [];
      for (const x of targets) this.spawn("hound", x, 0, {delay:.8});
    };
    if (this.training === "move") {
      this.trainingDistance += Math.hypot(this.p.vx,this.p.vz) * dt;
      if (this.trainingDistance >= 4) next("shoot",[0]);
    } else if (this.training === "shoot" && !live) {
      next(this.p.weapon === "cannon" ? "blast" : "swap",[-.9,0,.9]);
    } else if (this.training === "swap" && this.p.weapon === "cannon") {
      if (!live) next("pulse",[0]);
      else this.training = "blast";
    } else if (this.training === "blast" && !live) {
      next("pulse",[0]);
    } else if (this.training === "pulse" && this.trainingPulseHit) {
      next("dodge",[0]);
    } else if (this.training === "dodge") {
      const enemy = this.enemies[0];
      if (enemy.phase === "windup" && this.p.dashT > 0) enemy.trainingDash = true;
      if (enemy.phase === "recover" && enemy.trainingDash && !enemy.plan.hitPlayer) {
        this.enemies = [];
        this.shots = [];
        this.training = "open";
        this.state = "shop";
        this.event("waveClear", {wave:1});
      }
    }
  }

  openTrainingGrowth() {
    if (this.training !== "open" || this.state !== "shop") return false;
    this.events = [];
    this.training = "choose";
    this.offerGrowth();
    return true;
  }

  pause() {
    if (this.state === "playing") this.state = "paused";
  }

  resume() {
    if (this.state === "paused") this.state = "playing";
  }

  random() {
    this.rng = (Math.imul(this.rng, 1664525) + 1013904223) >>> 0;
    return this.rng / 4294967296;
  }

  event(type, fields = {}) {
    this.events.push({ ...fields, type });
  }

  spawn(kind, x, z, options = {}) {
    const spec = SPECS[kind];
    const point = constrainToArena(this.layout, {x,z}, spec.radius);
    const enemy = {
      id: ++this.nextId, kind, x:point.x, z:point.z, angle: 0, radius: spec.radius, hp: spec.hp, maxHp: spec.hp,
      phase: "idle", t: options.delay ?? .55, phaseTime: options.delay ?? .55,
      hitT: 0, recoil: 0, deathT: 0, moving: false, plan: null, attackCount: 0,
      flank: this.random() > .5 ? 1 : -1, vx: 0, vz: 0, enraged: false, rage:0, rageAt:-Infinity,
      summoned: Boolean(options.summoned), exposure: null,
    };
    if (kind === "boss" && this.hell) {
      enemy.healAt = this.waveStartedAt + HELL_BOSS_RULES.healAt;
      enemy.sinceSweep = 0;
      enemy.sinceSummon = 0;
    }
    if (options.throne) {
      enemy.throne = true;
      enemy.name = CAMPAIGN[4].boss;
      enemy.hp = enemy.maxHp = 1550;
    }
    if (this.hell && !this.training) {
      enemy.hp = enemy.maxHp = Math.round(enemy.maxHp * this.difficulty.health);
      enemy.t *= this.difficulty.recovery;
      enemy.phaseTime = enemy.t;
    }
    this.enemies.push(enemy);
    this.event("spawn", { id: enemy.id, kind, ...point });
    return enemy;
  }

  enterWave(wave) {
    this.portal = null;
    this.wave = wave;
    this.layout = arenaLayout(wave);
    this.p.x = this.layout.entry.x;
    this.p.z = this.layout.entry.z;
    this.p.angle = this.layout.entry.angle ?? Math.PI;
    this.waveStartedAt = this.elapsed;
    this.waveClearT = null;
    this.shots = [];
    this.enemies = [];
    this.group = 0;
    this.formation = ENCOUNTERS[this.seed % ENCOUNTERS.length].name;
    this.checkpoint = false;
    this.summonStartedAt = null;
    this.p.snaredUntil = 0;
    if (CAMPAIGN[wave - 1].boss) {
      this.spawn("boss", 0, -4.1, {delay:1.1, throne:wave === CAMPAIGN.length});
      if (this.hell) this.spawn("imp", wave === 3 ? -5.2 : 7.25, -.8, {delay:1.35});
    } else this.spawnGroup();
    if (wave > 1) {
      this.p.hp = Math.min(this.p.maxHp, this.p.hp + (this.difficulty?.patch ?? FIELD_PATCH));
      this.p.invulnerable = .35;
    }
    this.event("wave", { wave });
  }

  spawnGroup() {
    const formation = this.seed % ENCOUNTERS.length;
    const layout = ENCOUNTERS[formation];
    if (this.wave === 1 && this.group === 0) {
      this.spawn("hound", 0, -.9, { delay: .35 });
      return;
    }
    const mirror = this.group % 2 ? 1 : -1;
    const count = (this.wave === 1 ? [1,3,4,5,5] : [2,3,3,4,4])[this.group]
      + Number(formation === 0 && this.group > 1);
    if (this.difficulty !== DIFFICULTIES.normal && this.wave >= 2) {
      this.spawn("guard", -1.3,-2,{delay:.22});
      if (this.hell || this.wave === 4) this.spawn("guard",2.6,-4,{delay:.66});
      for (let i=0;i<count;i++) {
        const side = i % 2 ? 1 : -1;
        this.spawn("hound",side*(5.8+i*.48),1.9-i*.8,{delay:.32+i*.21});
      }
      return;
    }
    if (this.wave === 4) {
      const lane = this.group % 2 ? 1 : -1;
      this.spawn("guard", -1.2, -2, {delay:.15});
      this.spawn("guard", 2.3, -4, {delay:.62});
      const sides = [[-3.3,5.2],[3.3,5.2],[-5.2,6],[5.2,6],[-6.5,2],[6.5,2]];
      for (const [i,[x,z]] of sides.entries()) {
        this.spawn("hound",x * lane,z,{delay:.14+i*.12});
      }
      return;
    }
    if (this.wave === 2) {
      const [lead, reserve] = layout.guard;
      this.spawn("guard", lead[0] * mirror, lead[1], {delay:.8});
      if (this.group > 1 || (formation === 2 && this.group === 1)) {
        this.spawn("guard", reserve[0] * mirror, reserve[1], {delay:1.3});
      }
    }
    for (let i = 0; i < count; i += 1) {
      const point = layout.hound[(i + Math.max(0,this.group - 1)) % layout.hound.length];
      const advance = this.wave === 1 && this.group === 3 && i % 2 ? 2.2 : 0;
      this.spawn("hound", point[0] * mirror, point[1] + advance, {
        delay: (this.wave === 1 ? .52 : .88) + .17 * i,
      });
    }
  }

  get goldEarned() {
    return this.gold + this.goldSpent;
  }

  buy(id) {
    if (this.state !== "upgrade") return false;
    this.events = [];
    const previousHp = this.p.hp;
    const previousGold = this.gold;
    if (!purchaseShop(this,id)) return false;
    this.event("shopBuy", {
      id, amount:id === "repair" ? this.p.hp - previousHp : 10,
      spent:previousGold - this.gold, ...positionOf(this.p),
    });
    return true;
  }

  leaveShop() {
    if (this.state !== "shop" || this.training) return false;
    this.events = [];
    this.state = "playing";
    if (this.checkpoint) {
      this.checkpoint = false;
      this.nextGroup();
    } else this.enterWave(this.wave + 1);
    return true;
  }

  proc(kind, target, source, amount) {
    if (amount <= 0) return;
    this.event("proc", {kind, x:target.x, z:target.z, fromX:source.x, fromZ:source.z, amount});
  }

  healUpgrade(amount, source) {
    const p = this.p;
    const healed = Math.min(amount, p.maxHp - p.hp);
    p.hp += healed;
    this.combatStats.recovered += healed;
    this.proc("recovery",p,source,healed);
  }

  rank(id) {
    return this.ranks[id] ?? 0;
  }

  buildRandom() {
    this.buildRng = (Math.imul(this.buildRng, 1664525) + 1013904223) >>> 0;
    return this.buildRng / 4294967296;
  }

  drawGrowth(pool, count) {
    const drawn = [];
    while (pool.length && drawn.length < count) {
      const [card] = pool.splice(Math.floor(this.buildRandom() * pool.length), 1);
      drawn.push({...card, rank: this.rank(card.id) + 1});
    }
    return drawn;
  }

  offerGrowth() {
    const pool = growth.filter(card => this.rank(card.id) < card.cap);
    this.rerollState = pool.length > 3 ? "ready" : "unavailable";
    this.choices = this.drawGrowth(pool, 3);
    this.state = "upgrade";
    this.event("upgradeReady", { choices: this.choices });
  }

  rerollGrowth() {
    if (this.state !== "upgrade" || this.rerollState !== "ready") return false;
    const previous = new Set(this.choices.map(card => card.id));
    const fresh = growth.filter(card => !previous.has(card.id) && this.rank(card.id) < card.cap);
    const next = this.drawGrowth(fresh, 3);
    if (!next.length) return false;
    if (next.length < 3) {
      const remaining = this.choices.filter(card => this.rank(card.id) < card.cap);
      next.push(...this.drawGrowth(remaining, 3 - next.length));
    }
    this.rerollState = "used";
    this.choices = next;
    this.events = [];
    this.event("reroll", {choices: this.choices});
    return true;
  }

  choose(index) {
    if (this.state !== "upgrade" || !Number.isInteger(index)) return false;
    const card = this.choices[index];
    if (!card) return false;
    this.events = [];
    this.upgrades.push(card.id);
    this.ranks[card.id] = card.rank;
    if (card.id === "life") {
      this.p.maxHp += 20;
      this.p.hp += 20;
    }
    if (card.id === "repair") this.healUpgrade(12,this.p);
    this.event("upgrade", { id: card.id });
    this.choices = [];
    this.rerollState = "unavailable";
    this.state = "playing";
    if (this.training) {
      this.state = "victory";
      this.event("victory", positionOf(this.p));
    } else {
      const exit = this.layout.exit;
      this.portal = {x:exit.x, z:exit.z, armed:distance(this.p,exit) > PORTAL_RADIUS, openedAt:this.elapsed};
      this.p.vx = this.p.vz = this.p.dashT = 0;
      this.enemies = [];
      this.shots = [];
    }
    return true;
  }

  step(dt, input = {}) {
    this.events = [];
    if (this.state !== "playing" || !Number.isFinite(dt) || dt <= 0) return this.events;
    let remaining = Math.min(dt, .25);
    let controls = input;
    while (remaining > .000001 && this.state === "playing") {
      const tick = Math.min(remaining, 1 / 60);
      this.tick(tick, controls);
      remaining -= tick;
      controls = { ...input, swap: false, dash: false, skill: false };
    }
    return this.events;
  }

  tick(dt, input) {
    this.elapsed += dt;
    if (this.portal) {
      this.updatePlayer(dt, {dx:input.dx, dz:input.dz, dash:input.dash});
      const range = distance(this.p, this.portal);
      if (this.portal.armed === false) {
        if (range > PORTAL_RADIUS + .25) this.portal.armed = true;
      } else if (range <= PORTAL_RADIUS) this.enterWave(this.wave + 1);
      return;
    }
    if (this.hell && CAMPAIGN[this.wave - 1]?.boss) {
      const boss = this.enemies.find(e => e.kind === "boss" && e.hp > 0);
      if (boss && !boss.healUsed && this.elapsed + 1e-8 >= boss.healAt) {
        boss.healUsed = true;
        const amount = Math.min(boss.maxHp - boss.hp, Math.round(boss.maxHp * HELL_BOSS_RULES.healFraction));
        boss.hp += amount;
        this.event("bossHeal", {id:boss.id, x:boss.x, z:boss.z, amount});
      }
    }
    this.updatePlayer(dt, input);
    for (const enemy of this.enemies) this.updateEnemy(enemy, dt);
    this.separate();
    this.enemies = this.enemies.filter(enemy => enemy.phase !== "dead" || enemy.deathT < 1.1);
    this.updateShots(dt);
    if (this.training) {
      this.train(dt);
      return;
    }
    if (this.p.hp <= 0) {
      this.state = "defeat";
      this.event("defeat", { x: this.p.x, z: this.p.z });
      return;
    }
    if (this.enemies.some(enemy => enemy.hp > 0)) return;
    if (this.wave === CAMPAIGN.length) {
      this.event("waveClear", { wave:this.wave });
      this.state = "victory";
      this.event("victory", { x: this.p.x, z: this.p.z });
      return;
    }
    this.waveClearT ??= .85;
    this.waveClearT -= dt;
    if (this.waveClearT > 0) return;
    if (this.group + 1 < (CAMPAIGN[this.wave - 1].groups ?? 0)) {
      this.nextGroup();
      return;
    }
    this.shopPurchase = null;
    this.shots = [];
    this.event("waveClear", { wave:this.wave });
    this.offerGrowth();
  }

  nextGroup() {
    ++this.group;
    this.waveClearT = null;
    this.spawnGroup();
    this.event("group", {group:this.group+1,wave:this.wave});
  }

  updatePlayer(dt, input) {
    if (input.auto && !input.fire) {
      const target = this.enemies.reduce((nearest, enemy) => enemy.hp > 0 &&
        (!nearest || distance(enemy,this.p) < distance(nearest,this.p)) &&
        !firstArenaExit(this.layout,this.p,enemy) ? enemy : nearest, null);
      if (target && this.elapsed >= this.autoReadyAt) {
        this.autoEndsAt = this.elapsed + 5;
        this.autoReadyAt = this.elapsed + 10;
      }
      if (target && this.elapsed < this.autoEndsAt)
        input = {...input, fire:true, aimX:target.x, aimZ:target.z};
    }
    const p = this.p;
    const agile = this.rank("dash");
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.shieldCd = Math.max(0, this.shieldCd - dt);
    if (input.skill && this.skillCd === 0 && !p.swapT && !p.dashT) {
      this.skillCd = 9 * (1 - .2 * this.rank("cool"));
      this.event("blast", {weapon:"cannon", x:p.x, z:p.z, radius:3.1});
      for (const enemy of this.enemies) {
        if (enemy.hp > 0 && distance(enemy,p) <= 3.1 && !firstArenaExit(this.layout,p,enemy)) {
          const damage = this.damageEnemy(enemy,30*(1+.15*this.rank("bullet")),"cannon",p.x,p.z,false,true);
          if (damage > 0 && this.training === "pulse") this.trainingPulseHit = true;
          if (damage > 0 && enemy.kind !== "boss") enemy.shockT = 1.4;
        }
      }
    }
    p.hitT = Math.max(0, p.hitT - dt);
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    p.fireT = Math.max(0, p.fireT - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.recoil = Math.max(0, p.recoil - dt * 5);
    let dx = Number.isFinite(input.dx) ? input.dx : 0;
    let dz = Number.isFinite(input.dz) ? input.dz : 0;
    const magnitude = length(dx, dz);
    if (magnitude > 1) {
      dx /= magnitude;
      dz /= magnitude;
    }
    if (Number.isFinite(input.aimX) && Number.isFinite(input.aimZ) && length(input.aimX - p.x, input.aimZ - p.z) > .1) {
      p.angle = Math.atan2(input.aimX - p.x, input.aimZ - p.z);
    } else if (magnitude > .01) {
      p.angle = Math.atan2(dx, dz);
    }
    if (input.dash && p.dashCd === 0 && p.dashT === 0) {
      p.dashAngle = magnitude > .01 ? Math.atan2(dx, dz) : p.angle;
      p.dashT = .24;
      p.dashCd = 1.8 * (1 - .15 * agile);
      p.invulnerable = Math.max(p.invulnerable, .28);
      this.event("dash", { x: p.x, z: p.z, angle: p.dashAngle });
    }
    if (input.swap && p.swapT === 0 && p.dashT === 0) {
      p.nextWeapon = p.weapon === "mini" ? "cannon" : "mini";
      p.swapMax = .52;
      p.swapT = p.swapMax;
      p.spin = 0;
      this.event("swap", { weapon: p.nextWeapon, x: p.x, z: p.z, duration: p.swapMax });
    }
    if (p.swapT > 0) {
      p.swapT = Math.max(0, p.swapT - dt);
      if (p.swapT === 0) {
        p.weapon = p.nextWeapon;
        p.fireT = Math.min(p.fireT, .10);
        ++this.swaps;
        this.event("swapEnd", { weapon: p.weapon, x: p.x, z: p.z });
      }
    }
    const gait = p.swapT > 0 ? 3.1 : input.fire && p.weapon === "cannon" ? 3.6 : 4.7;
    const speed = gait * (this.elapsed < p.snaredUntil ? .65 : 1);
    p.vx = p.dashT > 0 ? Math.sin(p.dashAngle) * 13 : dx * speed * (1 + .1 * this.rank("step"));
    p.vz = p.dashT > 0 ? Math.cos(p.dashAngle) * 13 : dz * speed * (1 + .1 * this.rank("step"));
    const from = positionOf(p);
    slide(this.layout, p, p.vx * dt, p.vz * dt, PLAYER_RADIUS);
    if (dt > 0) {
      p.vx = (p.x - from.x) / dt;
      p.vz = (p.z - from.z) / dt;
    }
    p.moving = length(p.vx, p.vz) > .05;
    p.dashT = Math.max(0, p.dashT - dt);
    if (!input.fire || p.weapon !== "mini" || p.swapT > 0) p.spin = Math.max(0, p.spin - dt * 1.7);
    else p.spin = Math.min(1, p.spin + dt * 1.25);
    if (input.fire && p.fireT === 0 && p.swapT === 0 && p.dashT === 0) {
      p.fireT = p.weapon === "mini" ? (.15 - p.spin * .055) * (1 - .15 * this.rank("spin")) : .73;
      this.fire();
    }
  }

  fire() {
    const p = this.p;
    const cannon = p.weapon === "cannon";
    const critical = this.rank("crit") > 0 && this.buildRandom() < .1 * this.rank("crit");
    const charged = !cannon && ++this.miniFired % 6 === 0 ? 10 * this.rank("volt") : 0;
    const shot = {
      id: ++this.nextId, weapon: p.weapon, x: p.x, z: p.z, angle: p.angle,
      dx: Math.sin(p.angle), dz: Math.cos(p.angle), life: cannon ? .74 : .34,
      speed: cannon ? 18 : 43, radius: cannon ? 2.35 * (1 + .25 * this.rank("shell")) : .10,
      damage: ((cannon ? 48 : 13) + charged) * (1 + .15 * this.rank("bullet")) * (critical ? 1.6 : 1) * weaponTuningMultiplier(this.weaponTuning),
      pierce: cannon ? 0 : this.rank("pierce"), hitIds: new Set(), critical,
    };
    move(shot, p.angle, .67);
    const wall = firstArenaExit(this.layout, p, shot, projectileRadius(shot.weapon));
    if (wall) { shot.x = wall.x; shot.z = wall.z; }
    shot.prevX = shot.x;
    shot.prevZ = shot.z;
    p.recoil = cannon ? 1 : .4;
    ++this.shotsFired;
    this.event("shot", { id: shot.id, weapon: shot.weapon, x: shot.x, z: shot.z, angle: shot.angle });
    if (wall) {
      if (cannon) this.explode(shot);
    } else this.shots.push(shot);
  }

  updateShots(dt) {
    for (const shot of this.shots) {
      const from = positionOf(shot);
      shot.prevX = shot.x;
      shot.prevZ = shot.z;
      shot.life -= dt;
      move(shot, shot.angle, shot.speed * dt);
      const radius = projectileRadius(shot.weapon);
      const wall = firstArenaExit(this.layout, from, shot, radius);
      if (wall) { shot.x = wall.x; shot.z = wall.z; }
      const targets = [];
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0 || shot.hitIds.has(enemy.id)) continue;
        const landing = pointLineDistance(enemy.x, enemy.z, shot.prevX, shot.prevZ, shot.x, shot.z);
        const fromStart = length(enemy.x - shot.prevX, enemy.z - shot.prevZ);
        if (landing < enemy.radius + radius && !firstArenaExit(this.layout, from, enemy)) {
          targets.push({enemy, fromStart});
        }
      }
      targets.sort((a,b) => a.fromStart - b.fromStart);
      const target = targets[0]?.enemy;
      if (shot.weapon === "cannon" && (target || wall || shot.life <= 0)) {
        this.explode(shot, target);
        shot.life = 0;
      } else {
        for (const contact of targets) {
          const damage = this.damageEnemy(contact.enemy, shot.damage, "mini", shot.prevX, shot.prevZ, shot.critical);
          if (shot.lastContact) this.proc("pierce", contact.enemy, shot.lastContact, damage);
          shot.lastContact = positionOf(contact.enemy);
          shot.hitIds.add(contact.enemy.id);
          if (shot.hitIds.size > shot.pierce) {
            shot.life = 0;
            break;
          }
        }
        if (wall) shot.life = 0;
      }
    }
    this.shots = this.shots.filter(shot => shot.life > 0);
  }

  explode(shot, direct) {
    this.event("explode", { weapon: "cannon", x: shot.x, z: shot.z, radius: shot.radius });
    this.event("blast", { weapon: "cannon", x: shot.x, z: shot.z, radius: shot.radius });
    let chained = null;
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      const dist = distance(shot, enemy);
      if (enemy !== direct && (dist > shot.radius + 1.8 || firstArenaExit(this.layout,shot,enemy))) continue;
      if (enemy !== direct && dist > shot.radius + enemy.radius * .4) {
        if (dist <= shot.radius + 1.8 && (!chained || dist < distance(shot,chained))) chained = enemy;
        continue;
      }
      const damage = enemy === direct ? shot.damage : shot.damage * (1 - .42 * clamp(dist / shot.radius, 0, 1));
      this.damageEnemy(enemy, damage, "cannon", shot.x, shot.z, shot.critical);
    }
    const chain = this.rank("chain");
    if (chain && chained) {
      const damage = this.damageEnemy(chained, shot.damage * .3 * chain, "cannon", shot.x, shot.z);
      this.proc("chain", chained, shot, damage);
    }
  }

  damageEnemy(enemy, base, weapon, fromX, fromZ, critical = false, pulse = false) {
    if (enemy.hp <= 0 || (enemy.phase === "awaken" && this.elapsed + 1e-8 < enemy.rageAt + HELL_BOSS_RULES.awaken)) return 0;
    const guardFacing = Math.abs(wrap(direction(enemy, { x: fromX, z: fromZ }) - enemy.angle));
    const blocked = ((enemy.kind === "guard" && enemy.phase !== "recover") ||
      (enemy.throne && enemy.exposure !== "core")) && guardFacing < .83;
    const exposure = enemy.kind === "boss" && enemy.phase === "recover" ? enemy.exposure : null;
    const weak = exposure === "core" || (exposure === "flank" && guardFacing >= 1.36);
    const weakMultiplier = exposure === "core" ? 1.55 : 1.3;
    if (this.training === "pulse" && !pulse) return 0;
    if (this.training === "dodge" || (this.training === "swap" || this.training === "blast") && weapon !== "cannon") return 0;
    const sealed = this.hell && enemy.throne && (!weak || exposure !== "flank");
    const factor = sealed ? 0 : blocked ? (weapon === "cannon" ? .58 : .26) : weak ? weakMultiplier : enemy.kind === "boss" ? (enemy.throne && guardFacing >= 1.36 ? .88 : .56) : 1;
    // A burst can reach one threshold, but cannot pass through a new shield in the same tick.
    const floor = this.hell && enemy.kind === "boss" && enemy.rage < 2
      ? Math.floor(enemy.maxHp * (2 - enemy.rage) / 3) : 0;
    const damage = Math.min(Math.max(0, enemy.hp - floor), Math.round(base * factor));
    enemy.hp -= damage;
    if (weak) this.combatStats[exposure === "core" ? "coreDamage" : "flankDamage"][weapon] += damage;
    enemy.hitT = .16;
    enemy.recoil = blocked ? .14 : weapon === "cannon" ? 1 : .33;
    if (enemy.kind !== "boss" && !blocked && weapon === "cannon" && enemy.phase !== "windup" && enemy.phase !== "attack") {
      const knock = direction({ x: fromX, z: fromZ }, enemy);
      enemy.vx += Math.sin(knock) * 4.2;
      enemy.vz += Math.cos(knock) * 4.2;
    }
    ++this.shotHits;
    this.event("hit", { id: enemy.id, target: "enemy", kind: enemy.kind, damage, amount: damage, blocked, weak, critical, weapon, x: enemy.x, z: enemy.z });
    if (enemy.hp > 0) {
      if (damage && this.hell && enemy.kind === "boss" && enemy.rage < 2 && enemy.hp === floor) this.awakenBoss(enemy);
      const lastStand = this.hell && enemy.throne && enemy.rage === 2 && !enemy.lastStand;
      if (damage && lastStand && enemy.hp <= enemy.maxHp * HELL_BOSS_RULES.lastStandFraction) {
        enemy.lastStand = true;
        enemy.exposure = null;
        this.beginAttack(enemy,"ring",true);
      }
      return damage;
    }
    enemy.phase = "dead";
    enemy.t = 0;
    enemy.deathT = 0;
    enemy.plan = null;
    enemy.exposure = null;
    ++this.kills;
    if (enemy.summoned) {
      this.combatStats.summonedKills[weapon] += 1;
      if (this.summonStartedAt !== null && !this.enemies.some(candidate => candidate.summoned && candidate.hp > 0)) {
        this.combatStats.summonClearSeconds.push(this.elapsed - this.summonStartedAt);
        this.summonStartedAt = null;
        const king = this.enemies.find(e => this.hell && e.throne && e.hp > 0);
        if (king) king.oweFlank = true;
      }
    }
    const reward = SPECS[enemy.kind];
    this.gold += reward.gold;
    this.event("kill", { id: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z, xp: reward.xp });
    if (this.p.hp > 0 && this.rank("recycle") && this.buildRandom() < .25 * this.rank("recycle")) {
      this.healUpgrade(8,enemy);
    }
    if (this.p.hp > 0) this.gainXp(reward.xp);
    return damage;
  }

  gainXp(amount) {
    const p = this.p;
    p.xp += amount;
    while (p.level < MAX_LEVEL && p.xp >= p.maxXp) {
      p.xp -= p.maxXp;
      p.level += 1;
      p.maxXp = xpFor(p.level);
      p.maxHp += 4;
      p.hp = Math.min(p.maxHp, p.hp + 4);
      if (this.rank("repair")) this.healUpgrade(12 * this.rank("repair"),p);
      this.event("level", { level: p.level, hp: p.hp, maxHp: p.maxHp, xp: p.xp, maxXp: p.maxXp, x: p.x, z: p.z });
    }
    p.xp = Math.min(p.xp, p.maxXp);
  }

  damagePlayer(enemy, damage) {
    if (this.training) return;
    damage *= this.difficulty.damage;
    if (this.p.invulnerable > 0 || this.p.hp <= 0) return;
    damage = Math.round(damage * (1 - .1 * this.rank("armor")));
    if (this.rank("shield") && this.shieldCd === 0 && this.p.hp <= .3 * this.p.maxHp) {
      this.shieldCd = 12;
      const absorbed = Math.min(damage,20);
      damage -= absorbed;
      this.combatStats.absorbed += absorbed;
      this.proc("shield",this.p,enemy,absorbed);
    }
    this.p.hp = Math.max(0, this.p.hp - damage);
    this.p.invulnerable = .6;
    if (!damage) return;
    if (enemy.kind === "imp") {
      this.p.snaredUntil = this.elapsed + 1.4;
      this.event("snare", {x:this.p.x, z:this.p.z});
    }
    this.p.hitT = .26;
    const fields = { id: enemy.id, kind: enemy.kind, target: "player", damage, amount: damage, x: this.p.x, z: this.p.z };
    this.event("playerHit", fields);
  }

  phase(enemy, phase, time) {
    enemy.phase = phase;
    enemy.t = time;
    enemy.phaseTime = time;
  }

  awakenBoss(enemy) {
    enemy.rage++;
    enemy.enraged = true;
    enemy.rageAt = this.elapsed;
    if (this.hell) {
      enemy.plan = enemy.exposure = null;
      enemy.vx = enemy.vz = 0;
      enemy.moving = false;
      this.phase(enemy, "awaken", HELL_BOSS_RULES.awaken);
    }
    this.event("enrage", {id:enemy.id, x:enemy.x, z:enemy.z, stage:enemy.rage});
  }

  updateEnemy(enemy, dt) {
    enemy.shockT = Math.max(0,(enemy.shockT ?? 0)-dt);
    if (["shoot","swap","blast","pulse"].includes(this.training) && enemy.hp > 0) return;
    if (enemy.phase === "dead") {
      enemy.deathT += dt;
      return;
    }
    enemy.t = Math.max(0, enemy.t - dt);
    enemy.hitT = Math.max(0, enemy.hitT - dt);
    enemy.recoil = Math.max(0, enemy.recoil - 3.5 * dt);
    slide(this.layout, enemy, enemy.vx * dt, enemy.vz * dt, enemy.radius);
    enemy.vx *= Math.max(0, 1 - 7 * dt);
    enemy.vz *= Math.max(0, 1 - 7 * dt);
    enemy.moving = false;
    if (enemy.phase === "awaken") {
      if (this.elapsed + 1e-8 < enemy.rageAt + HELL_BOSS_RULES.awaken) return;
      this.phase(enemy, "chase", 0);
    }
    if (enemy.kind === "boss" && enemy.rage < 2 && enemy.hp * 3 <= enemy.maxHp * (2 - enemy.rage)) {
      this.awakenBoss(enemy);
      if (this.hell) return;
    }
    const p = this.p;
    const range = distance(enemy, p);
    if (enemy.phase === "idle" || enemy.phase === "recover") {
      if (enemy.t > 0) return;
      this.phase(enemy, "chase", 0);
      enemy.plan = null;
      enemy.exposure = null;
    }
    if (enemy.phase === "windup") {
      if (enemy.t > 0) return;
      this.executeAttack(enemy);
      return;
    }
    if (enemy.phase === "attack") {
      if (enemy.plan.type === "leap" || enemy.plan.type === "charge") {
        const {plan} = enemy;
        const previous = positionOf(enemy);
        const progress = 1 - enemy.t / ATTACK_SECONDS[plan.type];
        enemy.x = plan.startX + (plan.endX - plan.startX) * progress;
        enemy.z = plan.startZ + (plan.endZ - plan.startZ) * progress;
        const clearance = pointLineDistance(p.x,p.z,previous.x,previous.z,enemy.x,enemy.z);
        const inReach = clearance <= plan.width + 1.1 && !firstArenaExit(this.layout,enemy,p);
        if (plan.type === "charge" && inReach) plan.nearMiss = true;
        if (inReach && clearance <= plan.width && !plan.didHit) {
          plan.didHit = true;
          plan.hitPlayer = p.invulnerable <= 0;
          this.damagePlayer(enemy, this.attackDamage(enemy));
        }
      }
      if (enemy.t === 0) this.recover(enemy);
      return;
    }
    const bossAttack = this.nextAttack(enemy,range);
    const trigger = enemy.kind === "imp" ? 4.35 : enemy.kind === "hound" ? 3.25 : enemy.kind === "guard" ? (this.wave>=4 ? 3.6 : 2.65) :
      bossAttack === "charge" ? (enemy.throne && enemy.rage && this.hell ? 8.0 : 6.5) : bossAttack === "summon" ? 8.6 : bossAttack === "sweep" ? 4.35 : 4.05;
    if (range > trigger || firstArenaExit(this.layout,enemy,p)) {
      const waypoint = waypointInArena(this.layout, enemy, p, enemy.radius);
      const towards = direction(enemy, waypoint);
      enemy.angle += wrap(towards - enemy.angle) * Math.min(1, dt * (enemy.kind === "boss" ? 6 : 10));
      const flank = range > 4.5 && distance(waypoint,p) < .2
        ? enemy.flank * (enemy.kind === "imp" ? .68 : enemy.kind === "hound" ? .24 : 0) : 0;
      moveEnemy(this.layout, enemy, towards + flank, SPECS[enemy.kind].speed * (1 + RAGE_PURSUIT[enemy.rage] * this.rageScale) * dt * (this.difficulty.pursuit ?? 1) * (enemy.shockT > 0 ? .53 : 1));
      enemy.moving = true;
      return;
    }
    this.beginAttack(enemy,bossAttack);
  }

  nextAttack(enemy,range) {
    if (enemy.kind === "hound" || enemy.kind === "imp") return "leap";
    if (enemy.kind === "guard") return "sweep";
    const cycle = enemy.throne ? THRONE_ATTACKS : FORGE_ATTACKS;
    if (!this.hell || !enemy.throne || !enemy.rage) return cycle[enemy.attackCount % cycle.length];
    // Reserve a flank opening even when the player keeps baiting charges at range.
    const limit = enemy.oweFlank && enemy.rage === 2 ? 1 : 2;
    if (enemy.sinceSweep >= limit) return "sweep";
    if (!enemy.oweFlank && enemy.sinceSummon >= 3) return "summon";
    if (range > 4.35) return "charge";
    return enemy.lastMove === "sweep" ? "slam" : "sweep";
  }

  beginAttack(enemy,type=this.nextAttack(enemy,distance(enemy,this.p)),followup=false) {
    const scaledWarning = { leap: .60, ring:.80, sweep: .92, slam: 1.18, charge: .88, summon: 1.30 }[type] * (1 - RAGE_WARNING_CUT[enemy.rage] * this.rageScale) * this.difficulty.warning;
    const windup = type === "ring" ? .80 : enemy.kind === "imp" ? .70
      : enemy.kind === "boss" && this.hell ? Math.max(HELL_BOSS_RULES.warning, scaledWarning) : scaledWarning;
    const angle = direction(enemy, this.p);
    enemy.angle = angle;
    enemy.vx = 0;
    enemy.vz = 0;
    const startX = enemy.x;
    const startZ = enemy.z;
    const chargeLength = this.hell && enemy.throne && enemy.rage ? 7.7 : 5.85;
    const travel = { charge:chargeLength, leap:enemy.kind === "imp" ? 4.9 : 3.7 }[type] ?? 0;
    const destination = {x:startX + Math.sin(angle) * travel, z:startZ + Math.cos(angle) * travel};
    const stop = travel ? firstArenaExit(this.layout,enemy,destination,enemy.radius) : null;
    const {x:endX, z:endZ} = stop ?? destination;
    const pathAngle = travel && (endX !== startX || endZ !== startZ) ? Math.atan2(endX-startX,endZ-startZ) : angle;
    enemy.plan = {
      type, x: startX, z: startZ, angle: pathAngle, startX, startZ, endX, endZ,
      radius: { ring:enemy.throne ? 8.1 : 7.5, slam: 4.25, sweep: enemy.throne ? 5.3 : this.wave>=4 ? 4.2 : 3.2, summon: 3.0 }[type] ?? .72,
      innerRadius:type === "ring" ? (enemy.throne ? 2.75 : 3.65) : 0, followup,
      length: Math.hypot(endX-startX,endZ-startZ),
      width: travel ? enemy.radius + .7 : 0, arc: type === "sweep" ? (followup && enemy.throne ? 1.72 : 1.12) : Math.PI,
      windup, danger:this.hell && (enemy.kind==="boss" || enemy.kind==="imp"), didHit:false,
    };
    if (!followup) {
      enemy.attackCount++;
      if (this.hell && enemy.throne) {
        enemy.sinceSweep = type === "sweep" ? 0 : enemy.sinceSweep+1;
        enemy.sinceSummon = type === "summon" ? 0 : enemy.sinceSummon+1;
        enemy.lastMove = type;
      }
    }
    if (this.hell && type === "summon") enemy.plan.summons = this.summonSites(enemy);
    this.phase(enemy, "windup", windup);
    this.event("telegraph", { id: enemy.id, kind: enemy.kind, ...enemy.plan, attackType: enemy.plan.type, plan: enemy.plan });
  }

  recover(enemy) {
    const {plan} = enemy;
    if (this.hell && enemy.throne && plan.type === "ring") return this.beginAttack(enemy,"slam",true);
    if (this.hell && enemy.throne && plan.type === "slam" && plan.followup) return this.beginAttack(enemy,"sweep",true);
    if (this.hell && enemy.kind === "boss" && enemy.rage === 2 && !plan.followup) {
      if (!enemy.throne && plan.type === "slam") return this.beginAttack(enemy,"ring",true);
      if (enemy.throne && enemy.lastStand && plan.type === "sweep") return this.beginAttack(enemy,"sweep",true);
    }
    if (this.hell && enemy.throne && enemy.rage && plan.type === "charge") {
      const imp=this.enemies.find(e=>e.kind==="imp" && e.hp>0);
      if (imp && imp.phase==="chase" && distance(imp,this.p)<=4.9 && !firstArenaExit(this.layout,imp,this.p)) {
        this.beginAttack(imp,"leap");
      }
    }
    let duration = enemy.kind === "boss" ? (enemy.enraged ? .85 : 1.15) : .6;
    if (enemy.kind === "boss" && (plan.type === "slam" || plan.type === "ring")) {
      enemy.exposure = "core";
      duration = enemy.enraged ? 1.35 : 1.65;
    } else if (enemy.kind === "boss" && ((enemy.throne && plan.type === "sweep") || (plan.type === "charge" && plan.nearMiss && !plan.hitPlayer))) {
      enemy.exposure = "flank";
      this.combatStats.flankOpenings += 1;
      duration = enemy.enraged ? 1.50 : 1.85;
    }
    if (enemy.throne && this.hell && enemy.exposure) {
      if (enemy.exposure !== "flank" || this.enemies.some(ally => ally.summoned && ally.hp > 0)) {
        if (enemy.exposure === "flank") {
          this.shieldReclosed = true;
          this.event("shieldRestore");
        }
        enemy.exposure = null;
      } else {
        enemy.oweFlank = false;
        duration = enemy.rage === 2 ? .90 : enemy.enraged ? 1.1 : 1.45;
      }
    }
    if (enemy.kind === "imp") {
      enemy.flank *= -1;
      duration = 1.65;
    }
    if (!enemy.exposure) duration *= this.difficulty.recovery ?? 1;
    this.phase(enemy,"recover",duration);
    if (enemy.exposure) {
      this.event("exposure", {
        kind:enemy.exposure, id:enemy.id, x:enemy.x, z:enemy.z, angle:enemy.angle, duration,
      });
    }
  }

  attackDamage(enemy) {
    const base = enemy.kind === "hound" ? this.options.houndDamage : SPECS[enemy.kind].damage;
    const pressure = this.wave >= 4 ? (enemy.throne ? 1.5 : 1.65) : 1;
    return Math.round(base * pressure * (1 + RAGE_DAMAGE[enemy.rage] * this.rageScale));
  }

  summonSites(enemy) {
    const living = this.enemies.filter(e => e.summoned && e.hp > 0);
    const count = Math.min(3 - living.filter(e => e.kind === "hound").length, enemy.enraged ? 3 : 2);
    const cx = clamp(enemy.x + Math.sin(enemy.angle) * 2.4,-9.6,9.6);
    const cz = clamp(enemy.z + Math.cos(enemy.angle) * 2.4,-5.7,5.7);
    const sites = [];
    const add = (kind,x,z) => sites.push({kind,...constrainToArena(this.layout,{x,z},SPECS[kind].radius)});
    if (enemy.throne && !living.some(e => e.kind === "guard")) add("guard",clamp(-cx,-7,7),clamp(cz-2,-6,6));
    for (let i=0;i<count;i++) {
      const side = (i-(count-1)/2)*1.05;
      add("hound",cx+Math.cos(enemy.angle)*side,cz-Math.sin(enemy.angle)*side);
    }
    return sites;
  }

  executeAttack(enemy) {
    const plan = enemy.plan;
    const p = this.p;
    this.phase(enemy, "attack", ATTACK_SECONDS[plan.type]);
    enemy.x = plan.startX;
    enemy.z = plan.startZ;
    enemy.angle = plan.angle;
    this.event("attack", { id: enemy.id, kind: enemy.kind, ...plan, attackType: plan.type, plan, x: enemy.x, z: enemy.z });
    if (plan.type === "summon") {
      const sites = plan.summons ?? this.summonSites(enemy);
      if (sites.length) this.summonStartedAt ??= this.elapsed;
      for (const site of sites) this.spawn(site.kind,site.x,site.z,{delay:site.kind === "guard" ? .65 : .55,summoned:true});
      return;
    }
    if (plan.type === "leap" || plan.type === "charge") return;
    const delta = Math.abs(wrap(direction(enemy, p) - plan.angle));
    const range = distance(enemy,p);
    if (range >= (plan.innerRadius ?? 0) && range < plan.radius && (plan.type === "ring" || delta < plan.arc) && !firstArenaExit(this.layout,enemy,p)) {
      this.damagePlayer(enemy, this.attackDamage(enemy));
    }
  }

  separate() {
    const live = this.enemies.filter(enemy => enemy.hp > 0);
    const pinned = enemy => enemy.phase === "windup" || enemy.phase === "attack" || enemy.phase === "awaken";
    for (let i = 0; i < live.length; i += 1) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j += 1) {
        const b = live[j];
        // Committed attacks stay aligned with the telegraph shown to the player.
        const aPinned = pinned(a);
        const bPinned = pinned(b);
        if (aPinned && bPinned) continue;
        const gap = distance(a, b);
        const minimum = a.radius + b.radius;
        if (gap >= minimum) continue;
        const angle = gap > .001 ? direction(a, b) : a.id;
        if (!aPinned) moveEnemy(this.layout, a, angle, (gap - minimum) * (bPinned ? .68 : .34));
        if (!bPinned) moveEnemy(this.layout, b, angle, (minimum - gap) * (aPinned ? .68 : .34));
      }
    }
  }
}

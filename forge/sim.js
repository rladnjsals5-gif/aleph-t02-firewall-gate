import {growth, MAX_LEVEL, xpFor} from "./growth.js";

export const FORGE_ARENA = Object.freeze({ halfX: 12, halfZ: 8 });
const GROUPS_PER_WAVE = 5;
const OPTIONS = Object.freeze({ houndDamage: 10 });
const SPECS = {
  hound: { hp: 42, speed: 4.1, radius: .43, damage: 10, gold: 5, xp: 3 },
  guard: { hp: 124, speed: 2.1, radius: .68, damage: 20, gold: 14, xp: 8 },
  boss: { hp: 1010, speed: 1.65, radius: 1.17, damage: 28, gold: 100, xp: 26 },
};
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const wrap = (n) => Math.atan2(Math.sin(n), Math.cos(n));
const length = Math.hypot;
const distance = (a, b) => length(a.x - b.x, a.z - b.z);
const direction = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
function bound(entity, margin) {
  entity.x = clamp(entity.x, -FORGE_ARENA.halfX + margin, FORGE_ARENA.halfX - margin);
  entity.z = clamp(entity.z, -FORGE_ARENA.halfZ + margin, FORGE_ARENA.halfZ - margin);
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

export class ForgeGame {
  constructor(seed = 1, options = {}) {
    this.seed = seed >>> 0 || 1;
    this.options = { ...OPTIONS, ...options };
    this.reset();
  }

  reset() {
    this.state = "title";
    this.rng = this.seed;
    this.elapsed = 0;
    this.kills = 0;
    this.gold = 0;
    this.wave = 0;
    this.upgrades = [];
    this.ranks = Object.create(null);
    this.pendingLevels = 0;
    this.buildRng = this.seed ^ 0x486b230a;
    this.skillCd = 0;
    this.shieldCd = 0;
    this.miniFired = 0;
    this.choices = [];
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
      x: 0, z: 5, angle: Math.PI, hp: 120, maxHp: 120, weapon: "mini",
      xp: 0, maxXp: xpFor(1), level: 1,
      nextWeapon: "mini", dashCd: 0, dashT: 0, dashAngle: Math.PI, swapT: 0, swapMax: .52,
      fireT: 0, hitT: 0, invulnerable: 0, vx: 0, vz: 0, spin: 0, recoil: 0, moving: false,
    };
  }

  start() {
    this.reset();
    this.state = "playing";
    this.enterWave(1);
    return this;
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
    const enemy = {
      id: ++this.nextId, kind, x, z, angle: 0, radius: spec.radius, hp: spec.hp, maxHp: spec.hp,
      phase: "idle", t: options.delay ?? .55, phaseTime: options.delay ?? .55,
      hitT: 0, recoil: 0, deathT: 0, moving: false, plan: null, attackCount: 0,
      flank: this.random() > .5 ? 1 : -1, vx: 0, vz: 0, enraged: false,
    };
    this.enemies.push(enemy);
    this.event("spawn", { id: enemy.id, kind, x, z });
    return enemy;
  }

  enterWave(wave) {
    this.wave = wave;
    this.choices = [];
    this.waveClearT = null;
    this.shots = [];
    this.enemies = [];
    this.group = 0;
    this.formation = ["무리", "파수", "혼합"][this.seed % 3];
    if (wave < 3) this.spawnGroup();
    else this.spawn("boss", 0, -4.1, { delay: 1.1 });
    if (wave > 1) {
      this.p.hp = Math.min(this.p.maxHp, this.p.hp + 24);
      this.p.x = 0;
      this.p.z = 5;
      this.p.angle = Math.PI;
      this.p.invulnerable = .35;
    }
    this.event("wave", { wave });
  }

  spawnGroup() {
    const formation = this.seed % 3;
    if (this.wave === 1 && this.group === 0) {
      this.spawn("hound", 0, -.9, { delay: .35 });
      return;
    }
    if (this.wave === 1) {
      const count = [1, 3, 4, 5, 5][this.group] + (formation === 0 && this.group > 1 ? 1 : 0);
      const spread = this.group % 2 ? .94 : 1.65;
      const flank = this.group % 2 ? 1 : -1;
      for (let i = 0; i < count; i += 1) {
        const row = i % 2;
        const x = ((i - (count - 1) / 2) * spread) + flank * 2.3;
        const z = this.group === 3 && row ? 3.2 : -4.1 + row * .9;
        this.spawn("hound", x, z, { delay: .55 + .17 * i });
      }
      return;
    }
    const guardX = [0, -3, 3, -4.4, 0][this.group];
    const guardZ = [-3.15, -3.15, -3.15, 1.4, -5.3][this.group];
    this.spawn("guard", guardX, guardZ, { delay: .8 });
    if (this.group > 1 || (this.group === 1 && formation === 1)) {
      this.spawn("guard", guardX === 0 ? 4.4 : -guardX, -4.3, { delay: 1.3 });
    }
    const count = [2, 3, 3, 4, 4][this.group] + (formation === 0 ? 1 : 0);
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 ? -1 : 1;
      const z = this.group === 4 && side > 0 ? 2.7 : -2.2 - i * .44;
      this.spawn("hound", side * (3.2 + Math.floor(i / 2) * 1.1), z,
        { delay: .88 + i * .22 });
    }
  }

  rank(id) {
    return this.ranks[id] ?? 0;
  }

  buildRandom() {
    this.buildRng = (Math.imul(this.buildRng, 1664525) + 1013904223) >>> 0;
    return this.buildRng / 4294967296;
  }

  offerGrowth() {
    const pool = growth.filter(card => this.rank(card.id) < card.cap);
    this.choices = [];
    while (pool.length && this.choices.length < 3) {
      const [card] = pool.splice(Math.floor(this.buildRandom() * pool.length), 1);
      this.choices.push({...card, rank: this.rank(card.id) + 1});
    }
    this.state = "upgrade";
    this.event("upgradeReady", { choices: this.choices });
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
    if (card.id === "repair") this.p.hp = Math.min(this.p.maxHp, this.p.hp + 12);
    this.event("upgrade", { id: card.id });
    this.pendingLevels -= 1;
    if (this.pendingLevels) this.offerGrowth();
    else {
      this.choices = [];
      this.state = "playing";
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
    this.updatePlayer(dt, input);
    for (const enemy of this.enemies) this.updateEnemy(enemy, dt);
    this.separate();
    this.enemies = this.enemies.filter(enemy => enemy.phase !== "dead" || enemy.deathT < 1.1);
    this.updateShots(dt);
    if (this.p.hp <= 0) {
      this.state = "defeat";
      this.event("defeat", { x: this.p.x, z: this.p.z });
      return;
    }
    if (this.pendingLevels) {
      this.offerGrowth();
      return;
    }
    if (this.wave === 3 && !this.enemies.some(enemy => enemy.kind === "boss" && enemy.hp > 0)) {
      this.state = "victory";
      this.event("victory", { x: this.p.x, z: this.p.z });
      return;
    }
    if (this.enemies.some(enemy => enemy.hp > 0)) return;
    this.waveClearT ??= .85;
    this.waveClearT -= dt;
    if (this.waveClearT > 0) return;
    if (this.wave < 3 && this.group < GROUPS_PER_WAVE - 1) {
      this.group += 1;
      this.waveClearT = null;
      this.spawnGroup();
      this.event("group", { group: this.group + 1, wave: this.wave });
      return;
    }
    this.enterWave(this.wave + 1);
  }

  updatePlayer(dt, input) {
    const p = this.p;
    const agile = this.rank("dash");
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.shieldCd = Math.max(0, this.shieldCd - dt);
    if (input.skill && this.skillCd === 0 && !p.swapT && !p.dashT) {
      this.skillCd = 9 * (1 - .2 * this.rank("cool"));
      this.event("blast", {weapon:"cannon", x:p.x, z:p.z, radius:3.1});
      for (const enemy of this.enemies) {
        if (enemy.hp > 0 && distance(enemy,p) <= 3.1) {
          this.damageEnemy(enemy, 30 * (1 + .15 * this.rank("bullet")), "cannon", p.x, p.z);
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
    const speed = p.swapT > 0 ? 3.1 : input.fire && p.weapon === "cannon" ? 3.6 : 4.7;
    p.vx = p.dashT > 0 ? Math.sin(p.dashAngle) * 13 : dx * speed * (1 + .1 * this.rank("step"));
    p.vz = p.dashT > 0 ? Math.cos(p.dashAngle) * 13 : dz * speed * (1 + .1 * this.rank("step"));
    p.moving = length(p.vx, p.vz) > .05;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.dashT = Math.max(0, p.dashT - dt);
    bound(p, .43);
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
      damage: ((cannon ? 48 : 13) + charged) * (1 + .15 * this.rank("bullet")) * (critical ? 1.6 : 1),
      pierce: cannon ? 0 : this.rank("pierce"), hitIds: new Set(), critical,
    };
    move(shot, p.angle, .67);
    shot.prevX = shot.x;
    shot.prevZ = shot.z;
    this.shots.push(shot);
    p.recoil = cannon ? 1 : .4;
    ++this.shotsFired;
    this.event("shot", { id: shot.id, weapon: shot.weapon, x: shot.x, z: shot.z, angle: shot.angle });
  }

  updateShots(dt) {
    for (const shot of this.shots) {
      shot.prevX = shot.x;
      shot.prevZ = shot.z;
      shot.life -= dt;
      move(shot, shot.angle, shot.speed * dt);
      const targets = [];
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0 || shot.hitIds.has(enemy.id)) continue;
        const landing = pointLineDistance(enemy.x, enemy.z, shot.prevX, shot.prevZ, shot.x, shot.z);
        const fromStart = length(enemy.x - shot.prevX, enemy.z - shot.prevZ);
        if (landing < enemy.radius + (shot.weapon === "cannon" ? .16 : .10)) {
          targets.push({enemy, fromStart});
        }
      }
      targets.sort((a,b) => a.fromStart - b.fromStart);
      const target = targets[0]?.enemy;
      const boundary = Math.abs(shot.x) >= 12 || Math.abs(shot.z) >= 8;
      if (shot.weapon === "cannon" && (target || boundary || shot.life <= 0)) {
        shot.x = clamp(shot.x, -12, 12);
        shot.z = clamp(shot.z, -8, 8);
        this.explode(shot, target);
        shot.life = 0;
      } else {
        for (const contact of targets) {
          this.damageEnemy(contact.enemy, shot.damage, "mini", shot.prevX, shot.prevZ, shot.critical);
          shot.hitIds.add(contact.enemy.id);
          if (shot.hitIds.size > shot.pierce) {
            shot.life = 0;
            break;
          }
        }
        if (boundary) shot.life = 0;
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
      if (enemy !== direct && dist > shot.radius + enemy.radius * .4) {
        if (dist <= shot.radius + 1.8 && (!chained || dist < distance(shot,chained))) chained = enemy;
        continue;
      }
      const damage = enemy === direct ? shot.damage : shot.damage * (1 - .42 * clamp(dist / shot.radius, 0, 1));
      this.damageEnemy(enemy, damage, "cannon", shot.x, shot.z, shot.critical);
    }
    const chain = this.rank("chain");
    if (chain && chained) {
      this.event("blast", {weapon:"cannon", x:chained.x, z:chained.z, radius:.85});
      this.damageEnemy(chained, shot.damage * .3 * chain, "cannon", shot.x, shot.z);
    }
  }

  damageEnemy(enemy, base, weapon, fromX, fromZ, critical = false) {
    if (enemy.hp <= 0) return;
    const guardFacing = Math.abs(wrap(direction(enemy, { x: fromX, z: fromZ }) - enemy.angle));
    const blocked = enemy.kind === "guard" && enemy.phase !== "recover" && guardFacing < .83;
    const weak = enemy.kind === "boss" && enemy.phase === "recover" && enemy.plan?.type !== "charge";
    const factor = blocked ? (weapon === "cannon" ? .58 : .26) : weak ? 1.45 : enemy.kind === "boss" ? .56 : 1;
    const damage = Math.round(base * factor);
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.hitT = .16;
    enemy.recoil = blocked ? .14 : weapon === "cannon" ? 1 : .33;
    if (enemy.kind !== "boss" && !blocked && weapon === "cannon") {
      const knock = direction({ x: fromX, z: fromZ }, enemy);
      enemy.vx += Math.sin(knock) * 4.2;
      enemy.vz += Math.cos(knock) * 4.2;
    }
    ++this.shotHits;
    this.event("hit", { id: enemy.id, target: "enemy", kind: enemy.kind, damage, amount: damage, blocked, weak, critical, weapon, x: enemy.x, z: enemy.z });
    if (enemy.hp > 0) return;
    enemy.phase = "dead";
    enemy.t = 0;
    enemy.deathT = 0;
    enemy.plan = null;
    ++this.kills;
    const reward = SPECS[enemy.kind];
    this.gold += reward.gold;
    this.event("kill", { id: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z, xp: reward.xp });
    if (this.p.hp > 0 && this.rank("recycle") && this.buildRandom() < .25 * this.rank("recycle")) {
      this.p.hp = Math.min(this.p.maxHp, this.p.hp + 8);
    }
    if (this.p.hp > 0) this.gainXp(reward.xp);
  }

  gainXp(amount) {
    const p = this.p;
    p.xp += amount;
    while (p.level < MAX_LEVEL && p.xp >= p.maxXp) {
      p.xp -= p.maxXp;
      p.level += 1;
      p.maxXp = xpFor(p.level);
      this.pendingLevels += 1;
      p.maxHp += 4;
      p.hp = Math.min(p.maxHp, p.hp + 4 + 12 * this.rank("repair"));
      this.event("level", { level: p.level, hp: p.hp, maxHp: p.maxHp, xp: p.xp, maxXp: p.maxXp, x: p.x, z: p.z });
    }
    p.xp = Math.min(p.xp, p.maxXp);
  }

  damagePlayer(enemy, damage) {
    if (this.p.invulnerable > 0 || this.p.hp <= 0) return;
    damage = Math.round(damage * (1 - .1 * this.rank("armor")));
    if (this.rank("shield") && this.shieldCd === 0 && this.p.hp <= .3 * this.p.maxHp) {
      this.shieldCd = 12;
      damage = Math.max(0,damage - 20);
      this.event("blast", {weapon:"mini", x:this.p.x, z:this.p.z, radius:1});
    }
    this.p.hp = Math.max(0, this.p.hp - damage);
    this.p.hitT = .26;
    this.p.invulnerable = .6;
    const fields = { id: enemy.id, kind: enemy.kind, target: "player", damage, amount: damage, x: this.p.x, z: this.p.z };
    this.event("playerHit", fields);
  }

  phase(enemy, phase, time) {
    enemy.phase = phase;
    enemy.t = time;
    enemy.phaseTime = time;
  }

  updateEnemy(enemy, dt) {
    if (enemy.phase === "dead") {
      enemy.deathT += dt;
      return;
    }
    enemy.t = Math.max(0, enemy.t - dt);
    enemy.hitT = Math.max(0, enemy.hitT - dt);
    enemy.recoil = Math.max(0, enemy.recoil - 3.5 * dt);
    enemy.x += enemy.vx * dt;
    enemy.z += enemy.vz * dt;
    enemy.vx *= Math.max(0, 1 - 7 * dt);
    enemy.vz *= Math.max(0, 1 - 7 * dt);
    enemy.moving = false;
    bound(enemy, enemy.radius);
    if (enemy.kind === "boss" && !enemy.enraged && enemy.hp <= enemy.maxHp * .5 && enemy.phase !== "attack") {
      enemy.enraged = true;
      this.event("enrage", { id: enemy.id, x: enemy.x, z: enemy.z });
    }
    const p = this.p;
    const range = distance(enemy, p);
    if (enemy.phase === "idle" || enemy.phase === "recover") {
      if (enemy.t > 0) return;
      this.phase(enemy, "chase", 0);
      enemy.plan = null;
    }
    if (enemy.phase === "windup") {
      if (enemy.t > 0) return;
      this.executeAttack(enemy);
      return;
    }
    if (enemy.phase === "attack") {
      if (enemy.plan.type === "leap" || enemy.plan.type === "charge") {
        move(enemy, enemy.plan.angle, (enemy.plan.type === "leap" ? 11 : 13) * dt);
        bound(enemy, enemy.radius);
        const hit = distance(enemy, p) <= enemy.radius + .7;
        if (hit && !enemy.plan.didHit) {
          enemy.plan.didHit = true;
          this.damagePlayer(enemy, this.attackDamage(enemy));
        }
      }
      if (enemy.t === 0) this.phase(enemy, "recover", enemy.kind === "boss" ? (enemy.enraged ? 1 : 1.4) : .6);
      return;
    }
    const towards = direction(enemy, p);
    enemy.angle += wrap(towards - enemy.angle) * Math.min(1, dt * (enemy.kind === "boss" ? 6 : 10));
    const bossAttack = enemy.kind === "boss" ? enemy.attackCount % 3 : -1;
    const trigger = enemy.kind === "hound" ? 3.25 : enemy.kind === "guard" ? 2.65 :
      bossAttack === 1 ? 6.5 : bossAttack === 2 ? 8.6 : 4.05;
    if (range > trigger) {
      const flank = enemy.kind === "hound" && range > 5 ? enemy.flank * .24 : 0;
      move(enemy, towards + flank, SPECS[enemy.kind].speed * dt);
      bound(enemy, enemy.radius);
      enemy.moving = true;
      return;
    }
    this.beginAttack(enemy);
  }

  beginAttack(enemy) {
    const type = enemy.kind === "hound" ? "leap" : enemy.kind === "guard" ? "sweep" : ["slam", "charge", "summon"][enemy.attackCount % 3];
    const windup = { leap: .60, sweep: .92, slam: 1.18, charge: .88, summon: 1.30 }[type] * (enemy.enraged ? .83 : 1);
    const angle = direction(enemy, this.p);
    enemy.angle = angle;
    enemy.plan = {
      type, x: enemy.x, z: enemy.z, angle,
      radius: { slam: 4.25, sweep: 3.2, summon: 3.0 }[type] ?? .72,
      length: type === "charge" ? 5.85 : type === "leap" ? 3.7 : 0,
      width: type === "charge" ? 1.2 : .75, arc: type === "sweep" ? 1.12 : Math.PI,
      windup, didHit: false,
    };
    enemy.attackCount += 1;
    this.phase(enemy, "windup", windup);
    this.event("telegraph", { id: enemy.id, kind: enemy.kind, ...enemy.plan, attackType: enemy.plan.type, plan: enemy.plan });
  }

  attackDamage(enemy) {
    return enemy.kind === "hound" ? this.options.houndDamage : Math.round(SPECS[enemy.kind].damage * (enemy.enraged ? 1.15 : 1));
  }

  executeAttack(enemy) {
    const plan = enemy.plan;
    const p = this.p;
    this.phase(enemy, "attack", { leap: .31, sweep: .20, slam: .25, charge: .42, summon: .22 }[plan.type]);
    this.event("attack", { id: enemy.id, kind: enemy.kind, ...plan, attackType: plan.type, plan, x: enemy.x, z: enemy.z });
    if (plan.type === "summon") {
      const livingHounds = this.enemies.filter(candidate => candidate.kind === "hound" && candidate.hp > 0).length;
      if (livingHounds <= 2) {
        const x = enemy.x + Math.sin(enemy.angle) * 2;
        const z = enemy.z + Math.cos(enemy.angle) * 2;
        for (const side of (livingHounds === 2 ? [1] : [-1, 1])) {
          this.spawn("hound", clamp(x + side * .85, -11, 11), clamp(z + side * .38, -7, 7), { delay: .55 });
        }
      }
      return;
    }
    if (plan.type === "leap" || plan.type === "charge") return;
    const delta = Math.abs(wrap(direction(enemy, p) - plan.angle));
    if (distance(enemy, p) < plan.radius && delta < plan.arc) this.damagePlayer(enemy, this.attackDamage(enemy));
  }

  separate() {
    const live = this.enemies.filter(enemy => enemy.hp > 0);
    for (let i = 0; i < live.length; i += 1) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j += 1) {
        const b = live[j];
        const gap = distance(a, b);
        const minimum = a.radius + b.radius;
        if (gap >= minimum) continue;
        const angle = gap > .001 ? direction(a, b) : a.id;
        move(a, angle, (gap - minimum) * .34);
        move(b, angle, (minimum - gap) * .34);
        bound(a, a.radius);
        bound(b, b.radius);
      }
    }
  }
}

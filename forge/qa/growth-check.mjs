import assert from "node:assert/strict";
import {ForgeGame} from "../sim.js";
import {growth, MAX_LEVEL} from "../growth.js";
import {firstArenaExit, waypointInArena} from "../arena-layout.js";
const game = new ForgeGame(11).start();
const originalEnemy = game.enemies[0];
game.gainXp(31);
game.step(1/60);
assert.equal(game.state,"playing");
assert.equal(game.p.level,3);
assert.equal(game.p.xp,5);
assert.equal(game.enemies[0],originalEnemy);
assert.equal(game.choices.length,0);
assert.equal(game.upgrades.length,0);
assert.equal(game.rerollGrowth(),false);

const groups = game.campaign[0].groups;
for (let group = 0; group < groups; group++) {
  assert.equal(game.group,group);
  assert.equal(game.state,"playing");
  for (const enemy of game.enemies) game.damageEnemy(enemy,4 * enemy.maxHp,"cannon",game.p.x,game.p.z);
  for (let frame = 0; frame < 60; frame++) game.step(1/60);
}
assert.equal(game.state,"upgrade");
assert.equal(game.choices.length,3);
assert.equal(new Set(game.choices.map(card=>card.id)).size,3);
assert(game.choices.every(card => ["S","A","B"].includes(card.tier)));
const time = game.elapsed;
game.step(.2,{fire:true,dx:1});
assert.equal(game.elapsed,time);
assert.equal(game.shotsFired,0);
assert.equal(game.choose(-1),false);
const initialIds = game.choices.map(card => card.id);
const wallet = game.gold;
assert.equal(game.rerollState,"ready");
assert(game.rerollGrowth());
const newOffer = game.choices;
assert.equal(new Set(newOffer.map(card => card.id)).size,3);
assert(newOffer.every(card => !initialIds.includes(card.id)));
assert.equal(game.gold,wallet);
assert.equal(game.elapsed,time);
assert.equal(game.state,"upgrade");
assert.equal(game.portal,null);
assert.deepEqual(game.upgrades,[]);
const rngAfterReroll = game.buildRng;
assert.equal(game.rerollGrowth(),false);
assert.equal(game.choices,newOffer);
assert.equal(game.buildRng,rngAfterReroll);
const picked = game.choices[0];
assert(game.choose(0));
assert.equal(game.state,"playing");
assert.deepEqual(game.upgrades,[picked.id]);
assert.equal(game.rank(picked.id),1);
assert.equal(game.choose(1),false);
assert.equal(game.rerollGrowth(),false);
assert.equal(game.enemies.length,0);
assert(game.portal);
game.step(.2);
assert.equal(game.wave,1);
const approachPortal = run => {
  const goal = run.portal.armed ? run.portal : run.layout.entry;
  const next = waypointInArena(run.layout,run.p,goal,.43);
  return { dx:next.x - run.p.x, dz:next.z - run.p.z };
};
for (let frame = 0; frame < 300 && game.portal; frame++) game.step(1/60,approachPortal(game));
assert.equal(game.wave,2);
assert.equal(game.portal,null);
game.gainXp(5000);
game.step(1/60);
assert.equal(game.p.level,MAX_LEVEL);
assert.equal(game.state,"playing");
assert.deepEqual(game.upgrades,[picked.id]);
assert.equal(game.p.maxXp,0);
assert.equal(game.p.xp,0);
game.start();
assert.equal(game.p.level,1);
assert.equal(game.upgrades.length,0);
assert.equal(game.rank(picked.id),0);

// Isolate each card's last available rank and check the normal offer/choose path at its cap.
for (const last of growth) {
  const capped = new ForgeGame(11).start();
  capped.ranks = Object.fromEntries(growth.map(card => [card.id,card.cap]));
  capped.ranks[last.id]--;
  capped.offerGrowth();
  assert.deepEqual(capped.choices.map(card => [card.id,card.rank]),[[last.id,last.cap]]);
  assert.equal(capped.rerollGrowth(),false);
  assert(capped.choose(0));
  assert.equal(capped.rank(last.id),last.cap);
  capped.offerGrowth();
  assert.equal(capped.choices.length,0);
  assert.equal(capped.choose(0),false);
}

// Near the rank cap, use every new candidate before repeating any previous card.
for (let eligible = 3; eligible <= 6; eligible++) {
  const run = new ForgeGame(11).start();
  run.ranks = Object.fromEntries(growth.map((card,i) => [card.id,card.cap - Number(i < eligible)]));
  run.offerGrowth();
  const seen = new Set(run.choices.map(card => card.id));
  assert.equal(run.rerollGrowth(),eligible > 3);
  assert.equal(run.choices.length,3);
  assert.equal(new Set(run.choices.map(card => card.id)).size,3);
  assert.equal(run.choices.filter(card => !seen.has(card.id)).length,eligible - 3);
  assert(run.choices.every(card => card.rank === card.cap && run.rank(card.id) < card.cap));
}

const practice = new ForgeGame(7).startTraining();
practice.training = "open";
practice.state = "shop";
assert(practice.openTrainingGrowth());
assert(practice.rerollGrowth());
assert(practice.choose(1));
assert.equal(practice.state,"victory");
practice.start();
practice.offerGrowth();
assert.equal(practice.rerollState,"ready");
practice.gold = 60;
assert(practice.buy("tune"));
const goldAfterPurchase = practice.gold;
assert(practice.rerollGrowth());
assert.equal(practice.gold,goldAfterPurchase);
assert.equal(practice.weaponTuning,1);
assert.equal(practice.buy("tune"),false);

const build = new ForgeGame(2).start();
build.ranks = {bullet:1,pierce:1,armor:1,cool:1,shell:1,step:1,spin:1,volt:1,dash:1};
build.p.angle=Math.PI;
build.fire();
assert(build.shots[0].damage>13);
assert.equal(build.shots[0].pierce,1);
build.p.weapon="cannon";
build.fire();
assert.equal(build.shots[1].radius,2.9375);
build.damagePlayer(build.enemies[0],20);
assert.equal(build.p.hp,102);
build.updatePlayer(0,{skill:true});
assert.equal(build.skillCd,7.2);
const check = new ForgeGame(5).start();
check.ranks = {pierce:1};
check.enemies = [];
check.spawn("hound",check.p.x,check.p.z-3);
check.spawn("hound",check.p.x,check.p.z-4);
check.p.angle=Math.PI;
check.fire();
for(let i=0;i<9;i++) check.updateShots(1/60);
assert.deepEqual(check.enemies.map(enemy=>enemy.hp),[29,29]);

const equipped = id => {
  for (let seed = 1; seed <= 200; seed++) {
    const run = new ForgeGame(seed).start();
    run.offerGrowth();
    const index = run.choices.findIndex(card => card.id === id);
    if (index < 0) continue;
    assert(run.choose(index));
    run.enterWave(1); // Place the selected card back in an identical first-room fixture.
    return run;
  }
  assert.fail(`No seeded first-rank offer for ${id}`);
};
const effects = new Map();
const baseline = new ForgeGame(7).start();
baseline.updatePlayer(1/60, {dx:1,fire:true});
const test = (id, verify) => {
  verify(equipped(id));
  effects.set(id, true);
};
test("bullet", g=>{g.fire();assert.equal(g.shots[0].damage,13*1.15);});
test("spin", g=>{g.updatePlayer(1/60,{fire:true});assert(g.p.fireT<baseline.p.fireT);});
test("pierce", g=>{g.fire();assert.equal(g.shots[0].pierce,1);});
test("crit", g=>{g.buildRandom=()=>0;g.fire();assert.equal(g.shots[0].damage,20.8);});
test("shell", g=>{g.p.weapon="cannon";g.fire();assert.equal(g.shots[0].radius,2.35*1.25);});
test("armor", g=>{g.damagePlayer(g.enemies[0],20);assert.equal(g.p.hp,102);});
test("life", g=>{assert.equal(g.p.hp,140);assert.equal(g.p.maxHp,140);});
test("repair", g=>{g.p.hp=50;g.gainXp(12);assert.equal(g.p.hp,66);});
test("shield", g=>{g.p.hp=30;g.damagePlayer(g.enemies[0],30);assert.equal(g.p.hp,20);assert.equal(g.shieldCd,12);});
test("recycle", g=>{g.p.hp=45;g.buildRandom=()=>0;const e=g.enemies[0];g.damageEnemy(e,100,"mini",0,0);assert.equal(g.p.hp,53);});
test("step", g=>{g.updatePlayer(1/60,{dx:1});assert(g.p.x>baseline.p.x);});
test("dash", g=>{g.updatePlayer(0,{dash:true});assert.equal(g.p.dashCd,1.8*.85);});
test("chain", g=>{const e=g.spawn("hound",0,3.5);g.explode({x:0,z:0,damage:48,radius:2.35});assert.equal(e.hp,28);});
test("volt", g=>{for(let k=0;k<6;k++)g.fire();assert.equal(g.shots[4].damage,13);assert.equal(g.shots[5].damage,23);});
test("cool", g=>{g.updatePlayer(0,{skill:true});assert.equal(g.skillCd,7.2);});
assert.equal(effects.size,growth.length);

const verdicts=[];
for(const [name, ids] of Object.entries({
  미니건:["spin","pierce","crit","bullet","volt"],
  대포:["shell","chain","bullet","crit","cool"],
  생존:["armor","life","repair","shield","dash","step","recycle"]
})){
  const run=new ForgeGame(42).start();
  for(let i=0;i<18000 && ["playing","upgrade"].includes(run.state);i++){
    if(run.state==="upgrade"){
      const pick=run.choices.findIndex(card=>ids.includes(card.id));
      run.choose(Math.max(0,pick));
      continue;
    }
    if(run.portal){run.step(1/60,approachPortal(run));continue;}
    const target=run.enemies.filter(e=>e.hp>0).sort((a,b)=>Math.hypot(a.x-run.p.x,a.z-run.p.z)-Math.hypot(b.x-run.p.x,b.z-run.p.z))[0];
    if(!target){run.step(1/60);continue;}
    const a=Math.atan2(target.x-run.p.x,target.z-run.p.z);
    const d=Math.hypot(target.x-run.p.x,target.z-run.p.z);
    const visible = !firstArenaExit(run.layout,run.p,target);
    const drive = d < 4.5 ? -.9 : d > 7 ? .6 : 0;
    const sidesteps = [1,-1,0].map(side => ({
      dx:Math.cos(a)*side*.8 + Math.sin(a)*drive,
      dz:-Math.sin(a)*side*.8 + Math.cos(a)*drive,
    }));
    let movement = visible && sidesteps.find(({dx,dz}) =>
      !firstArenaExit(run.layout,run.p,{x:run.p.x+2*dx,z:run.p.z+2*dz},.43));
    if (!movement) {
      const next = waypointInArena(run.layout,run.p,target,.43);
      movement = {dx:next.x-run.p.x, dz:next.z-run.p.z};
    }
    run.step(1/60,{...movement,aimX:target.x,aimZ:target.z,fire:visible,skill:d<3.1,
      dash:target.phase==="windup" && target.t<.25 && d<5,swap:name==="대포" && run.p.weapon!=="cannon"});
  }
  verdicts.push({build:name,result:run.state,level:run.p.level,seconds:+run.elapsed.toFixed(2),choices:run.upgrades});
  assert(["victory","defeat"].includes(run.state));
  assert(run.upgrades.length>=3);
}
console.log(JSON.stringify({checks:"uninterrupted XP, wave reward and pause, one free reroll, rank-capped pools, shop and tutorial, portal, reset, penetration, radius, defense, skill",effects:Object.fromEntries(effects),builds:verdicts},null,2));

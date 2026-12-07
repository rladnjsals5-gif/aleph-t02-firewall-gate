import assert from "node:assert/strict";
import {ForgeGame, HELL_BOSS_RULES} from "../sim.js";
import {isInArena} from "../arena-layout.js";

const dt=1/60;
function room(wave,difficulty="hell"){
  const game=new ForgeGame(164,{difficulty}).start();
  game.enterWave(wave);
  game.p.invulnerable=1000;
  return game;
}
function flank(boss){
  // Open the real sweep vulnerability on the king. A living claw must not seal it.
  if(boss.throne){boss.plan={type:"sweep"};boss.angle=0;}
}
function open(game,boss){
  if(boss.throne){flank(boss);game.recover(boss);assert.equal(boss.exposure,"flank");}
}
function shot(game,boss,base=5000,weapon="mini"){
  return game.damageEnemy(boss,base,weapon,boss.x-2,boss.z-2,false,weapon==="cannon");
}
function advance(game,frames){
  const events=[];
  for(let i=0;i<frames;i++)events.push(...game.step(dt,{}));
  return events;
}
for(const wave of [3,5]){
  const g=room(wave),boss=g.enemies[0],imp=g.enemies[1];
  assert.equal(imp.kind,"imp");assert.equal(imp.summoned,false);
  assert(isInArena(g.layout,imp,imp.radius));
  for(const stage of [1,2]){
    open(g,boss);
    assert(shot(g,boss)>0);assert.equal(boss.rage,stage);
    assert.equal(boss.hp,Math.floor(boss.maxHp*(3-stage)/3));
    assert.equal(boss.phase,"awaken");assert.equal(boss.plan,null);
    assert.equal(shot(g,boss),0);assert.equal(shot(g,boss,999,"cannon"),0);
    const pauseAt=g.elapsed;g.pause();advance(g,90);assert.equal(g.elapsed,pauseAt);g.resume();
    const pending=advance(g,59);
    assert.equal(boss.phase,"awaken");assert.equal(shot(g,boss),0);
    assert(!pending.some(e=>e.id===boss.id && e.type==="attack"));
    advance(g,1);assert.notEqual(boss.phase,"awaken");
    open(g,boss);assert(shot(g,boss,4)>0);
  }
  shot(g,boss);assert.equal(boss.hp,0);
  for(const rage of [0,1,2]){
    const n=wave===3?3:4;
    for(let index=0;index<n;index++){
      const fight=room(wave),b=fight.enemies[0];b.rage=rage;b.attackCount=index;
      fight.beginAttack(b);const tell=b.plan;
      assert.equal(b.phase,"windup");
      assert(tell.windup>=.65);
      const announced=fight.events.findLast(e=>e.type==="telegraph");
      assert.equal(announced.plan,tell);
      const pos={x:b.x,z:b.z};fight.p.x+=2;
      const events=advance(fight,Math.ceil(tell.windup/dt)-1);
      assert(!events.some(e=>e.type==="attack"&&e.id===b.id));
      assert.deepEqual({x:b.x,z:b.z},pos);
      const release=advance(fight,2);
      const fired=release.find(e=>e.type==="attack"&&e.id===b.id);
      assert.equal(fired.plan,tell);
      if(tell.type==="summon")for(const site of tell.summons){
        assert(release.some(e=>e.type==="spawn"&&e.kind===site.kind&&Math.hypot(e.x-site.x,e.z-site.z)<1e-7));
      }
    }
  }
  const timer=room(wave),target=timer.enemies[0];
  target.hp=300;target.rage=2;
  const before=advance(timer,90*60-1);assert(!before.some(e=>e.type==="bossHeal"));
  timer.pause();advance(timer,150);timer.resume();
  const heal=advance(timer,1).find(e=>e.type==="bossHeal");
  const expected=Math.round(target.maxHp*.30);
  assert.equal(heal.amount,expected);assert.equal(target.hp,300+expected);
  assert.equal(target.rage,2);
  assert(!advance(timer,90*60).some(e=>e.type==="bossHeal"));
  timer.enterWave(wave===3?5:3);const other=timer.enemies[0];
  assert.equal(other.healAt,timer.elapsed+HELL_BOSS_RULES.healAt);
  other.hp-=7;timer.elapsed=other.healAt-dt;
  assert.equal(advance(timer,1).find(e=>e.type==="bossHeal").amount,7);
  assert.equal(other.hp,other.maxHp);
  timer.enterWave(wave);const dead=timer.enemies[0];dead.rage=2;dead.hp=0;dead.phase="dead";
  timer.elapsed=dead.healAt-dt;assert(!advance(timer,1).some(e=>e.type==="bossHeal"));
  assert.equal(dead.hp,0);
}
for(const difficulty of ["normal","hard","hell"]){
  const g=room(1,difficulty);
  for(const wave of [1,2,3,4,5]){
    g.enterWave(wave);
    const bossRoom=wave===3||wave===5;
    assert.equal(g.enemies.filter(e=>e.kind==="imp").length,Number(difficulty==="hell"&&bossRoom));
    if(bossRoom&&difficulty!=="hell"){
      const b=g.enemies[0];b.hp-=9;g.elapsed=g.waveStartedAt+90;
      assert(!advance(g,1).some(e=>e.type==="bossHeal"));
      b.hp=Math.floor(b.maxHp*2/3);advance(g,1);assert.notEqual(b.phase,"awaken");
    }
  }
  g.startTraining();assert(!g.enemies.some(e=>e.kind==="imp"));
}
const clawGame=room(3),claw=clawGame.enemies.find(e=>e.kind==="imp");
clawGame.enemies=[claw];Object.assign(claw,{x:0,z:-2});Object.assign(clawGame.p,{x:0,z:0,invulnerable:0});
clawGame.beginAttack(claw);assert.equal(claw.plan.windup,.70);
assert(advance(clawGame,62).some(e=>e.type==="snare"));
const until=clawGame.p.snaredUntil;assert(until>clawGame.elapsed);
clawGame.updatePlayer(dt,{dx:1});assert(Math.abs(clawGame.p.vx-4.7*.65)<1e-7);
clawGame.updatePlayer(dt,{dx:1,dash:true});assert(Math.abs(clawGame.p.vx-13)<1e-7);
clawGame.damagePlayer(claw,10);assert.equal(clawGame.p.snaredUntil,until);
clawGame.elapsed=until+.01;clawGame.p.dashT=0;clawGame.updatePlayer(dt,{dx:1});
assert(Math.abs(clawGame.p.vx-4.7)<1e-7);
console.log("PASS · both thresholds on both bosses, 21 warnings, 90/180 seconds, pause, caps, dead boss, tiers, claw lunge/slow/dash");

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
  if(boss.throne){boss.plan={type:"sweep",followup:Boolean(boss.lastStand)};boss.angle=0;}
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
      const suite=wave===3?["slam","charge","summon"]:["summon","sweep","charge","slam"];
      fight.beginAttack(b,suite[index]);const tell=b.plan;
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

// Let the real clock run through the whole finisher. Each new tell locks its
// own direction, permits repositioning, and lasts until its own impact.
const finale=room(5),king=finale.enemies[0];
finale.enemies=[king];
Object.assign(king,{x:0,z:0,rage:2,enraged:true,hp:Math.floor(king.maxHp*.10)+1});
open(finale,king);shot(finale,king,4);
assert.equal(king.lastStand,true);
assert.equal(king.exposure,null);
function release(game,boss,type) {
  const plan=boss.plan;
  assert.equal(boss.phase,"windup");assert.equal(plan.type,type);
  const frames=Math.ceil(plan.windup/dt-1e-8);
  if(game.hell)assert(plan.windup>=HELL_BOSS_RULES.warning);
  assert(!advance(game,frames-1).some(e=>e.type==="attack" && e.id===boss.id));
  const event=advance(game,2).find(e=>e.type==="attack" && e.id===boss.id);
  assert.equal(event.plan,plan);
  assert.equal(boss.phase,"attack");
  while(boss.phase==="attack")advance(game,1);
}
for(const type of ["ring","slam","sweep"]){
  assert.equal(king.exposure,null);assert.equal(shot(finale,king,10),0);
  Object.assign(finale.p,{x:2,z:-1});
  release(finale,king,type);
}
assert.equal(king.exposure,"flank");assert.equal(king.t,.90);
assert(shot(finale,king,3)>0);assert.equal(king.phase,"recover");
finale.beginAttack(king,"sweep");release(finale,king,"sweep");
assert(king.plan.followup);release(finale,king,"sweep");
assert.equal(king.exposure,"flank");
for(const wave of [3,5]){
  const trial=room(wave),boss=trial.enemies[0];
  Object.assign(boss,{x:0,z:0,rage:2,enraged:true});trial.enemies=[boss];
  if(wave===3){
    trial.beginAttack(boss,"slam");release(trial,boss,"slam");
    assert.equal(boss.exposure,null);release(trial,boss,"ring");assert.equal(boss.exposure,"core");
  }
  for(const zone of ["center","band","outside"]){
    trial.beginAttack(boss,"ring",true);
    const {innerRadius,radius}=boss.plan;
    const r={center:innerRadius-.10,band:innerRadius+.10,outside:radius+.10}[zone];
    Object.assign(trial.p,{x:r,z:0,invulnerable:0});const hp=trial.p.hp;
    trial.executeAttack(boss);assert.equal(trial.p.hp<hp,zone==="band");
  }
}
const adaptive=room(5),ruler=adaptive.enemies[0];ruler.rage=1;
assert.equal(adaptive.nextAttack(ruler,3),"sweep");assert.equal(adaptive.nextAttack(ruler,7),"charge");
ruler.oweFlank=true;
for(let i=0;i<2;i++)adaptive.beginAttack(ruler,adaptive.nextAttack(ruler,7));
assert.equal(adaptive.nextAttack(ruler,7),"sweep");
for(const difficulty of ["normal","hard"]){
  const ordinary=room(5,difficulty),warden=ordinary.enemies[0];
  warden.rage=2;warden.enraged=true;warden.hp=50;
  assert.equal(ordinary.nextAttack(warden,7),"summon");
  ordinary.beginAttack(warden,"sweep");release(ordinary,warden,"sweep");
  assert.equal(warden.exposure,"flank");shot(ordinary,warden,5);
  assert.equal(warden.lastStand,undefined);
}
console.log("PASS · awakenings, 21 warnings, 90s heal, claw, rings, last-stand combo, flank, ordinary difficulties");

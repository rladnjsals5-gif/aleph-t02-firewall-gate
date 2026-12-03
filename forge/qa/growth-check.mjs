import assert from "node:assert/strict";
import {ForgeGame} from "../sim.js";
import {growth, MAX_LEVEL} from "../growth.js";
const game = new ForgeGame(11).start();
const originalEnemy = game.enemies[0];
game.gainXp(31);
game.step(1/60);
assert.equal(game.state,"upgrade");
assert.equal(game.pendingLevels,2);
assert.equal(game.choices.length,3);
assert.equal(new Set(game.choices.map(card=>card.id)).size,3);
const time = game.elapsed;
game.step(.2,{fire:true,dx:1});
assert.equal(game.elapsed,time);
assert.equal(game.shotsFired,0);
assert.equal(game.choose(-1),false);
game.choose(0);
assert.equal(game.state,"upgrade");
game.choose(1);
assert.equal(game.state,"playing");
assert.equal(game.enemies[0],originalEnemy);
assert.equal(game.wave,1);
game.gainXp(5000);
game.step(1/60);
while(game.state==="upgrade") game.choose(0);
assert.equal(game.p.level,MAX_LEVEL);
assert.equal(game.upgrades.length,MAX_LEVEL-1);
assert(growth.every(card=>game.rank(card.id)<=card.cap));
assert.equal(game.p.maxXp,0);
assert.equal(game.p.xp,0);
game.start();
assert.equal(game.p.level,1);
assert.equal(game.upgrades.length,0);

const build = new ForgeGame(2).start();
build.ranks = {bullet:1,pierce:1,armor:1,cool:1,shell:1,step:1,spin:1,volt:1,dash:1};
build.p.angle=Math.PI;
build.fire();
assert(build.shots[0].damage>13);
assert.equal(build.shots[0].pierce,1);
build.p.weapon="cannon";
build.fire();
assert.equal(build.shots[1].radius,2.9375);
build.damagePlayer(originalEnemy,20);
assert.equal(build.p.hp,102);
build.updatePlayer(0,{skill:true});
assert.equal(build.skillCd,7.2);
const check = new ForgeGame(5).start();
check.ranks = {pierce:1};
check.enemies = [check.spawn("hound",0,2),check.spawn("hound",0,1)];
check.p.angle=Math.PI;
check.fire();
for(let i=0;i<9;i++) check.updateShots(1/60);
assert.deepEqual(check.enemies.map(enemy=>enemy.hp),[29,29]);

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
    const target=run.enemies.filter(e=>e.hp>0).sort((a,b)=>Math.hypot(a.x-run.p.x,a.z-run.p.z)-Math.hypot(b.x-run.p.x,b.z-run.p.z))[0];
    if(!target){run.step(1/60);continue;}
    const a=Math.atan2(target.x-run.p.x,target.z-run.p.z);
    const d=Math.hypot(target.x-run.p.x,target.z-run.p.z);
    run.step(1/60,{aimX:target.x,aimZ:target.z,fire:true,dx:Math.cos(a)*.6-Math.sin(a)*(d<3.5),dz:-Math.sin(a)*.6-Math.cos(a)*(d<3.5),
      skill:d<3,dash:d<2 && i%9===0,swap: name==="대포" && run.p.weapon!=="cannon"});
  }
  verdicts.push({build:name,result:run.state,level:run.p.level,seconds:+run.elapsed.toFixed(2),choices:run.upgrades});
  assert(["victory","defeat"].includes(run.state));
  assert(run.upgrades.length>=3);
}
console.log(JSON.stringify({checks:"level queue, pause and resume, cap, reset, penetration, radius, defense, skill",builds:verdicts},null,2));

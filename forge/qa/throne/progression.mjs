import assert from "node:assert/strict";
import {ForgeGame} from "../../sim.js";
import {firstArenaExit, isInArena, waypointInArena} from "../../arena-layout.js";
const game=new ForgeGame(13).start();
const tick=(n=1)=>{for(let i=0;i<n;i++)game.step(1/60,{});};
const clear=()=>{
  for(const e of game.enemies)game.damageEnemy(e,10000,"cannon",0,4);
  tick(60);
};

function walkThroughPortal(){
  const wave=game.wave;
  assert(game.portal);
  assert.deepEqual({x:game.portal.x,z:game.portal.z},game.layout.exit);
  tick(180);
  assert.equal(game.wave,wave);
  assert.equal(game.enemies.length,0);
  for(let i=0;i<600 && game.portal;i++){
    const goal = game.portal.armed ? game.portal : game.layout.entry;
    const next = waypointInArena(game.layout,game.p,goal,.43);
    game.step(1/60,{dx:next.x-game.p.x,dz:next.z-game.p.z});
    assert(isInArena(game.layout,game.p,.43));
  }
  assert.equal(game.wave,wave+1);
  assert.equal(game.portal,null);
  assert.deepEqual({x:game.p.x,z:game.p.z},game.layout.entry);
}

game.gainXp(80);
const elapsed=game.elapsed;
tick();
assert(game.elapsed>elapsed);
assert.equal(game.state,"playing");
assert.equal(game.choices.length,0);
clear();
assert.equal(game.group,1);
clear();
assert.equal(game.state,"playing");
assert.equal(game.choices.length,0);
assert.equal(game.wave,1);
assert.equal(game.group,2);
for(let i=0;i<3;i++)clear();
assert.equal(game.state,"upgrade");
assert.equal(game.choices.length,3);
assert.equal(game.leaveShop(),false);
game.gold=60;
game.p.hp=50;
assert(game.buy("repair"));
assert.equal(game.gold,36);
assert.equal(game.buy("tune"),false);
assert(game.choose(0));
assert.equal(game.state,"playing");
walkThroughPortal();
assert.equal(game.wave,2);
assert.equal(game.upgrades.length,1);
assert.equal(game.choose(0),false);

game.enterWave(3);
const gold=game.gold;
clear();
assert.equal(game.state,"upgrade");
assert(game.gold>gold);
const hp=game.p.hp;
const balance=game.gold;
Object.assign(game.p,game.layout.exit);
assert(game.choose(0));
assert.equal(game.portal.armed,false);
walkThroughPortal();
assert.equal(game.wave,4);
assert.equal(game.upgrades.length,2);
assert.equal(game.gold,balance);
assert(game.p.hp>=hp);
for(let i=0;i<4;i++)clear();
assert.equal(game.state,"upgrade");
assert(game.choose(0));
walkThroughPortal();
assert.equal(game.wave,5);
const king=game.enemies[0];
assert(king.throne);
game.beginAttack(king);
assert.equal(king.plan.type,"summon");
game.executeAttack(king);
assert(game.enemies.some(e=>e.kind==="guard"&&e.summoned));
game.beginAttack(king);
assert.equal(king.plan.type,"sweep");
game.recover(king);
assert.equal(king.exposure,"flank");
const frontal=game.damageEnemy(king,100,"mini",king.x,king.z+10);
const rear=game.damageEnemy(king,100,"mini",king.x-10,king.z-10);
assert(rear>frontal);
clear();
assert.equal(game.state,"victory");

// Both projectile types hit the inner machinery before a target on its far side.
game.start();
game.enterWave(4);
game.enemies=[];
const target = game.spawn("hound",0,-4.7);
for (const weapon of ["mini","cannon"]) {
  Object.assign(game.p,{x:0,z:4,angle:Math.PI,weapon});
  game.events=[];
  game.fire();
  for(let i=0;i<60;i++) game.updateShots(1/60);
  assert.equal(game.shots.length,0);
  assert.equal(target.hp,target.maxHp);
  if (weapon === "cannon") {
    const hit = firstArenaExit(game.layout,game.p,target,.16);
    const blast = game.events.find(event => event.type === "explode");
    assert(hit && blast && Math.hypot(hit.x-blast.x,hit.z-blast.z)<.0001);
  }
}

// A committed charge must stop where its warning ends, even on a rounded edge.
for (const [wave,attackCount] of [[3,1],[5,2]]) {
  game.enterWave(wave);
  Object.assign(game.p,{x:0,z:-7.25});
  const boss=game.enemies[0];
  boss.attackCount=attackCount;
  game.beginAttack(boss);
  const plan=boss.plan;
  assert.equal(plan.type,"charge");
  assert(plan.length>0 && plan.length<5.85);
  game.executeAttack(boss);
  for(let i=0;i<60 && boss.phase==="attack";i++) {
    game.updateEnemy(boss,1/60);
    assert(isInArena(game.layout,boss,boss.radius));
  }
  assert.equal(boss.phase,"recover");
  assert(Math.hypot(boss.x-plan.endX,boss.z-plan.endZ)<.0001);
}
console.log("PASS: XP, wave rewards, armed lifts, both bosses, guards, projectile occlusion, telegraphed charge endpoints and final victory");

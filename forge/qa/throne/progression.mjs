import assert from "node:assert/strict";
import {ForgeGame} from "../../sim.js";
const game=new ForgeGame(13).start();
const tick=(n=1)=>{for(let i=0;i<n;i++)game.step(1/60,{});};
const clear=()=>{
  for(const e of game.enemies)game.damageEnemy(e,10000,"cannon",0,4);
  tick(60);
};

function walkThroughPortal(){
  const wave=game.wave;
  assert(game.portal);
  tick(180);
  assert.equal(game.wave,wave);
  assert.equal(game.enemies.length,0);
  for(let i=0;i<600 && game.portal;i++){
    game.step(1/60,{dx:game.portal.x-game.p.x,dz:game.portal.z-game.p.z});
  }
  assert.equal(game.wave,wave+1);
  assert.equal(game.portal,null);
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
assert(game.choose(0));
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
console.log("PASS: uninterrupted XP, one upgrade per wave, midboss→upgrade→area 2 with carryover, guard summon, sweep exposure, final victory");

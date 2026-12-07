import assert from "node:assert/strict";
import {ForgeGame, PLAYER_RADIUS} from "../sim.js";
import {isInArena} from "../arena-layout.js";
import {beginRescue, advanceRescue, reunion, RESCUE_SECONDS, sceneCaption} from "../rescue-story.js";

const game = new ForgeGame(15).start();
game.enterWave(2);
game.elapsed = game.waveStartedAt + 1;
assert.match(sceneCaption(game)[1], /문 좀 열어/);
game.elapsed += 8;
assert.equal(sceneCaption(game), null);
game.offerGrowth();
assert(game.choose(0));
assert.match(sceneCaption(game)[1], /열렸어/);
game.elapsed += 6;
assert.equal(sceneCaption(game), null);
game.enterWave(5);

let starts = 0;
for (let x=-11; x<=11; x+=2) for (let z=-7; z<=7; z+=2) {
  if (!isInArena(game.layout,{x,z},PLAYER_RADIUS)) continue;
  const player = {...game.p,x,z,weapon:"cannon",moving:true,recoil:1};
  const rescue = beginRescue(player);
  game.rescue=rescue;game.state="victory";
  assert.equal(sceneCaption(game)[0],"아버지");
  for (let frame=0; frame<150; frame++) {
    advanceRescue(rescue,game.layout,1/30);
    assert(isInArena(game.layout,rescue.actor,PLAYER_RADIUS));
  }
  assert.equal(rescue.elapsed,RESCUE_SECONDS);
  assert.equal(sceneCaption(game),null);
  assert.equal(rescue.actor.weapon,"mini");
  assert.equal(rescue.actor.reunionReach,1);
  assert(Math.hypot(rescue.actor.x-reunion.rivet.x,rescue.actor.z-reunion.rivet.z)<.03);
  assert.deepEqual([player.x,player.z,player.weapon],[x,z,"cannon"]);
  starts++;
}
game.startTraining();
assert.equal(game.rescue,null);
assert.equal(sceneCaption(game),null);
console.log(`PASS: cell calls, portal release, tutorial isolation and reunion from ${starts} positions`);

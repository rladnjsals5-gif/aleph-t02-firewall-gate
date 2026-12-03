import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {ForgeGame} from "../sim.js";

// A fixed firing range isolates the two weapons. These are simulation seconds.
const layouts = {
  coolingBoss: [{kind:"boss", x:0, z:-2}],
  clusteredHounds: [{kind:"hound", x:0, z:-2},{kind:"hound", x:1, z:-2},{kind:"hound", x:-1,z:-2},{kind:"hound", x:0,z:-3}]
};
function trial(layout,weapon) {
  const g=new ForgeGame(47);g.start();g.enemies=[];
  g.p.weapon=weapon;g.p.nextWeapon=weapon;
  for(const slot of layouts[layout]){
    const enemy=g.spawn(slot.kind,slot.x,slot.z,{delay:999});
    if(slot.kind==="boss"){
      enemy.phase="recover";enemy.t=999;enemy.plan={type:"slam"};
    }
  }
  for(let tick=0;tick<1800;tick++){
    const target=g.enemies.find(e=>e.hp>0);
    if(!target) return {target:layout,weapon,seconds:Number(g.elapsed.toFixed(3)),shots:g.shotsFired,kills:g.kills};
    g.step(1/60,{fire:true,aimX:target.x,aimZ:target.z});
  }
  throw new Error("target timed out");
}
const rows=Object.keys(layouts).flatMap(layout=>["mini","cannon"].map(weapon=>trial(layout,weapon)));
assert(rows[0].seconds<rows[1].seconds,"the minigun should lead on the exposed core");
assert(rows[2].seconds>rows[3].seconds,"the cannon should lead against the pack");
const report={method:"고정 사격장 자동 비교. 보스 냉각 자세·사냥개 네 마리 밀집을 준비한 뒤 동일 시드, 실제 발사체와 피해 판정으로 대상 전체를 처치. 시간은 시뮬레이션 초.",rows};
console.log(JSON.stringify(rows));await writeFile(new URL("./results/weapon-checks.json",import.meta.url),JSON.stringify(report,null,2)+"\n");

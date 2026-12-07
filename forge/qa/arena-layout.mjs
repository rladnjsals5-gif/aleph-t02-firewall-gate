import assert from "node:assert/strict";
import {arenaLayout,constrainToArena,firstArenaExit,isInArena,moveInArena,waypointInArena} from "../arena-layout.js";

const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
function walk(layout,start,end,radius) {
  let at = start, travelled = 0;
  for(let i=0;i<700 && distance(at,end)>.08;i++) {
    const next = waypointInArena(layout,at,end,radius);
    const d = distance(at,next);
    assert(d>0,"No way forward");
    const t = Math.min(1,.125/d);
    const step = moveInArena(layout,at,{x:at.x+(next.x-at.x)*t,z:at.z+(next.z-at.z)*t},radius);
    assert(isInArena(layout,step,radius),"A waypoint crossed a cut edge");
    travelled += distance(at,step);
    at = step;
  }
  assert(distance(at,end)<=.08,"The walk did not reach its destination");
  return travelled;
}

let seed=1207, sweeps=0;
const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
for(let wave=1;wave<=5;wave++) {
  const layout=arenaLayout(wave);
  // Player, warden and both bosses fit the lift approaches. Clicks and forced
  // movement (including long steps) may never place them over the drop.
  for(const r of [.43,.68,1.17]) {
    assert(isInArena(layout,layout.entry,r) && isInArena(layout,layout.exit,r));
    walk(layout,layout.entry,layout.exit,r);
    walk(layout,layout.exit,layout.entry,r);
    for(let i=0;i<180;i++) {
      const pick=()=>({x:random()*30-15,z:random()*22-11});
      const from=constrainToArena(layout,pick(),r), to=pick();
      assert(isInArena(layout,from,r));
      const stop=moveInArena(layout,from,to,r);
      assert(isInArena(layout,stop,r),`Foot crossed floor on wave ${wave}, radius ${r}`);
      sweeps++;
    }
  }
  assert(!isInArena(layout,{x:11.75,z:7.75}),"A corner of the old arena is still walkable");
}

const bends=[
  [2,{x:8.6,z:3.25},{x:4.15,z:-5.1}],
  [4,{x:-6.3,z:-.45},{x:6.3,z:-.45}],
];
for(const [wave,a,b] of bends) {
  const layout=arenaLayout(wave);
  for(const [from,to] of [[a,b],[b,a]]) {
    const hit=firstArenaExit(layout,from,to,.10);
    assert(hit && hit.t>0 && hit.t<1,"A projectile passed through the channel or machinery");
    assert(walk(layout,from,to,.43)>distance(from,to)+.5,"Expected a real detour");
  }
}
assert(!isInArena(arenaLayout(4),{x:0,z:0}),"The centre of the locking machine is solid");
// Slow separation impulses must not tunnel through a contact rounded by the preceding frame.
const rim={x:0,z:2.05+.43-3e-9}, towardShaft={x:0,z:rim.z-.0209};
assert.equal(firstArenaExit(arenaLayout(4),rim,towardShaft,.43)?.t,0);
assert(isInArena(arenaLayout(4),moveInArena(arenaLayout(4),rim,towardShaft,.43),.43));
console.log(`PASS: five floor outlines; two-way lift and obstruction routes; ${sweeps} swept-body checks`);

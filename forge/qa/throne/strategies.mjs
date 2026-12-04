import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { ForgeGame } from "../../sim.js";

const seeds=Array.from({length:10},(_,i)=>i+1);
const step=1/60;
const ticks=60*300;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const builds={
  mini:["spin","pierce","crit","bullet","volt"],
  cannon:["shell","chain","bullet","crit","cool"],
  survival:["shield","repair","dash","recycle","armor","life","step"]
};

function policy(game,tick,build) {
  const p=game.p;
  const living=game.enemies.filter(e=>e.hp>0);
  const boss=living.find(e=>e.kind==="boss");
  const others=living.filter(e=>e.kind!=="boss").sort((a,b)=>dist(p,a)-dist(p,b));
  const target=build==="mini"&&boss?.exposure==="core"?boss:others[0]??boss;
  if(!target) return {};
  const aim=Math.atan2(target.x-p.x,target.z-p.z);
  const range=dist(p,target);
  const danger=boss?.phase==="windup"?boss:target;
  const charge=danger.plan?.type==="charge";
  const dodgeWindow=danger.phase==="windup" && danger.t<.22;
  const close=build==="survival";
  const desired=build==="cannon"?"cannon":build==="mini"?"mini":others.length>2?"cannon":"mini";
  let tangent=(Math.abs(p.x)>.8&&p.x>0?-1:1);
  if(Math.abs(p.z)>6.5) tangent=p.z>0?1:-1;
  let advance=range>(close?4.2:8)? .65:range < (close?2.0:3.5)? -.85:0;
  if(dodgeWindow&&!charge) advance=-1;
  if(close&&boss?.exposure==="flank") advance=range<3?0:.8;
  const dash=dodgeWindow&&range<7&&p.dashCd===0;
  return {
    dx: Math.cos(aim)*tangent*(charge&&dodgeWindow?1:close?.75:.55)+Math.sin(aim)*advance,
    dz: -Math.sin(aim)*tangent*(charge&&dodgeWindow?1:close?.75:.55)+Math.cos(aim)*advance,
    aimX:target.x+Math.sin(tick/15)*.09,aimZ:target.z,
    fire:tick%60<53&&range<11.5,
    swap:p.weapon!==desired&&p.swapT===0&&tick%14===0,
    dash,skill:range<3.1&&tick%15===0
  };
}
function run(seed,build,houndDamage) {
  const game=new ForgeGame(seed,{houndDamage}).start();
  const tally={damageReceived:0,houndHits:0,dashRequests:0,skillRequests:0};
  const procs={pierce:0,chain:0,shield:0,recovery:0};
  const buys={repair:0,tune:0};
  let bossEntered=null;
  let lastHit="";
  for(let i=0;i<ticks;i++){
    if(game.state==="upgrade") {
      const prefs=builds[build]??builds.mini;
      const weight=card=>prefs.includes(card.id)?prefs.length-prefs.indexOf(card.id):0;
      const chosen=game.choices.reduce((best,card,index)=>weight(card)>weight(game.choices[best])?index:best,0);
      game.choose(chosen);
    }
    if(game.state==="shop" && game.pendingLevels) game.openGrowth();
    if(game.state==="upgrade") continue;
    if(game.state==="shop"){
      const first=build==="survival"||game.p.hp<game.p.maxHp*.4?"repair":"tune";
      const second=first==="repair"?"tune":"repair";
      for(const item of [first,second]) if(game.buy(item)) buys[item]++;
      assert(game.leaveShop(),"shop exit should be possible");
    }
    if(game.state!=="playing"){
      if(game.state==="upgrade") continue;
      break;
    }
    if(game.wave===5&&bossEntered===null) bossEntered=game.elapsed;
    const nearest=build==="stationary" && game.enemies.filter(e=>e.hp>0).sort((a,b)=>dist(game.p,a)-dist(game.p,b))[0];
    const input=build==="stationary" ? {fire:true,aimX:nearest?.x,aimZ:nearest?.z}:policy(game,i,build);
    tally.dashRequests+=Number(Boolean(input.dash));
    tally.skillRequests+=Number(Boolean(input.skill));
    for(const event of game.step(step,input)){
      if(event.type==="proc") procs[event.kind]++;
      if(event.type==="playerHit"){
        tally.damageReceived+=event.damage;
        tally.houndHits+=Number(event.kind==="hound"&&event.damage>0);
        lastHit=event.kind;
      }
    }
  }
  const result=["victory","defeat"].includes(game.state)?game.state:"limit";
  const score=game.kills*80+(game.gold+game.goldSpent)*2+game.upgrades.length*150+(result==="victory"?1500+Math.max(0,Math.round(900-game.elapsed*3)):0);
  return {seed,build,houndDamage,lastWave:game.wave,formation:game.formation,result,endingCause:result==="defeat"?lastHit:result==="victory"?"boss":"limit",elapsed:+game.elapsed.toFixed(3),bossSeconds:bossEntered===null?null:+(game.elapsed-bossEntered).toFixed(3),hp:game.p.hp,score,goldSpent:game.goldSpent,kills:game.kills,swaps:game.swaps,upgrades:game.upgrades,buys,procs,...tally,...game.combatStats};
}
function summarize(rows) {
  const mean=f=>+(rows.reduce((total,row)=>total+f(row),0)/rows.length).toFixed(2);
  const clearTimes=rows.flatMap(row=>row.summonClearSeconds);
  return {runs:rows.length,win:rows.filter(r=>r.result==="victory").length,defeat:rows.filter(r=>r.result==="defeat").length,limit:rows.filter(r=>r.result==="limit").length,
    activeSeconds:mean(r=>r.elapsed),endingHp:mean(r=>r.hp),score:mean(r=>r.score),damageReceived:mean(r=>r.damageReceived),houndHits:mean(r=>r.houndHits),
    coreMiniDamage:mean(r=>r.coreDamage.mini),coreCannonDamage:mean(r=>r.coreDamage.cannon),flankDamage:mean(r=>r.flankDamage.mini+r.flankDamage.cannon),
    summonedKills:mean(r=>r.summonedKills.mini+r.summonedKills.cannon),summonBatchesCleared:clearTimes.length,meanSummonClearSeconds:clearTimes.length?+(clearTimes.reduce((sum,time)=>sum+time,0)/clearTimes.length).toFixed(2):null,flankOpportunities:mean(r=>r.flankOpenings),
    absorbed:mean(r=>r.absorbed),recovered:mean(r=>r.recovered)};
}

const sha256=createHash("sha256").update(await readFile(new URL("../../sim.js",import.meta.url))).digest("hex");
const strategyRows=Object.keys(builds).flatMap(build=>seeds.map(seed=>run(seed,build,10)));
const stationary=seeds.map(seed=>run(seed,"stationary",10));
const difficultyRows=[10,12].flatMap(value=>seeds.map(seed=>run(seed,"survival",value)));
for(const rows of [strategyRows,difficultyRows]){
  assert(rows.every(row=>row.result!=="limit"),"unexpected run timeout");
  assert(rows.every(row=>row.kills>0&&row.upgrades.length>0));
}
const strategy={
  method:"60 Hz deterministic auto-play using distinct steering, targeting, weapon and upgrade rules. Ten shared seeds, fixed base hound damage 10. This is not a human playtest.",
  sha256,seeds,stationaryMethod:"Nearest-enemy auto-aim without movement, dash, skill or weapon swap; upgrades and shop decisions remain enabled.",stationary:{summary:summarize(stationary),furthestWave:Math.max(...stationary.map(r=>r.lastWave)),rows:stationary},totals:Object.fromEntries(Object.keys(builds).map(build=>[build,summarize(strategyRows.filter(r=>r.build===build))])),rows:strategyRows
};
const difficulty={
  method:"Balanced controls: same survival automation including all purchases/upgrade decisions. Only configured houndDamage changes. Downstream play and health can differ. Ten identical seeds per candidate at 60 Hz.",
  sha256,seeds,soleChangedVariable:"houndDamage",totals:Object.fromEntries([10,12].map(value=>[value,summarize(difficultyRows.filter(r=>r.houndDamage===value))])),rows:difficultyRows
};
await writeFile(new URL("./strategies.json",import.meta.url),JSON.stringify(strategy,null,2)+"\n");
await writeFile(new URL("./difficulty.json",import.meta.url),JSON.stringify(difficulty,null,2)+"\n");
const fields=["houndDamage","seed","formation","result","elapsed","bossSeconds","hp","score","kills","damageReceived","houndHits","endingCause"];
await writeFile(new URL("./difficulty.csv",import.meta.url),[fields.join(","),...difficultyRows.map(row=>fields.map(k=>row[k]??"").join(","))].join("\n")+"\n");
console.log(JSON.stringify({strategies:strategy.totals,difficulty:difficulty.totals},null,2));

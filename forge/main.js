import {growthName} from "./growth.js";
import {aimAt, makeReticle} from "./aim.js";
import {ForgeGame} from "./sim.js";
import {createUI} from "./ui.js";
import {Soundstage} from "./audio.js";
import {openSave, exportRuns, VERSION} from "./save.js";

const arena=document.getElementById("arena");
const reticle=makeReticle(arena.parentElement,arena);
let mousePoint=null,lastMark=-10;
const startButton=document.querySelector("#title-screen [data-action=start]");
const held=new Set();
const procMessages={
  pierce: "관통 탄환 · 두 번째 적 명중",
  chain: "연쇄 폭발 · 인접한 적에 추가 피해",
  shield: "긴급 보호막 · 피해 흡수",
  recovery: "체력 회복",
};
const seenProcs=new Set();
const enemiesKo={hound:"재갈퀴 사냥개",guard:"철갑 파수꾼",boss:"보스"};

let ui, notice="", game=new ForgeGame(), activeView, viewKind="", webView, lightView, lightCanvas;
let viewRequest=0, loading=false, contextLost=false, finished=false, runId="", lastHit="";
let pointer=null, firePointer=null, target=null, stickX=0,stickZ=0,touchFire=false;
let swapRequest=false,dashRequest=false,skillRequest=false,pendingEvents=[],lastTime=0,lastUI=0,needsFrame=true,messageEnd=0;
const storage=openSave(msg=>{notice=msg;if(ui)ui.toast(msg);});
const audio=new Soundstage();
audio.configure(storage.settings);
const viewport=() => document.querySelector("dialog[open]");
function forgetInputs() {
  held.clear();mousePoint=null;lastMark=-10;reticle.hide();firePointer=null;touchFire=false;pointer=null;target=null;
  stickX=0;stickZ=0;swapRequest=false;dashRequest=false;skillRequest=false;
}
function announce(text,seconds=3) { game.message=text; messageEnd=game.elapsed+seconds; }
function getScore() {
  return game.kills*80 + (game.gold+(game.goldSpent??0))*2 + game.upgrades.length*150 +
    (game.state==="victory" ? 1500 + Math.max(0,Math.round(900-game.elapsed*3)) : 0);
}
function renderUI() {
  game.level=game.p.level ?? game.upgrades.length+1;
  game.score=getScore();
  ui.render(game,storage.settings,storage.runs);
}
function processEvents(events) {
  const firstProcs=[];
  for(const e of events) {
    if(e.type==="proc" && procMessages[e.kind] && !seenProcs.has(e.kind)) {
      seenProcs.add(e.kind);
      firstProcs.push(procMessages[e.kind]);
    }
    if(e.type==="shieldRestore") announce("지원병이 방패를 다시 올렸습니다. 지원병을 먼저 정리하세요.",3);
    if(e.type==="exposure") {
      announce(e.kind==="flank"?"측면 장갑 노출 · 옆이나 뒤를 노리세요":"가슴 핵 개방 · 조준을 유지하세요",2);
    }
    if(e.type==="hit")lastMark=game.elapsed;
    if(e.type==="playerHit") lastHit=(e.kind==="boss" ? game.campaign[game.wave-1]?.boss : enemiesKo[e.kind])??"성채의 열기";
    if(e.type==="wave") {
      const hints={1:"재갈퀴 사냥개가 접근합니다. 마우스로 겨누고 좌클릭을 길게 누르세요.",2:"철갑 파수꾼은 공격 직후 방패를 내립니다.",3:"중간 보스 · 용광로 짐승의 가슴 장갑이 열릴 때 공격하세요.",4:"기계 왕좌 진입 · 정면 파수꾼과 양옆에서 달려드는 사냥개를 조심하세요.",5:"기계왕 등장 · 정면 방패를 피해 측면을 노리고 지원병을 정리하세요."};
      announce(game.hell&&e.wave===5 ? "지원병이 기계왕의 방패를 유지합니다 · 지원병 제거 후 측면을 노리세요." : hints[e.wave],e.wave===1?4.5:3.5);
    } else if(e.type==="group" && e.wave===1 && e.group===2) {
      announce("무리가 몰려옵니다. Q로 대포를 꺼내 보세요.",3);
    } else if(e.type==="enrage") announce("과열 · 보스의 공격이 빨라집니다.",2.6);
    else if(e.type==="level") announce("레벨 상승 · 최대 체력 증가",1.6);
  }
  if(firstProcs.length) announce(firstProcs.join(" / "),firstProcs.length > 1 ? 3 : 2);
  if(!finished && (game.state==="victory"||game.state==="defeat")) {
    finished=true;
    if(game.training) {forgetInputs();return;}
    game.reason=game.state==="victory"?"기계왕 처치":game.shieldReclosed?"지원병이 방패를 다시 올렸습니다.":(lastHit||"몬스터")+"의 공격으로 체력 소진";
    game.score=getScore();
    storage.complete({id:runId,date:new Date().toISOString(),version:VERSION,difficulty:game.difficulty.label,
      result:game.state,reason:game.reason,elapsed:Math.round(game.elapsed*10)/10,level:game.p.level??game.upgrades.length+1,
      score:game.score,kills:game.kills,gold:game.gold,swaps:game.swaps,upgrade:Object.entries(game.ranks).map(([id, rank])=>growthName.get(id)+" "+rank).join(" / ")||"기본 장비"});
    forgetInputs();
  }
}
function createLightCanvas() {
  if(lightCanvas) return lightCanvas;
  lightCanvas=document.createElement("canvas");
  Object.assign(lightCanvas.style,{position:"absolute",inset:"0",width:"100%",height:"100%",pointerEvents:"none"});
  lightCanvas.setAttribute("aria-hidden","true");
  arena.after(lightCanvas);
  return lightCanvas;
}
async function selectView(forceLight=false) {
  const entry=++viewRequest;
  let useLight=forceLight||storage.settings.light||contextLost;
  if(!useLight && !webView){
    try {
      const [THREE,mod]=await Promise.all([import("./vendor/three.module.min.js"),import("./scene.js")]);
      if(entry!==viewRequest) return;
      webView=mod.createScene(arena,THREE);
    } catch {
      contextLost=true;useLight=true;
      ui.toast("이 브라우저에서는 가벼운 그래픽으로 전투를 시작합니다.");
    }
  }
  if(useLight&&!lightView){
    const mod=await import("./light.js");
    if(entry!==viewRequest) return;
    lightView=mod.createLight(createLightCanvas());
  }
  if(entry!==viewRequest) return;
  activeView=useLight?lightView:webView;
  viewKind=useLight?"light":"3d";
  arena.dataset.renderer=viewKind;
  if(lightCanvas) lightCanvas.hidden=!useLight;
  arena.style.opacity=useLight?"0":"1";
  needsFrame=true; lastTime=0;
}
async function start(training=false){
  if(loading) return;
  loading=true; audio.unlock();
  const label=startButton.innerHTML;
  if(!activeView){startButton.disabled=true;startButton.textContent="전장 준비 중…";}
  try{
    if(!activeView) await selectView();
    forgetInputs();finished=false;lastHit="";pendingEvents=[];seenProcs.clear();
    const seedArr=new Uint32Array(1);crypto.getRandomValues(seedArr);
    runId=crypto.randomUUID?.() ?? (Date.now()+"-"+seedArr[0]);
    game=new ForgeGame(seedArr[0],{difficulty:document.getElementById("difficulty").value});
    if(training) game.startTraining();
    else game.start();
    processEvents(game.events);pendingEvents.push(...game.events);
    lastTime=0;needsFrame=true;renderUI();
    if(document.hidden) pause();
  }catch{
    ui.toast("전장 파일을 불러오지 못했습니다. 페이지를 새로고침해 다시 시도하세요.");
  }finally{startButton.disabled=false;startButton.innerHTML=label;loading=false;}
}
function pause(){
  if(game.state!=="playing") return;
  game.pause();forgetInputs();pendingEvents=[];audio.suspend();needsFrame=true;renderUI();
}
function resume(){
  if(game.state!=="paused"||viewport()||document.hidden) return;
  forgetInputs();audio.unlock();game.resume();lastTime=0;needsFrame=true;renderUI();
}
function menu(){
  forgetInputs();pendingEvents=[];audio.suspend();game.reset();
  game.message="";lastTime=0;needsFrame=true;renderUI();
}
function updateAfterChoice(){
  if(document.hidden) game.pause();
  forgetInputs();audio.unlock();processEvents(game.events);pendingEvents.push(...game.events);
  lastTime=0;needsFrame=true;renderUI();
}
function choose(index){
  if(game.choose(index)) updateAfterChoice();
}
function buy(id){
  if(game.buy(id)) updateAfterChoice();
}
function leaveShop(){
  if(game.leaveShop()) updateAfterChoice();
}
function refreshGraphics(){
  selectView().catch(()=>ui.toast("그래픽을 전환하지 못했습니다. 기존 전투 화면을 사용합니다."));
}
ui=createUI({
  start,pause,resume,menu,choose,buy,leaveShop,
  training(){start(true);},
  trainingGrowth(){if(game.openTrainingGrowth()) updateAfterChoice();},
  swap(){if(game.state==="playing")swapRequest=true;},
  skill(){if(game.state==="playing")skillRequest=true;},
  dash(){if(game.state==="playing")dashRequest=true;},
  move(x,z){stickX=x;stickZ=z;target=null;},
  fire(on){touchFire=on;if(on)pointer=null;},
  setSetting(key,value){
    storage.setSetting(key,value);audio.configure(storage.settings);
    if(key==="light"&&activeView) refreshGraphics();
    needsFrame=true;renderUI();
  },
  clearRecords(){if(storage.clear())ui.toast("전투 기록을 삭제했습니다.");renderUI();},
  exportRecords(){if(storage.runs.length)exportRuns(storage.runs);},
});
renderUI();if(notice) ui.toast(notice);
const moveKeys=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"]);
const combatKeys=new Set([...moveKeys,"KeyJ","KeyQ","KeyK","KeyE","KeyR","Space","KeyP","Escape"]);
window.addEventListener("keydown",e=>{
  if(viewport()||e.altKey||e.metaKey||e.ctrlKey||game.state==="title") return;
  const node=e.target;
  const button=node.closest?.("button, input, select, a");
  if(button && (e.code==="Space"||e.code==="Enter")) return;
  if(game.training==="open" && e.code==="KeyG"){
    e.preventDefault();
    if(!e.repeat && game.openTrainingGrowth()) updateAfterChoice();
    return;
  }
  if((game.state==="upgrade" || game.state==="shop") && /^(Digit|Numpad)[1-3]$/.test(e.code)){
    e.preventDefault();
    if(e.repeat) return;
    const index=Number(e.code.at(-1))-1;
    if(game.state==="upgrade") choose(index);
    else if(index===2) leaveShop();
    return;
  }
  if(!combatKeys.has(e.code)) return;
  const once=!held.has(e.code) && !e.repeat;
  if(e.code==="KeyP"||e.code==="Escape") {
    e.preventDefault();
    if(once) {if(game.state==="playing")pause();else if(game.state==="paused")resume();}
    held.add(e.code);return;
  }
  if(game.state!=="playing")return;
  e.preventDefault();held.add(e.code);
  if(moveKeys.has(e.code))target=null;
  if(once && (e.code==="KeyQ"||e.code==="KeyK")) swapRequest=true;
  if(once && (e.code==="KeyE"||e.code==="KeyR")) skillRequest=true;
  if(once && e.code==="Space") dashRequest=true;
});
window.addEventListener("keyup",e=>held.delete(e.code));
function aim(e){
  if(!activeView)return;
  if(e.pointerType==="touch"){mousePoint=null;pointer=activeView.pick(e.clientX,e.clientY);return;}
  mousePoint={x:e.clientX,y:e.clientY};
  reticle.point(e.clientX,e.clientY);
}
arena.addEventListener("pointermove",e=>{
  if(game.state==="playing" && e.pointerType!=="touch")aim(e);
});
arena.addEventListener("pointerdown",e=>{
  if(game.state!=="playing" || viewport())return;
  arena.focus({preventScroll:true});
  aim(e);
  if(e.button===2){target=activeView.pick(e.clientX,e.clientY);return;}
  if(e.button!==0 || firePointer!==null)return;
  e.preventDefault();firePointer=e.pointerId;arena.setPointerCapture(e.pointerId);
});
for(const type of ["pointerup","pointercancel","lostpointercapture"])
  arena.addEventListener(type,e=>{if(e.pointerId===firePointer)firePointer=null;});
arena.addEventListener("contextmenu",e=>e.preventDefault());
arena.addEventListener("pointerleave",()=>{if(firePointer===null){reticle.hide();mousePoint=null;}});
function input(){
  let dx=Number(held.has("KeyD")||held.has("ArrowRight"))-Number(held.has("KeyA")||held.has("ArrowLeft"))+stickX;
  let dz=Number(held.has("KeyS")||held.has("ArrowDown"))-Number(held.has("KeyW")||held.has("ArrowUp"))+stickZ;
  if(target && dx===0 && dz===0){
    const x=Math.max(-11.57,Math.min(11.57,target.x))-game.p.x,z=Math.max(-7.57,Math.min(7.57,target.z))-game.p.z;
    const d=Math.hypot(x,z); if(d<.15)target=null;else{dx=x/d;dz=z/d;}
  }
  if(mousePoint && activeView){
    pointer=aimAt(activeView,mousePoint.x,mousePoint.y,game.enemies);
    reticle.sync(Boolean(pointer.locked), storage.settings.flash && game.elapsed-lastMark<.13);
  }
  const auto=held.has("KeyJ")||touchFire;
  const fire=firePointer!==null||auto;
  let aimPoint=pointer;
  if(auto && firePointer===null){
    let best=null,dist=Infinity;
    for(const enemy of game.enemies) {
      if(enemy.hp<=0)continue;
      const d=Math.hypot(game.p.x-enemy.x,game.p.z-enemy.z);
      if(d<dist){best=enemy;dist=d;}
    }
    aimPoint=best??pointer;
  }
  const controls={dx,dz,aimX:aimPoint?.x,aimZ:aimPoint?.z,fire,swap:swapRequest,dash:dashRequest,skill:skillRequest};
  swapRequest=false;dashRequest=false;skillRequest=false;return controls;
}
window.addEventListener("blur",()=>{pause();forgetInputs();audio.suspend();});
document.addEventListener("visibilitychange",()=>{if(document.hidden){pause();forgetInputs();audio.suspend();}});
window.addEventListener("resize",()=>{needsFrame=true;});
arena.addEventListener("webglcontextlost",e=>{
  e.preventDefault();contextLost=true;pause();ui.toast("그래픽 연결을 복구해 가벼운 화면으로 전환합니다.");
  selectView(true).catch(()=>ui.toast("그래픽 복구를 위해 새로고침이 필요합니다."));
});
function frame(now) {
  const dt=lastTime ? Math.min(.25,Math.max(0,(now-lastTime)/1000)):0;
  lastTime=now;
  const oldState=game.state;
  let events=pendingEvents;pendingEvents=[];
  if(game.state==="playing" && dt>0) {
    const stepEvents=game.step(dt,input());
    processEvents(stepEvents);
    if(stepEvents.length) events=events.length?events.concat(stepEvents):stepEvents;
    if(game.elapsed>messageEnd)game.message="";
    if(game.state!==oldState)forgetInputs();
  }
  if(activeView && game.state!=="title" && (oldState==="playing"||needsFrame||events.length)) {
    activeView.render(game,oldState==="playing"?dt:0,storage.settings,events);
    needsFrame=false;
  }
  if(game.state!=="title")audio.update(game,events);
  if((game.state!=="title" && now-lastUI>85) || game.state!==oldState || events.some(e=>e.type==="swapEnd")){
    renderUI();lastUI=now;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

"use strict";
const $ = id => document.getElementById(id);
const canvas=$("arena"),ctx=canvas.getContext("2d");
const keyMap={j:"basic",k:"heavy",l:"special"," ":"dodge"};
const moves={w:[0,-1],a:[-1,0],s:[0,1],d:[1,0],arrowup:[0,-1],arrowleft:[-1,0],arrowdown:[0,1],arrowright:[1,0]};
const areas=[
  {name:"버려진 성문",line:"기사들의 갑옷에는 아직 왕국의 문장이 남아 있다.",waves:[["skeleton","skeleton","skeleton"],["skeleton","archer","skeleton"],["knight","skeleton","archer"]]},
  {name:"망자의 지하 성채",line:"횃불 너머에서 주문을 외우는 소리가 들린다.",waves:[["archer","mage","skeleton"],["knight","archer","mage"],["knight","mage","knight"]]},
  {name:"잿빛 왕좌",line:"“내가 지킨 것은 왕국인가, 저주인가.”",waves:[["king"]]}
];
const enemies={
  skeleton:{hp:39,speed:40,damage:17,range:28,warning:.68,radius:10},
  archer:{hp:37,speed:36,damage:16,range:155,warning:.91,radius:10},
  knight:{hp:81,speed:36,damage:24,range:76,warning:.83,radius:13},
  mage:{hp:53,speed:34,damage:22,range:160,warning:1.02,radius:12},
  king:{hp:395,speed:35,damage:31,range:102,warning:1.05,radius:18}
};
const gear=[
  {name:"잿빛 건틀릿",type:"무기",rank:"희귀",apply:p=>p.damage+=5},
  {name:"파수꾼의 흉갑",type:"방어구",rank:"영웅",apply:p=>p.armor+=5},
  {name:"잔불 인장",type:"반지",rank:"전설",apply:p=>{p.crit+=.1;p.coolFactor*=.8}},
  {name:"철제 장갑",type:"무기",rank:"일반",apply:p=>p.damage+=3}
];
const perks=[
  ["강권","공격력 +5",p=>p.damage+=5],
  ["빠른 손","공격 간격 −15%",p=>p.attackFactor*=.85],
  ["강인한 체력","최대 체력 +20, 체력 +20",p=>{p.max+=20;p.hp+=20}],
  ["불굴의 의지","강타 후 2초간 방어력 +8",p=>p.guardUnlocked=true],
  ["날랜 발","이동 속도 +12",p=>p.speed+=12],
  ["급소 감각","치명타 확률 +10%p",p=>p.crit+=.1],
  ["긴 주먹","기본 공격 범위 +8",p=>p.reach+=8],
  ["기 순환","스킬 대기시간 −15%",p=>p.coolFactor*=.85],
  ["화염 주먹","공격에 화염 피해 +4",p=>p.fire+=4],
  ["검기 단련","특수 스킬 피해 +12",p=>p.specialPower+=12],
  ["흡수","처치 시 체력 +5",p=>p.leech+=5],
  ["섬광 숙련","회피 대기시간 −25%",p=>p.dodgeFactor*=.75]
];
const pressed=new Set();
const EXPERIMENT_DAMAGE=10;
const version="ashen-keep-0.1.0";
const $s=[...document.querySelectorAll("[data-action]")];
let sequence=0,state="TITLE",game=null,audio=null,last=0,beat=0;
$("motion").checked=matchMedia("(prefers-reduced-motion: reduce)").matches;
const moving=()=>state==="PLAYING";
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const note=text=>{$("status").textContent=text;};
const button=(label,fn,detail="")=>{
  const control=document.createElement("button"),title=document.createElement("b");
  title.textContent=label;
  control.append(title);
  if(detail){const desc=document.createElement("span");desc.textContent=detail;control.append(desc);}
  control.addEventListener("click",fn);
  return control;
};
function showModal(tag,title,copy,buttons){
  $("modal-tag").textContent=tag;
  $("modal-title").textContent=title;
  $("modal-copy").textContent=copy;
  $("choices").replaceChildren(...buttons);
  $("veil").hidden=false;
  $("modal-title").focus({preventScroll:true});
}
function play(){
  state="PLAYING";
  $("veil").hidden=true;
  $("pause").disabled=false;
  canvas.focus({preventScroll:true});
}
function stop(next){state=next;pressed.clear();$("pause").disabled=true;}
function tune(kind){
  if(!audio || audio.state!=="running")return;
  const music=kind==="music",volume=Number($(music?"music":"sfx").value)/100;
  if(!volume)return;
  const notes={basic:[125,82],heavy:[170,62],special:[420,160],hit:[94,55],kill:[190,310],level:[390,590],boss:[73,46],win:[320,640],lose:[160,68]};
  const track=game?.area===2?[55,65,49,41]:game?.area===1?[65,78,58,49]:[82,98,73,65];
  const [from,to]=music?[track[beat++%4],track[(beat-1)%4]*.9]:notes[kind]||notes.basic;
  const now=audio.currentTime,voice=audio.createOscillator(),gain=audio.createGain(),life=music?.65:.18;
  voice.type=music?"sine":kind==="hit"?"triangle":"triangle";
  voice.frequency.setValueAtTime(from,now);
  voice.frequency.exponentialRampToValueAtTime(to,now+life);
  gain.gain.setValueAtTime(volume*(music?.04:.16),now);
  gain.gain.exponentialRampToValueAtTime(.001,now+life);
  voice.connect(gain).connect(audio.destination);voice.start();voice.stop(now+life);
}
function enableAudio(){
  try{const Audio=window.AudioContext||window.webkitAudioContext;if(Audio){audio??=new Audio();audio.resume().catch(()=>{});}}catch{}
}
function begin(){
  enableAudio();
  game={id:++sequence,area:0,wave:0,time:0,musicClock:0,kills:0,gold:0,level:1,xp:0,fx:[],enemies:[],
    freeze:0,shake:0,chosen:[],gear:{},stored:false,
    player:{x:100,y:145,hp:100,max:100,damage:15,armor:5,crit:.05,speed:91,reach:36,attackFactor:1,
      coolFactor:1,fire:0,specialPower:0,leech:0,dodgeFactor:1,facing:1,angle:0,pose:0,dash:0,
      safe:0,guard:0,guardUnlocked:false,combo:0,comboTime:0,windup:null,cool:{basic:0,heavy:0,special:0,dodge:0}}};
  $("title-screen").hidden=true;$("battle").hidden=false;
  enterArea(0);
}
function enterArea(index){
  game.area=index;game.wave=0;spawn();
  const area=areas[index];
  game.player.x=95;game.player.y=145;
  stop(index===2?"BOSS_INTRO":"AREA_INTRO");
  if(index===2)tune("boss");
  showModal(index===2?"최종 전투":"지역 "+(index+1),index===2?"잿더미의 왕":area.name,area.line,
    [button(index===2?"보스전 시작":"전투 시작",play)]);
  hud();
}
function spawn(){
  const positions=[[350,77],[392,137],[347,205]];
  game.enemies=areas[game.area].waves[game.wave].map((kind,i)=>{
    const [x,y]=positions[i];
    return {...enemies[kind],kind,x,y,max:enemies[kind].hp,cool:.35+i*.32,facing:-1,plan:null,hit:0,pattern:0};
  });
  note("적 " + game.enemies.length + "마리 · " + (game.wave+1) + " / " + areas[game.area].waves.length + " 웨이브");
}
function returnTitle(){
  stop("TITLE");
  $("battle").hidden=true;$("title-screen").hidden=false;
  $("start").focus();
}
function pause(){
  if(state==="PAUSED"){play();return;}
  if(!moving())return;
  stop("PAUSED");
  showModal("전투 중단","일시정지","입력과 전투 시간이 멈췄습니다.",[
    button("계속하기",play),button("다시 시작",begin),button("메인 메뉴",returnTitle)
  ]);
}
function hud(){
  const p=game.player,required=4+game.level;
  $("level").textContent="카인 · Lv. "+game.level;
  $("hp").max=p.max;$("hp").value=p.hp;
  $("hp-text").textContent=`체력 ${p.hp} / ${p.max}`;
  $("xp").max=required;$("xp").value=game.xp;
  $("xp-text").textContent=`경험치 ${game.xp} / ${required}`;
  $("area").textContent=areas[game.area].name;
  $("run-stats").textContent=`${Math.floor(game.time)}초 · 처치 ${game.kills} · ${game.gold} 골드`;
  $("equipment").textContent=Object.values(game.gear).map(item=>item.name).join(" · ");
  const king=game.enemies.find(enemy=>enemy.kind==="king"&&enemy.hp>0);
  $("boss-hud").hidden=!king||state==="BOSS_INTRO";
  if(king){$("boss-hp").max=king.max;$("boss-hp").value=king.hp;$("boss-name").textContent=king.hp*2<=king.max?"잿더미의 왕 · 각성":"잿더미의 왕";}
  $("special-name").textContent=game.level<2?"Lv. 2 해금":game.level<3?"파동참":"폭렬";
  for(const control of $s){
    const action=control.dataset.action,remaining=p.cool[action];
    const locked=action==="special"&&game.level<2;
    control.disabled=!moving()||locked;
    control.querySelector("small").textContent=locked?"레벨업 필요":remaining>0?remaining.toFixed(1)+"초":"사용 가능";
  }
}
function finish(win){
  if(game.stored)return;
  game.stored=true;
  stop(win?"VICTORY":"DEFEAT");
  const result=win?"승리":"패배";
  const reason=win?"잿더미의 왕 처치":"체력 소진";
  const score=game.kills*100+game.gold+game.level*50+(win?1000:0);
  AshenRecords.add({date:new Date().toISOString(),version,difficulty:"일반 "+EXPERIMENT_DAMAGE,
    seconds:Math.round(game.time),level:game.level,kills:game.kills,score,result,reason});
  tune(win?"win":"lose");
  const items=Object.values(game.gear).map(item=>item.rank+" "+item.name).join(" · ")||"없음";
  const copy=`${reason} · ${Math.round(game.time)}초 · Lv.${game.level} · ${game.kills}마리 처치\n${score}점 · 최고 ${AshenRecords.best()}점\n능력 ${game.chosen.join(" · ")||"없음"}\n장비 ${items}`;
  showModal(result,win?"성채의 불이 다시 켜졌다":"잔불이 꺼졌다",copy,
    [button("다시 도전",begin),button("메인 메뉴",returnTitle)]);
}
function getGear(){
  const available=gear.filter(item=>!game.gear[item.type]);
  if(!available.length)return;
  const item=available[Math.floor(Math.random()*available.length)];
  game.gear[item.type]=item;
  item.apply(game.player);
  note(`장비 획득 · ${item.rank} ${item.name}`);
  tune("level");
}
function levelUp(){
  const p=game.player;
  game.xp-=4+game.level;
  game.level++;
  stop("LEVEL_UP");tune("level");
  const pool=perks.slice(),choices=[];
  for(let i=0;i<3;i++)choices.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  showModal("능력 선택","레벨 업 · Lv."+game.level,
    (game.level===2?"파동참 해금. ":game.level===3?"폭렬 해금. ":"")+"다음 전투에 사용할 능력을 고르세요.",
    choices.map(([title,description,apply],i)=>button((i+1)+" · "+title,()=>{
      if(state!=="LEVEL_UP")return;
      apply(p);game.chosen.push(title);play();hud();
    },description)));
  hud();
}
function fx(x,y,color,count=8){
  if($("motion").checked)count=Math.min(3,count);
  for(let i=0;i<count;i++){
    const direction=i/count*Math.PI*2;
    game.fx.push({x,y,vx:Math.cos(direction)*38,vy:Math.sin(direction)*38,color,life:.32});
  }
}
function defeatEnemy(enemy){
  game.kills++;game.gold+=enemy.kind==="knight"?18:8;
  game.xp+=enemy.kind==="knight"?3:2;
  game.player.hp=Math.min(game.player.max,game.player.hp+game.player.leech);
  tune("kill");fx(enemy.x,enemy.y,"#f4bd80",14);
  if(enemy.kind!=="king" && (enemy.kind==="knight" || Math.random()<.2))getGear();
}
function use(action){
  if(!moving())return;
  const p=game.player;
  if(p.cool[action]>0 || (action==="special"&&game.level<2))return;
  if(action==="dodge"){
    p.dash=.18;p.safe=Math.max(p.safe,.28);p.cool.dodge=2*p.dodgeFactor;
    p.windup=null;fx(p.x,p.y,"#93c5e2",5);return;
  }
  if(p.windup || p.dash>0)return;
  if(action==="basic"){
    p.combo=p.comboTime>0?p.combo%3+1:1;
    p.comboTime=.8;
  }
  const heavy=action==="heavy",special=action==="special",combo=p.combo;
  const burst=special&&game.level>=3;
  const reach=heavy?64:special?(burst?75:97):p.reach+(combo===3?8:0);
  const half=burst?Math.PI:heavy?.75:special?.52:1.12;
  const damage=(heavy?2.25:special?1.65:combo===3?1.45:1)*p.damage+p.fire+(special?p.specialPower:0);
  p.windup={kind:action,left:heavy?.16:special?.13:.07,reach,half,damage,angle:p.angle,push:heavy||combo===3?20:7};
  p.pose=.25;p.poseKind=action;
  if(heavy&&p.guardUnlocked){p.guard=2;note("불굴의 의지 · 방어력 +8");}
  p.cool[action]=action==="basic"?.28*p.attackFactor:(heavy?5:6)*p.coolFactor;
  tune(action);
}
function resolveStrike(strike){
  const p=game.player;
  game.arc={x:p.x,y:p.y,angle:strike.angle,half:strike.half,r:strike.reach,color:strike.kind==="special"?"#80e1e1":"#ffcc85",life:.18};
  for(const enemy of game.enemies){
    if(enemy.hp<=0)continue;
    const dx=enemy.x-p.x,dy=enemy.y-p.y,distance=Math.hypot(dx,dy);
    if(distance>strike.reach+enemy.radius || Math.abs(angleDiff(Math.atan2(dy,dx),strike.angle))>strike.half)continue;
    const critical=Math.random()<p.crit;
    const damage=Math.round(strike.damage*(critical?1.7:1));
    enemy.hp=Math.max(0,enemy.hp-damage);enemy.hit=.16;
    if(enemy.kind!=="king"){
      enemy.x=clamp(enemy.x+dx/Math.max(1,distance)*strike.push,20,460);
      enemy.y=clamp(enemy.y+dy/Math.max(1,distance)*strike.push,38,244);
    }
    game.fx.push({x:enemy.x,y:enemy.y-27,vx:0,vy:-19,life:.55,text:String(damage)+(critical?"!":""),color:critical?"#ffd478":"#fff2d7"});
    fx(enemy.x,enemy.y-12,"#ffae6b",critical?12:7);
    if(!$("motion").checked){game.freeze=.035;game.shake=critical?.11:.06;}
    if(!enemy.hp)defeatEnemy(enemy);
  }
}
function enemyPlan(enemy,p){
  const theta=Math.atan2(p.y-enemy.y,p.x-enemy.x);
  let mode={skeleton:"slash",archer:"line",knight:"charge",mage:"circle"}[enemy.kind];
  if(enemy.kind==="king"){
    const phase=enemy.hp*2<=enemy.max;
    if(phase&&!enemy.awake){enemy.awake=true;note("잿더미의 왕 각성 · 충격파와 연속 돌진");tune("boss");}
    mode=(phase?["shock","charge","slash"]:["slash","charge"])[enemy.pattern++%(phase?3:2)];
  }
  const size=enemy.kind==="king"?{slash:78,charge:160,shock:105}[mode]:{slash:37,charge:108,line:230,circle:34}[mode];
  const delay=enemy.kind==="king"&&enemy.awake?enemy.warning*.78:enemy.warning;
  return {mode,theta,x:mode==="circle"?p.x:enemy.x,y:mode==="circle"?p.y:enemy.y,size,left:delay};
}
function inDanger(plan,p){
  const dx=p.x-plan.x,dy=p.y-plan.y,distance=Math.hypot(dx,dy);
  if(plan.mode==="circle"||plan.mode==="shock")return distance<plan.size;
  if(plan.mode==="slash")return distance<plan.size&&Math.abs(angleDiff(Math.atan2(dy,dx),plan.theta))<.79;
  const forward=dx*Math.cos(plan.theta)+dy*Math.sin(plan.theta);
  const side=-dx*Math.sin(plan.theta)+dy*Math.cos(plan.theta);
  return forward>=0&&forward<plan.size&&Math.abs(side)<(plan.mode==="line"?8:15);
}
function enemyStep(enemy,dt,p){
  enemy.hit=Math.max(0,enemy.hit-dt);
  if(enemy.plan){
    const plan=enemy.plan;plan.left-=dt;
    if(plan.left>0)return;
    if(p.safe<=0&&inDanger(plan,p)){
      const damage=Math.max(1,enemy.damage+(enemy.kind==="king"?0:EXPERIMENT_DAMAGE-10)-p.armor-(p.guard>0?8:0));
      p.hp=Math.max(0,p.hp-damage);p.safe=.48;
      tune("hit");fx(p.x,p.y,"#e28271",6);
      if(!$("motion").checked)game.shake=.13;
    }
    if(plan.mode==="charge"){
      enemy.x=clamp(enemy.x+Math.cos(plan.theta)*plan.size*.68,20,460);
      enemy.y=clamp(enemy.y+Math.sin(plan.theta)*plan.size*.68,38,244);
    }
    fx(plan.x,plan.y,"#e07b54",5);
    enemy.plan=null;enemy.cool=enemy.awake?.46:.9;return;
  }
  enemy.cool=Math.max(0,enemy.cool-dt);
  const distance=dist(enemy,p),dx=p.x-enemy.x,dy=p.y-enemy.y;
  enemy.facing=dx<0?-1:1;
  if(distance<enemy.range&&!enemy.cool){enemy.plan=enemyPlan(enemy,p);return;}
  const ranged=enemy.kind==="mage"||enemy.kind==="archer";
  const direction=ranged&&distance<78?-1:distance>enemy.range*.76?1:0;
  const step=enemy.speed*dt*direction/Math.max(1,distance);
  enemy.x=clamp(enemy.x+dx*step,20,460);
  enemy.y=clamp(enemy.y+dy*step,38,244);
  enemy.moving=Boolean(direction);
}

function tick(dt){
  if(!moving())return;
  if(game.freeze>0){game.freeze-=dt;return;}
  game.time+=dt;game.musicClock-=dt;
  if(game.musicClock<=0){tune("music");game.musicClock=game.area===2?.65:1.03;}
  const p=game.player;
  game.shake=Math.max(0,game.shake-dt);
  for(const key of Object.keys(p.cool))p.cool[key]=Math.max(0,p.cool[key]-dt);
  for(const key of ["dash","safe","guard","pose","comboTime"])p[key]=Math.max(0,p[key]-dt);
  let x=0,y=0;
  for(const key of pressed)if(moves[key]){x+=moves[key][0];y+=moves[key][1];}
  const length=Math.hypot(x,y);
  if(length&&!p.windup){p.angle=Math.atan2(y,x);if(x)p.facing=Math.sign(x);}
  p.moving=Boolean(length)||p.dash>0;
  const speed=p.dash>0?330:p.speed*(p.windup?.4:1);
  p.x=clamp(p.x+(p.dash?Math.cos(p.angle):x/Math.max(1,length))*speed*dt,19,461);
  p.y=clamp(p.y+(p.dash?Math.sin(p.angle):y/Math.max(1,length))*speed*dt,38,246);
  if(pressed.has("j"))use("basic");
  if(p.windup){
    p.windup.left-=dt;
    if(p.windup.left<=0){resolveStrike(p.windup);p.windup=null;}
  }
  if(game.enemies.every(enemy=>enemy.hp<=0)){
    if(game.area===2){finish(true);return;}
    if(game.xp>=4+game.level){levelUp();return;}
    if(game.wave+1<areas[game.area].waves.length){game.wave++;spawn();return;}
    p.hp=Math.min(p.max,p.hp+35);
    enterArea(game.area+1);return;
  }
  if(game.xp>=4+game.level){levelUp();return;}
  for(const enemy of game.enemies)if(enemy.hp>0)enemyStep(enemy,dt,p);
  if(p.hp<=0){p.dead=true;finish(false);return;}
  if(game.arc)game.arc.life-=dt;
  for(const particle of game.fx){
    particle.life-=dt;particle.x+=particle.vx*dt;particle.y+=particle.vy*dt;
  }
  game.fx=game.fx.filter(particle=>particle.life>0);
}

function danger(ctx,plan){
  ctx.save();ctx.translate(plan.x,plan.y);
  ctx.fillStyle="#f08c594d";ctx.strokeStyle="#ffc17a";ctx.lineWidth=1.15;
  ctx.beginPath();
  if(plan.mode==="slash"){ctx.moveTo(0,0);ctx.arc(0,0,plan.size,plan.theta-.79,plan.theta+.79);ctx.closePath();}
  else if(plan.mode==="circle"||plan.mode==="shock")ctx.arc(0,0,plan.size,0,Math.PI*2);
  else {ctx.rotate(plan.theta);const half=plan.mode==="line"?8:15;ctx.rect(0,-half,plan.size,half*2);}
  ctx.fill();ctx.stroke();ctx.restore();
}
function draw(now){
  if(!game)return;
  const motion=$("motion").checked;
  ctx.save();
  if(!motion&&$("shake").checked&&game.shake>0)ctx.translate(Math.round(Math.sin(now*80)*2),0);
  PixelArt.scene(ctx,game.area,now,motion);
  for(const enemy of game.enemies)if(enemy.hp>0&&enemy.plan)danger(ctx,enemy.plan);
  const actors=[{...game.player,kind:"kain"},...game.enemies.filter(enemy=>enemy.hp>0)].sort((a,b)=>a.y-b.y);
  for(const actor of actors){
    PixelArt.actor(ctx,actor,actor.kind,motion?0:now);
    if(actor.kind==="kain"&&(actor.safe>0||actor.guard>0)){
      ctx.beginPath();ctx.ellipse(actor.x,actor.y,15,5,0,0,Math.PI*2);
      ctx.strokeStyle=actor.guard>0?"#f3c587":"#8bd9df";ctx.stroke();
    }
    if(actor.kind!=="kain"){
      ctx.fillStyle="#181319";ctx.fillRect(actor.x-12,actor.y-(actor.kind==="king"?49:36),24,3);
      ctx.fillStyle="#e08971";ctx.fillRect(actor.x-12,actor.y-(actor.kind==="king"?49:36),24*actor.hp/actor.max,2);
      if(actor.hit>0&&$("flash").checked&&!motion){ctx.fillStyle="#ffe8bf85";ctx.fillRect(actor.x-5,actor.y-16,10,3);}
    }
  }
  const arc=game.arc;
  if(arc&&arc.life>0){
    ctx.globalAlpha=motion?.66:Math.min(1,arc.life*8);
    ctx.strokeStyle=arc.color;ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(arc.x,arc.y-8,arc.r,arc.angle-arc.half,arc.angle+arc.half);ctx.stroke();
    ctx.globalAlpha=1;
  }
  for(const particle of game.fx){
    ctx.fillStyle=particle.color;
    if(particle.text){ctx.font="bold 9px monospace";ctx.fillText(particle.text,particle.x,particle.y);}
    else ctx.fillRect(particle.x,particle.y,2,2);
  }
  ctx.restore();
}

$("start").addEventListener("click",begin);
$("pause").addEventListener("click",pause);
for(const control of $s)control.addEventListener("click",()=>{
  enableAudio();use(control.dataset.action);canvas.focus({preventScroll:true});
});
for(const control of document.querySelectorAll("[data-panel]"))control.addEventListener("click",()=>{
  if(moving())pause();
  $(control.dataset.panel).showModal();
});
window.addEventListener("keydown",event=>{
  const key=event.key.toLowerCase();
  if (document.querySelector("dialog[open]")||event.altKey||event.ctrlKey||event.metaKey||event.target.matches?.("input,textarea"))return;
  if((key==="p"||key==="escape")&&(moving()||state==="PAUSED")){
    event.preventDefault();if(!event.repeat)pause();return;
  }
  if(state==="LEVEL_UP"&&["1","2","3"].includes(key)){
    event.preventDefault();if(!event.repeat)$("choices").children[Number(key)-1]?.click();return;
  }
  if(!moving()||(!moves[key]&&!keyMap[key]))return;
  if(key===" "&&event.target instanceof HTMLButtonElement)return;
  event.preventDefault();
  pressed.add(key);
  if(!event.repeat&&keyMap[key])use(keyMap[key]);
});
window.addEventListener("keyup",event=>pressed.delete(event.key.toLowerCase()));
window.addEventListener("blur",()=>{pressed.clear();if(moving())pause();});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&moving())pause();});
let uiClock=0;
function frame(ms){
  const dt=Math.min(.05,Math.max(0,(ms-last)/1000));
  last=ms;
  tick(dt);
  if(state!=="TITLE"){
    draw(ms/1000);
    uiClock+=dt;
    if(uiClock>.08){hud();uiClock=0;}
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

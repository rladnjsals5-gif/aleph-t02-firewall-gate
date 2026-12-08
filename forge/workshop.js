import {createHero} from "./hero.js";
import {createMonster} from "./monsters.js";
import {bossSheets,bossSpriteRow} from "./boss-frames.js";
import {heroSpriteAnchor,heroSwapRow} from "./hero-sprites.js";

const actors=[
  {kind:"hero",name:"리벳",category:"성채 무기공",summary:"리벳은 미니건을 오른쪽 허리에 기대고 연사합니다. 대포는 오른쪽 어깨에 올리고 왼손으로 앞 손잡이를 받칩니다.",notes:["기본 무기","회전식 미니건","교체 무기","범위 충격 대포"],commands:["무기 바꾸기","사격 동작"],height:1.9,radius:.95,cell:112},
  {kind:"hound",name:"재갈퀴 사냥개",category:"추격형 괴물",summary:"턱을 벌리고 뒷다리를 웅크리면 곧 튀어 오릅니다. 몸을 낮추는 순간이 옆으로 피할 때입니다.",notes:["공격","짧은 도약","빈틈","착지 뒤 자세를 회복하는 시간"],commands:["도약 보기","걸음 보기"],height:1.2,radius:1.35,cell:96},
  {kind:"guard",name:"철갑 파수꾼",category:"방어형 괴물",summary:"몸을 돌려 철퇴를 크게 휘두릅니다. 정면의 방패가 내려간 뒤에 옆구리를 노릴 수 있습니다.",notes:["공격","철퇴 휘두르기","빈틈","방패를 내린 옆과 뒤"],commands:["휘두르기 보기","걸음 보기"],height:2.2,radius:1.25,cell:112},
  {kind:"boss",name:"용광로 짐승",category:"투기장 우두머리",summary:"낮게 휘어진 뿔 아래로 무거운 앞팔을 들어 바닥을 내리칩니다. 양쪽 가슴 갑각이 벌어지면 그 안의 밝은 용광로 핵을 노리세요.",notes:["공격","내려찍기 · 돌진 · 소환","약점","냉각 중에 드러나는 용광로 핵"],commands:["공격 보기","다른 공격"],...bossSheets.boss},
  {kind:"boss",throne:true,name:"기계왕",category:"기계 왕좌 · 최종 보스",summary:"왕관처럼 솟은 뿔과 사슬 갑옷을 두른 기계왕입니다. 약점 보기를 누르고 모형을 돌리면 휩쓸기 직후 열린 청록색 측면 통풍구를 확인할 수 있습니다.",notes:["지옥 방패","소환된 적을 모두 처치해야 열립니다.","사격 위치","휩쓸기 직후 옆이나 뒤에서 사격 · 각성 전 1.45초 → 1차 1.10초 → 2차 0.90초 · 체력 10% 이하에서 용암 고리와 중앙 폭발 후 휩쓸기"],commands:["약점 보기","휩쓸기 다시 보기"],...bossSheets.king},
  {kind:"imp",name:"잿불갈퀴",category:"지옥 보스방 · 교란형",summary:"갈라진 용암 갑각 아래로 세 갈래 발톱이 드러납니다. 옆으로 파고들다 두 팔을 벌리면 빨간 경로를 가로질러 피하세요.",notes:["공격","도약 명중 시 1.4초간 이동 속도 35% 감소","빈틈","착지 직후 · 대시는 감속 중에도 제 속도"],commands:["갈퀴 도약","걸음 보기"],height:1.92,radius:1.10,cell:112,anchor:.64}
];
const ids=id=>document.getElementById(id);
const viewport=ids("viewport"),pref=matchMedia("(prefers-reduced-motion: reduce)");
const query=new URLSearchParams(location.search);
const requestedView=query.get("view");
const heroView=requestedView==="rivet";
if(heroView){
  document.querySelector("h1").textContent="리벳 살펴보기";
  document.title="리벳 살펴보기 · 잔불의 성채";
  document.querySelector(".catalogue").textContent="성채 무기공";
  document.querySelector(".roster").style.display="none";
}
const tabs=[...document.querySelectorAll("[data-i]")];
const attackNames={slam:"내려찍기",charge:"돌진",summon:"소환",leap:"도약",sweep:"휘두르기"};
const bossAttacks=["slam","charge","summon"];
let weapon=heroView && query.get("weapon")==="cannon" ? "cannon" : "mini";
let current=0,angle=.28,pitch=.25,time=0,lastTime=0,actionType="",actionAge=0,nextWeapon=weapon,attackIndex=0;
let renderer,drawSprite,drag=null,stale=true,portrait=false,zoom=false,lastStatus="";
let fullAngle=angle,fullPitch=pitch;
const setStatus=s=>{if(s!==lastStatus){ids("status").textContent=s;lastStatus=s;}};

function selectActor(i) {
  current=(i+actors.length)%actors.length;
  const a=actors[current];
  ids("category").textContent=a.category;ids("name").textContent=a.name;ids("summary").textContent=a.summary;
  ["label1","value1","label2","value2"].forEach((id,j)=>{ids(id).textContent=a.notes[j]});
  ids("action").textContent=a.commands[0];ids("secondary").textContent=a.commands[1];
  tabs.forEach((t,j)=>t.setAttribute("aria-pressed",Number(t.dataset.i)===current?"true":"false"));
  angle=current===0?(weapon==="cannon"?.38:.28):current===1?-.98:.64;pitch=current===0?.25:.22;
  portrait=false;zoom=false;updateZoom();
  actionType="";actionAge=0;attackIndex=0;stale=true;
  setStatus(current===0?"현재 무기 · "+(weapon==="mini"?"미니건":"대포"):"대기 자세");
  renderer?.select(a);
}
function updateZoom() {
  ids("zoom").textContent=zoom?"전체 보기":current===0&&!drawSprite?"손잡이 확대":"자세 확대";
  ids("zoom").setAttribute("aria-pressed",String(zoom));
  ids("portrait").hidden=current!==0 || Boolean(drawSprite);
  ids("portrait").textContent=portrait?"전체 보기":"얼굴 확대";
  ids("portrait").setAttribute("aria-pressed",String(portrait));
  stale=true;
}
function shoulderWeight(e) {
  if (!e.swapT) return e.weapon === "cannon" ? 1 : 0;
  const t = 1-e.swapT/e.swapMax;
  const lift = t*t*(3-2*t);
  return e.nextWeapon === "cannon" ? lift : 1-lift;
}
function startAction(secondary=false) {
  if(current===0) {
    if(actionType==="swap") return;
    if(secondary) actionType="fire";
    else {actionType="swap";nextWeapon=weapon==="mini"?"cannon":"mini";}
  } else if(current===4) {
    actionType="sweep";
  } else if(current===3) {
    if(secondary) attackIndex=(attackIndex+1)%bossAttacks.length;
    actionType=bossAttacks[attackIndex];
  } else actionType=secondary?"walk":actors[current].kind==="guard"?"sweep":"leap";
  actionAge=0;stale=true;
}
function pose(dt) {
  actionAge+=dt;
  const a=actors[current],e={kind:a.kind,throne:Boolean(a.throne),phase:"idle",phaseTime:1,t:1,moving:false,hp:100,maxHp:100,weapon,recoil:0,spin:0,swapMax:.52,swapT:0,angle:0,plan:null};
  if(current===0) {
    if(actionType==="swap") {
      e.nextWeapon=nextWeapon;e.swapT=Math.max(0,.52-actionAge);
      if(e.swapT>0) setStatus("보조 손으로 다음 손잡이를 찾는 중");
      else {weapon=nextWeapon;e.weapon=weapon;actionType="";}
    } else if(actionType==="fire") {
      const mini=weapon==="mini",interval=mini?.12:.95,life=mini?1.4:.78;
      e.recoil=Math.max(0,1-(actionAge%interval)/(mini?.1:.4))*(mini?.55:1);
      e.spin=mini?1:0;setStatus(mini?"미니건 연사":"대포의 반동");
      if(actionAge>=life) actionType="";
    }
    if(!actionType) setStatus("현재 무기 · "+(weapon==="mini"?"미니건":"대포"));
  } else if(actionType==="walk"){
    e.phase="chase";e.moving=true;setStatus("이동 자세");
    if(actionAge>2) actionType="";
  } else if(actionType) {
    const windup=a.kind==="imp"?.70:{slam:1.18,charge:.88,summon:1.30,leap:.60,sweep:.92}[actionType],strike=actionType==="charge"?.45:.34,recover=1.32;
    e.plan={type:actionType};
    if(a.throne && actionAge>=windup+strike){
      e.phase="recover";e.exposure="flank";e.phaseTime=1.45;e.t=1.4;
      setStatus("측면 개방 · 정지 장면 | 청록색 구역에서 보스를 향해 사격");
    } else if(actionAge<windup){e.phase="windup";e.phaseTime=windup;e.t=windup-actionAge;setStatus(attackNames[actionType]+" · 공격 준비");}
    else if(actionAge<windup+strike){e.phase="attack";e.phaseTime=strike;e.t=windup+strike-actionAge;setStatus(attackNames[actionType]+" · 공격");}
    else if(actionAge<windup+strike+recover){e.phase="recover";e.phaseTime=recover;e.t=windup+strike+recover-actionAge;e.exposure=current===3&&actionType==="slam"?"core":null;setStatus(e.exposure?"냉각 중 · 핵 노출":"회복 중");}
    else {actionType="";setStatus("대기 자세");}
  } else setStatus("대기 자세");
  return e;
}
function stage3D(T) {
  const r=new T.WebGLRenderer({canvas:ids("model"),antialias:true,alpha:true,powerPreference:"low-power"});
  r.setClearColor(0,0);r.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.04,60),cache=new Map();
  function lighting(sky,ground,ambient,directions){
    const rig=new T.Group();
    rig.add(new T.HemisphereLight(sky,ground,ambient));
    for(const [color,power,x,y,z] of directions){
      const lamp=new T.DirectionalLight(color,power);
      lamp.position.set(x,y,z);rig.add(lamp);
    }
    scene.add(rig);return rig;
  }
  const portraitLights=lighting(0xecf6ff,0x686873,1.36,[
    [0xfff8f3,2.78,-2,3.7,4.7],[0x9bdde6,1.95,3,3,-2.3],[0xd5e5ff,.86,2.3,.9,3.2]
  ]);
  const forgeLights=lighting(0xd4ddf3,0x574a67,1.2,[
    [0xffd9ad,2.8,-3,4,4],[0x858eff,2.65,3,3,-2.3],[0xf2ccb8,.47,1,-.5,3]
  ]);
  const stage=new T.Group();scene.add(stage);
  function disc(rad,height,y,color,metal=.35) {
    const m=new T.Mesh(new T.CylinderGeometry(rad,rad,height,64),new T.MeshStandardMaterial({color,metalness:metal,roughness:.7}));
    m.position.y=y;stage.add(m);
  }
  disc(1.40,.15,-.13,0x192b32);disc(1.36,.028,-.045,0x5a6662);disc(1.32,.036,-.018,0x344546);
  function ring(radius,width,color) {
    const m=new T.Mesh(new T.RingGeometry(radius-width,radius,80),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    m.rotation.x=-Math.PI/2;m.position.y=.003;stage.add(m);
  }
  ring(1.25,.009,0x6d8a89);ring(1.2,.006,0x63726b);
  const ticks=new T.InstancedMesh(new T.BoxGeometry(.012,.008,.065),new T.MeshBasicMaterial({color:0xb89e73}),32);
  const box=new T.Object3D();
  for(let i=0;i<32;i++){const v=i*Math.PI/16;box.position.set(Math.sin(v)*1.29,.006,Math.cos(v)*1.29);box.rotation.y=v;box.updateMatrix();ticks.setMatrixAt(i,box.matrix);}
  stage.add(ticks);
  const contact=document.createElement("canvas");contact.width=contact.height=128;
  const cg=contact.getContext("2d"),gradient=cg.createRadialGradient(64,64,1,64,64,64);
  gradient.addColorStop(0,"rgba(5,11,15,.85)");gradient.addColorStop(.5,"rgba(5,11,15,.62)");gradient.addColorStop(1,"rgba(5,11,15,0)");
  cg.fillStyle=gradient;cg.fillRect(0,0,128,128);
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.012;scene.add(shadow);
  const arc=new T.Mesh(new T.RingGeometry(1.55,1.87,80,1,1.36-Math.PI/2,2*Math.PI-2*1.36),new T.MeshBasicMaterial({color:0x59f6df,side:T.DoubleSide}));
  arc.rotation.x=-Math.PI/2;arc.position.y=.04;scene.add(arc);
  let model,aw=0,ah=0;
  const target=new T.Vector3(),gripCenters={};
  function select(a){
    if(model)model.group.visible=false;
    if(!cache.has(a)){
      const instance=a.kind==="hero"?createHero(T):createMonster(T,a.kind,a.throne);
      cache.set(a,instance);scene.add(instance.group);
      if(a.kind==="hero"){
        // Frame the two resting grips so recoil and the reaching hand move inside a steady shot.
        for(const [key,name] of [["mini","Minigun"],["cannon","Cannon"]]){
          instance.update({weapon:key,swapMax:.52,swapT:0},0,0);
          const gun=instance.group.getObjectByName(name);
          const rear=gun.getObjectByName("RearGrip").getWorldPosition(new T.Vector3());
          const front=gun.getObjectByName("FrontGrip").getWorldPosition(new T.Vector3());
          gripCenters[key]=rear.lerp(front,.5);
        }
        instance.update({weapon,swapMax:.52,swapT:0},0,0);
      }
    }
    model=cache.get(a);model.group.visible=true;
    portraitLights.visible=a.kind==="hero";forgeLights.visible=!portraitLights.visible;
    const ratio=a.radius;stage.scale.setScalar(ratio);shadow.scale.set(ratio*1.4,ratio*1.8,1);
  }
  function render(a,e,dt){
    const w=viewport.clientWidth,h=viewport.clientHeight;
    if(aw!==w||ah!==h){aw=w;ah=h;r.setPixelRatio(Math.min(window.devicePixelRatio||1,1.4));r.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();}
    const fit=Math.max(a.height*2.64,a.radius*3.18,a.radius*3.6/camera.aspect);
    let dist=fit;
    if(portrait){
      target.set(0,1.75,.07);dist=fit*.205;
    }else if(zoom&&current===0){
      const raised=shoulderWeight(e);
      target.lerpVectors(gripCenters.mini,gripCenters.cannon,raised);target.y+=-.07+raised*.12;target.z+=.07;
      dist=Math.max(1.75,1.86/camera.aspect);
    }else{
      target.set(0,a.height*(zoom?.58:current===0||a.kind==="boss"?.5:.43),current===0?.10:.04);
      dist=fit*(zoom?.55:current===0?.91:a.kind==="boss"?.82:1);
    }
    camera.position.set(Math.sin(angle)*Math.cos(pitch)*dist,Math.sin(pitch)*dist,Math.cos(angle)*Math.cos(pitch)*dist).add(target);
    arc.visible=e.exposure==="flank";
    camera.lookAt(target);model.update(e,arc.visible?0:dt,arc.visible?1.4:time);r.render(scene,camera);
  }
  return {select,render};
}
function flatView(){
  const old=ids("model"),canvas=document.createElement("canvas");canvas.id="model";old.replaceWith(canvas);
  const g=canvas.getContext("2d"),sprites={};ids("mode").textContent="회전 모형";
  for(const a of actors){const key=a.file??a.kind;const im=new Image();im.onload=()=>{stale=true};im.src="./assets/light-"+key+".webp";sprites[key]=im;}
  return (a,e)=>{
    const w=viewport.clientWidth,h=viewport.clientHeight;const px=Math.min(1.5,devicePixelRatio||1);
    if(canvas.width!==Math.round(w*px)||canvas.height!==Math.round(h*px)){canvas.width=Math.round(w*px);canvas.height=Math.round(h*px);}
    g.setTransform(px,0,0,px,0,0);g.clearRect(0,0,w,h);
    const gripView=zoom&&current===0;
    const boss=a.kind==="boss";
    const span=(boss?Math.min(w*1.36,h*(a.throne?1.29:1.42)):Math.min(w*.87,h*1.1))*(gripView?2.15:zoom?1.55:1);
    const floorY=gripView?h*.45+span*(.22+.20*shoulderWeight(e)):h*(zoom?1.01:.78);
    g.beginPath();g.ellipse(w/2,floorY,span*(boss?.26:.37),span*(boss?.075:.10),0,0,Math.PI*2);g.fillStyle="#27393c";g.fill();g.strokeStyle="#789088";g.stroke();
    let row=0;
    if(current===0) row=e.swapT>0 ? heroSwapRow(weapon,e.swapT,e.swapMax) : (weapon==="cannon"?8:0)+(e.recoil>.12?5:0);
    else if(a.kind==="boss")row=bossSpriteRow(e,time);
    else if(e.phase==="chase")row=1+Math.floor(time*8)%4;
    else if(e.phase==="windup")row=5;
    else if(e.phase==="attack")row=6;
    else if(e.phase==="recover")row=7;
    if(a.throne && e.exposure==="flank"){
      g.save();g.translate(w/2,floorY);g.scale(1,.27);g.beginPath();
      g.arc(0,0,span*.36,1.36-angle+Math.PI/2,2*Math.PI-1.36-angle+Math.PI/2);
      g.strokeStyle="#59f6df";g.lineWidth=6;g.stroke();g.restore();
    }
    const img=sprites[a.file??a.kind];const col=((Math.round(-angle*4/Math.PI)%8)+8)%8;
    const anchor=current===0?heroSpriteAnchor(row):a.anchor??(current===1?.55:.68);
    if(img?.complete&&img.naturalWidth>0)g.drawImage(img,col*a.cell,row*a.cell,a.cell,a.cell,(w-span)/2,floorY-span*anchor,span,span);
  };
}
function rotate(value){angle+=value;stale=true;}
tabs.forEach((t,i)=>{t.addEventListener("click",()=>selectActor(Number(t.dataset.i)));t.addEventListener("keydown",e=>{
  if(!["ArrowLeft","ArrowRight"].includes(e.key))return;e.preventDefault();const j=(i+(e.key==="ArrowRight"?1:-1)+tabs.length)%tabs.length;
  selectActor(Number(tabs[j].dataset.i));tabs[j].focus();
});});
function toggleView(face){
  if(current!==0){zoom=!zoom;updateZoom();return;}
  if(!zoom&&!portrait){fullAngle=angle;fullPitch=pitch;}
  const closing=face?portrait:zoom;
  portrait=face&&!closing;zoom=!face&&!closing;
  if(closing){angle=fullAngle;pitch=fullPitch;}
  else if(portrait){angle=.31;pitch=.06;}
  else if(current===0){angle=.14;pitch=.40;}
  updateZoom();
}
ids("zoom").onclick=()=>toggleView(false);
ids("portrait").onclick=()=>toggleView(true);
ids("counter").onclick=()=>rotate(-.45);ids("clockwise").onclick=()=>rotate(.45);ids("action").onclick=()=>startAction();ids("secondary").onclick=()=>startAction(true);
viewport.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();rotate(e.key==="ArrowLeft"?-.20:.20);}});
viewport.addEventListener("pointerdown",e=>{if(e.button!==0)return;viewport.focus();viewport.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};});
viewport.addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id)return;rotate((drag.x-e.clientX)*.012);pitch=Math.min(.72,Math.max(.04,pitch+(e.clientY-drag.y)*.006));drag.x=e.clientX;drag.y=e.clientY;});
viewport.addEventListener("lostpointercapture",()=>{drag=null;});viewport.addEventListener("pointerup",()=>{drag=null;});
new ResizeObserver(()=>{stale=true;}).observe(viewport);
pref.addEventListener("change",()=>{stale=true;});
selectActor(heroView?0:requestedView==="imp"?5:requestedView==="king"?4:["beast","boss"].includes(requestedView)?3:1);
try{renderer=stage3D(await import("./vendor/three.module.min.js"));renderer.select(actors[current]);
  ids("model").addEventListener("webglcontextlost",e=>{
    e.preventDefault();renderer=null;drawSprite=flatView();
    if(portrait){portrait=false;angle=fullAngle;pitch=fullPitch;}
    updateZoom();
  },{once:true});
}catch{drawSprite=flatView();updateZoom();}
function frame(t){
  requestAnimationFrame(frame);
  if(document.hidden){lastTime=0;return;}
  if(lastTime && t-lastTime<1000/36 && !stale) return;
  const dt=lastTime?Math.min(.095,(t-lastTime)/1000):1/60;lastTime=t;
  if(pref.matches&&!actionType&&!stale)return;
  time+=dt;
  const e=pose(dt),a=actors[current];
  if(renderer)renderer.render(a,e,dt);else drawSprite?.(a,e);
  stale=false;
}
requestAnimationFrame(frame);

// Painted orthographic arena for devices without WebGL. Sprite sheets are baked
// from the same rigs as the real-time scene; all combat still uses ForgeGame.
import { frameForStage, descentStage } from "./descent.js";
import { createFlowBackplates } from "./lava-light.js";
import { arenaLayout } from "./arena-layout.js";
import { portalFace } from "./portal.js";
import { prisonAt, prisonEscape, prisonFrames, prisonSpriteFrame } from "./prison-cells.js";
import { lightMuzzles } from "./assets/light-muzzles.js";
import { heroReunionRows, heroSpriteAnchor, heroSwapRow } from "./hero-sprites.js";
import {bossSheets,bossSpriteRow} from './boss-frames.js';
import { recordMuzzle, tracerSegment } from "./tracers.js";
import { reunion, rescueCameraMix } from "./rescue-story.js";

const TAU = Math.PI * 2;
const DEPTH = .60;
const ELEVATION = .80;
const HERO_SCALE = 1.30;
const sheets = {
  hero: { file: 'hero', cell: 112, span: 2.85, anchor: .68 },
  hound: { file: 'hound', cell: 96, span: 3.0, anchor: .55 },
  imp: {file:'imp',cell:112,span:3.15,anchor:.64,scale:1.12},
  guard: { file: 'guard', cell: 112, span: 3.35, anchor: .68 },
  ...bossSheets,
};
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

function poly(ctx, points, fill, line, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (line) { ctx.lineWidth = width; ctx.strokeStyle = line; ctx.stroke(); }
}
function oval(c, x, y, rx, ry, color, line, thickness = 1) {
  if (rx <= 0 || ry <= 0) return;
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU);
  if (color) { c.fillStyle = color; c.fill(); }
  if (line) { c.strokeStyle = line; c.lineWidth = thickness; c.stroke(); }
}
function stroke(c, a, b, color, width) {
  c.beginPath(); c.moveTo(a[0],a[1]); c.lineTo(b[0],b[1]);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function glow(c, x, y, r, inner, outer) {
  const light = c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,inner); light.addColorStop(1,outer);
  c.fillStyle = light; c.fillRect(x-r,y-r,2*r,2*r);
}
function phaseRow(e,time) {
  const walkFrame = Math.floor((time + (e.id || 0)*.13) * 8) % 4;
  if (!e.kind) {
    if(e.reunionReach>0) return heroReunionRows[Math.round(e.reunionReach*2)];
    const base = e.weapon === 'cannon' ? 8 : 0;
    if (e.swapT > 0) return heroSwapRow(e.weapon,e.swapT,e.swapMax);
    if (e.dashT > 0) return base + 6;
    if (e.recoil > .13) return base + 5;
    return base + (e.moving ? 1+walkFrame : 0);
  }
  if (e.kind === 'boss') return bossSpriteRow(e,time);
  if (e.phase === 'windup') return 5;
  if (e.phase === 'attack') return 6;
  if (e.phase === 'recover') return 7;
  return e.phase === 'chase' && e.moving ? 1 + walkFrame : 0;
}

function spriteDirection(angle) {
  return ((Math.round(angle/TAU*8)%8)+8)%8;
}

function spriteMuzzle(hero,time) {
  const [x,y,z]=lightMuzzles[phaseRow(hero,time)];
  const angle=spriteDirection(hero.angle)*TAU/8, c=Math.cos(angle), s=Math.sin(angle);
  return {x:hero.x+HERO_SCALE*(c*x+s*z), y:HERO_SCALE*y, z:hero.z+HERO_SCALE*(-s*x+c*z)};
}

export function createLight(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx) throw new Error('2D 화면을 열 수 없습니다.');
  const back=document.createElement('canvas'), bg=back.getContext('2d');
  const sprites={};
  const tracerPaths=new WeakMap();
  for(const [key,sheet] of Object.entries(sheets)){
    const image=new Image();
    image.src=new URL('./assets/light-'+sheet.file+'.webp',import.meta.url).href;
    sprites[key]=image;
  }
  let view={w:0,h:0,s:1,cx:0,cy:0}, lastWave=0, previousTime=0;
  let fx=[], clock=0, shake=0;
  let backgroundDirty=true, currentStage;
  const backplates=new Map();
  const drawLavaFlow=createFlowBackplates();
  const cellSheets=new Map();
  function drawCell(cell,time,escape,reduced){
    if(!cellSheets.has(cell.key)){
      const image=new Image();
      image.src=new URL("./assets/light-prison-"+cell.key+".webp",import.meta.url).href;
      cellSheets.set(cell.key,image);
    }
    const image=cellSheets.get(cell.key);
    if(!image.naturalWidth)return;
    const f=prisonFrames, frame=prisonSpriteFrame(cell,time,escape,reduced), size=image.naturalWidth/f.columns;
    const position=project(cell.x,cell.z),span=f.span*view.s;
    ctx.drawImage(image,(frame%f.columns)*size,Math.floor(frame/f.columns)*size,size,size,
      position.x-span/2,position.y-span*f.horizon,span,span);
  }
  function backplate(stage){
    if(!backplates.has(stage.key)){
      const image=new Image();
      image.onload=()=>{if(currentStage===stage)backgroundDirty=true;};
      image.src=new URL("./assets/light-room-"+stage.key+".webp",import.meta.url).href;
      backplates.set(stage.key,image);
    }
    return backplates.get(stage.key);
  }
  function paintBackground(stage){
    const plate=backplate(stage);
    bg.fillStyle="#"+stage.sky.toString(16).padStart(6,"0");
    bg.fillRect(0,0,view.w,view.h);
    if(plate.naturalWidth){
      const backplateFrame=frameForStage(stage);
      const w=backplateFrame.width*view.s, h=backplateFrame.height*view.s;
      bg.drawImage(plate,view.cx-w*.5,view.cy-h*backplateFrame.horizon,w,h);
    }else{
      // Show the actual playable silhouette even during image decode or on a failed request.
      const layout=arenaLayout(stage.wave);
      bg.beginPath();
      for(const loop of [layout.outline,...layout.holes]){
        loop.forEach(([x,z],i)=>{
          const p=project(x,z);
          if(i)bg.lineTo(p.x,p.y);else bg.moveTo(p.x,p.y);
        });
        bg.closePath();
      }
      bg.fillStyle="#454c49";bg.fill("evenodd");
      bg.lineWidth=Math.max(1,.085*view.s);bg.strokeStyle="#9b9075";bg.stroke();
    }
  }
  backplate(descentStage(1));
  function resize(){
    const rect=canvas.getBoundingClientRect();
    if(rect.width<2 || rect.height<2)return;
    const ratio=Math.min(1.5,globalThis.devicePixelRatio||1);
    const w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);
    const throne=currentStage?.key==="throne";
    if(w===view.w&&h===view.h&&throne===view.throne)return;
    canvas.width=back.width=w;canvas.height=back.height=h;
    view={w,h,throne,s:throne?Math.min(w/34,h/22.7):Math.min(w/27.55,h/12.75),cx:w*.5,cy:h*(throne?.68:.567)};
    backgroundDirty=true;
  }
  function project(x,z,y=0){return {x:view.cx+x*view.s,y:view.cy+(z*DEPTH-y*ELEVATION)*view.s};}
  function pick(cx,cy,height=0){
    resize();const r=canvas.getBoundingClientRect();
    return {x:(((cx-r.left)*view.w/(r.width||1))-view.cx)/view.s,z:(((cy-r.top)*view.h/(r.height||1))-view.cy+height*ELEVATION*view.s)/(view.s*DEPTH)};
  }
  function drawForecast(enemy,progress,isActive=false){
    const plan=enemy.plan;
    if(!plan)return;
    const danger=plan.danger;
    const saturated=isActive?'#ffe5a9':danger?'#ff5967':'#ffb287';
    const fill=isActive?'#ff7a5633':danger?'rgba(247,29,61,'+(.29+.10*progress)+')':'rgba(253,104,74,'+(.08+.09*progress)+')';
    const transform=(side,forward)=>{
      const x=plan.x+side*Math.cos(plan.angle)+forward*Math.sin(plan.angle);
      const z=plan.z-side*Math.sin(plan.angle)+forward*Math.cos(plan.angle);
      const p=project(x,z);return [p.x,p.y];
    };
    let pts=[];
    if(plan.type==='leap'||plan.type==='charge'){
      const r=Math.max(plan.width,(enemy.radius || 0)+.7), len=plan.length;
      // The player center is in danger anywhere inside the swept capsule,
      // including the round cap beyond the final footfall.
      for(let i=0;i<=14;i++){
        const angle=-Math.PI/2 + Math.PI*i/14;
        pts.push(transform(Math.sin(angle)*r,len+Math.cos(angle)*r));
      }
      for(let i=0;i<=14;i++){
        const angle=Math.PI/2+Math.PI*i/14;
        pts.push(transform(Math.sin(angle)*r,Math.cos(angle)*r));
      }
      poly(ctx,pts,fill,saturated,Math.max(1.25,view.s*(danger?.088:.034)));
      for(let f=.8;f<len;f+=1.1){
        const tip=transform(0,f),rear=transform(0,f-.26);
        if(danger){
          stroke(ctx,transform(-r*.33,f-.35),tip,'#ffd2b4',Math.max(1.3,view.s*.055));
          stroke(ctx,tip,transform(r*.33,f-.35),'#ffd2b4',Math.max(1.3,view.s*.055));
        }else stroke(ctx,tip,rear,'#ffd5ad',Math.max(.95,view.s*.032));
      }
    }else if(plan.innerRadius){
      const p=project(plan.x,plan.z),outer=view.s*plan.radius,inner=view.s*plan.innerRadius;
      ctx.beginPath();
      for(const r of [outer,inner]){
        ctx.moveTo(p.x+r,p.y);ctx.ellipse(p.x,p.y,r,r*DEPTH,0,0,TAU);
      }
      ctx.fillStyle=fill;ctx.fill("evenodd");ctx.strokeStyle=saturated;ctx.lineWidth=Math.max(1.5,view.s*.088);ctx.stroke();
      const front=inner+(outer-inner)*progress;
      oval(ctx,p.x,p.y,front,front*DEPTH,null,'#ffd7a185',1.3);
    }else if(plan.type==='sweep'){
      const at=project(plan.x,plan.z);pts=[[at.x,at.y]];
      for(let i=0;i<=22;i++){
        const a=-plan.arc+2*plan.arc*i/22;
        pts.push(transform(Math.sin(a)*plan.radius,Math.cos(a)*plan.radius));
      }
      poly(ctx,pts,fill,saturated,Math.max(1.25,view.s*(danger?.088:.034)));
    }else{
      const p=project(plan.x,plan.z),r=view.s*plan.radius;
      const color=plan.type==='summon'&&!danger?'#d69df7':saturated;
      for(const site of plan.summons??[]){
        const q=project(site.x,site.z),rr=view.s*(site.kind==="guard"?.9:.60);
        oval(ctx,q.x,q.y,rr,rr*DEPTH,"#c827493e",saturated,Math.max(1.8,view.s*.06));
        stroke(ctx,[q.x-rr*.4,q.y],[q.x+rr*.4,q.y],"#ffd5a9",1.5);
      }
      ctx.setLineDash(plan.type==='summon'?[7,5]:[]);
      oval(ctx,p.x,p.y,r,r*DEPTH,fill,color,Math.max(1.25,view.s*(danger?.088:.037)));
      ctx.setLineDash([]);
      if(progress>0)oval(ctx,p.x,p.y,r*progress,r*progress*DEPTH,null,'#ffd7a185',1.3);
    }
  }
  function drawActor(e,time,settings){
    const s=view.s,kind=e.kind||'hero',hero=kind==='hero';
    const pos=project(e.x,e.z),xx=pos.x,yy=pos.y,dd=e.phase==='dead'?clamp(1-e.deathT/.72,0,1):1;
    if(!dd)return;
    const rad=e.radius || .43;
    oval(ctx,xx,yy,s*(rad+.15)*1.2,s*(rad+.12)*.40,'rgba(5,9,17,'+(.48*dd)+')');
    if(hero && e.reunionReach===undefined){
      oval(ctx,xx,yy+.01*s,.55*s,.55*s*DEPTH,null,'#83e0d7ac',Math.max(.9,s*.035));
    }
    const sheetKey=e.throne?'king':kind, sheet=sheets[sheetKey], image=sprites[sheetKey], cell=sheet.cell;
    const row=phaseRow(e,time);
    const col=spriteDirection(e.angle), size=sheet.span*s*(hero?HERO_SCALE:sheet.scale??1);
    ctx.save();ctx.globalAlpha=dd;
    if(e.phase==='dead'){ctx.translate(0,yy*(1-dd));ctx.scale(1,dd);}
    if(image?.complete && image.naturalWidth>0){
      const anchor=hero?heroSpriteAnchor(row):sheet.anchor;
      ctx.drawImage(image, col*cell, row*cell,cell,cell, xx-size/2,yy-size*anchor,size,size);
    }else{
      // Short local silhouette while a sprite sheet decodes on a slow device.
      const h=(hero?1.87:kind==='boss'?3.55:kind==='guard'?2.2:1.1)*s*.8,w=(hero?.4:rad*1.48)*s;
      const body=hero?'#dfcba8':kind==='boss'?'#996553':kind==='guard'?'#8ea4aa':kind==='imp'?'#f2973f':'#a16c80';
      poly(ctx,[[xx-w*.3,yy],[xx-w*.7,yy-h*.48],[xx-w*.9,yy-h*.72],[xx,yy-h],[xx+w*.72,yy-h*.65],[xx+w*.40,yy]],body,'#18232a',.9);
      const end=hero?spriteMuzzle(e,time):{x:e.x+Math.sin(e.angle)*.5,z:e.z+Math.cos(e.angle)*.5,y:.65};
      const tip=project(end.x,end.z,end.y);
      stroke(ctx,[xx,yy-h*.56],[tip.x,tip.y],hero?'#94d4c8':'#f8a87a',s*.09);
      if(hero)oval(ctx,xx,yy-h*.93,w*.39,w*.42,'#3178c9');
    }
    ctx.restore();
    if(dd<1)return;
    if(e.phase==="awaken"){
      const q=project(e.x,e.z,1.60);
      oval(ctx,q.x,q.y,s*1.76,s*1.88,"#9fa8ff21","#c4caff",Math.max(2,s*.075));
      oval(ctx,xx,yy,s*1.80,s*1.8*DEPTH,null,"#a2baff",Math.max(1.4,s*.056));
    }
    if(kind==='boss' && e.exposure){
      const flank=e.exposure==='flank',direction=flank?-.58:.70;
      const at=project(e.x+Math.sin(e.angle)*direction,e.z+Math.cos(e.angle)*direction,e.throne?(flank?2.45:2.66):(flank?1.94:2.06));
      const size=Math.max(5,s*.17),color=flank?'#adf6ed':'#ffe59b';
      poly(ctx,[[at.x,at.y-size],[at.x+size,at.y],[at.x,at.y+size],[at.x-size,at.y]],'#1c2b34',color,2);
      stroke(ctx,[at.x-size*.48,at.y],[at.x+size*.48,at.y],color,1.5);
      stroke(ctx,[at.x,at.y-size*.48],[at.x,at.y+size*.48],color,1.5);
    }
    if(!hero && e.hp<e.maxHp && e.kind!=='boss'){
      const p=project(e.x,e.z,e.kind==='guard'?2.44:e.kind==='imp'?2.18:1.47),width=s*(e.kind==='guard'?1.03:.78);
      ctx.fillStyle='#10161eef';ctx.fillRect(p.x-width*.5,p.y,width,Math.max(3,s*.073));
      ctx.fillStyle=e.kind==='guard'?'#efaf79':'#dc8499';ctx.fillRect(p.x-width*.5+1,p.y+1,Math.max(0,(width-2)*e.hp/e.maxHp),Math.max(1,s*.073-2));
    }
    if(settings.flash!==false && e.hitT>.10){
      const p=project(e.x,e.z,hero?.95:kind==='boss'?1.60:.78);
      glow(ctx,p.x,p.y,s*(hero?.32:.29),'#ffeac344','#ffbd7c00');
    }
  }
  function addFx(events,game,time){
    for(const ev of events){
      if(!Number.isFinite(ev.x)||!Number.isFinite(ev.z))continue;
      if(ev.type==='playerHit')shake=Math.max(shake,.18);
      if(ev.type==='explode')shake=Math.max(shake,.095);
      if(ev.type==='explode'||ev.type==='playerHit'||ev.type==='dash'||ev.type==='spawn'||ev.type==='kill'||ev.type==='hit'||ev.type==='shot'||ev.type==='proc'||ev.type==='exposure'||ev.type==='snare'||ev.type==='bossHeal'){
        const max=ev.type==='snare'||ev.type==='bossHeal'?.95:ev.type==='proc'||ev.type==='exposure'?.50:ev.type==='hit'||ev.type==='playerHit'?.46:ev.type==='shot'?.085:ev.type==='spawn'?.37:.4;
        const muzzle=ev.type==='shot'?spriteMuzzle(game.p,time):null;
        if(muzzle)recordMuzzle(tracerPaths,game.shots||[],ev,muzzle);
        fx.push({ev,t:0,max,muzzle});
      }
    }
    if(fx.length>72)fx.splice(0,fx.length-72);
  }
  function drawCue(text,color,at,scale){
    ctx.font='bold '+Math.max(12,scale*.34)+'px system-ui, sans-serif';
    ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#14202b';
    ctx.strokeText(text,at.x,at.y);ctx.fillStyle=color;ctx.fillText(text,at.x,at.y);
  }
  function drawFx(item,settings){
    const {ev,t,max}=item,n=t/max,p=project(ev.x,ev.z),s=view.s;
    ctx.save();ctx.globalAlpha=1-n;
    if(ev.type==='proc'){
      const ink={pierce:'#81eaf8',chain:'#ffbd5c',shield:'#a799ff',recovery:'#9ff5b8'}[ev.kind];
      if(ev.kind==='pierce'||ev.kind==='chain'){
        const from=project(ev.fromX,ev.fromZ,.90),to=project(ev.x,ev.z,.90);
        if(ev.kind==='chain'){
          const bend=[(from.x+to.x)*.5,(from.y+to.y)*.5-s*.25];
          stroke(ctx,[from.x,from.y],bend,ink,2.4);
          stroke(ctx,bend,[to.x,to.y],ink,2.4);
        }else{
          stroke(ctx,[from.x,from.y],[to.x,to.y],ink,2);
          const radius=Math.max(3,s*.10);
          poly(ctx,[[to.x-radius,to.y],[to.x,to.y-radius],[to.x+radius,to.y],[to.x,to.y+radius]],null,ink,1.6);
        }
      }else{
        const rising=settings.motion===false?0:n*.52;
        const at=project(ev.x,ev.z,1.02+rising);
        if(ev.kind==='shield')oval(ctx,at.x,at.y,s*.68,s*.52,null,ink,2.2);
        else{
          const size=s*.17;
          stroke(ctx,[at.x-size,at.y],[at.x+size,at.y],ink,2.4);
          stroke(ctx,[at.x,at.y-size],[at.x,at.y+size],ink,2.4);
        }
      }
      const text={pierce:'관통',chain:'연쇄',shield:'흡수',recovery:'+'+ev.amount}[ev.kind];
      drawCue(text,ink,project(ev.x,ev.z,ev.kind==='recovery'?2.23:1.68),s);
    }else if(ev.type==='bossHeal'||ev.type==='snare'){
      const healed=ev.type==='bossHeal';
      drawCue(healed?(ev.amount?'+'+ev.amount+' 재생':'재생 소진'):'갈퀴 감속',healed?'#9cf6b6':'#ffbd6b',project(ev.x,ev.z,healed?3.62:2.05),s);
    }else if(ev.type==='exposure'){
      const core=ev.kind==='core';
      drawCue(core?'핵 노출':'측면 개방',core?'#ffe59b':'#adf6ed',project(ev.x,ev.z,3.55),s);
    }else if(ev.type==='hit'||ev.type==='playerHit'){
      const hpLoss=ev.type==='playerHit', label=ev.weak?'◆ '+ev.damage:ev.blocked?'◇ '+ev.damage:String((hpLoss?'−':'')+ev.damage);
      const h=hpLoss?1.7:ev.kind==='boss'?2.9:ev.kind==='guard'?2.1:1.16;
      const up=project(ev.x,ev.z,h+n*.55);
      ctx.font='bold '+Math.max(10,s*(hpLoss?.32:.285))+'px system-ui, sans-serif';
      ctx.textAlign='center';ctx.lineWidth=2.5;ctx.strokeStyle='#17212a';ctx.strokeText(label,up.x,up.y);
      ctx.fillStyle=hpLoss?'#ff9b85':ev.weak?'#ffd680':ev.blocked?'#a4bac5':'#fff1cb';ctx.fillText(label,up.x,up.y);
    }else if(ev.type==='shot'){
      if(settings.flash===false){ctx.restore();return;}
      const p=project(item.muzzle.x,item.muzzle.z,item.muzzle.y);
      glow(ctx,p.x,p.y,s*(ev.weapon==='cannon'?.5:.28),'#ffecbddd','#ffa44b00');
    }else if(ev.type==='explode'||ev.type==='spawn'||ev.type==='dash'){
      const color=ev.type==='explode'?'#ffbb75':ev.type==='dash'?'#83eee2':'#fca985';
      const r=s*(ev.radius||.68)*(.16+Math.sin(n*Math.PI*.5)*.84);
      oval(ctx,p.x,p.y,r,r*DEPTH,settings.flash!==false && ev.type==='explode'?'#e699521e':null,color,Math.max(1,(1-n)*s*.07));
      if(ev.type==='explode' && settings.flash!==false){
        const pp=project(ev.x,ev.z,.55);glow(ctx,pp.x,pp.y,s*(.26+.44*n),'#ffdb9d88','#e26a2200');
      }
    }else if(ev.type==='kill'){
      for(let j=0;j<5;j++){
        const a=ev.id*.48+j*TAU/5, v=project(ev.x+Math.sin(a)*n*.6,ev.z+Math.cos(a)*n*.6,.4+.42*Math.sin(n*Math.PI));
        ctx.fillStyle='#e8ad66';ctx.fillRect(v.x,v.y,s*.053,s*.053);
      }
    }
    ctx.restore();
  }
  function drawShot(shot,path) {
    const cannon=shot.weapon==='cannon',s=view.s;
    const head=project(path.head.x,path.head.z,path.head.y);
    const rear=project(path.tail.x,path.tail.z,path.tail.y);
    ctx.lineCap='round';
    stroke(ctx,[rear.x,rear.y],[head.x,head.y],cannon?'#df7e45':'#4cbcb4',Math.max(1.8,s*(cannon?.15:.076)));
    stroke(ctx,[rear.x,rear.y],[head.x,head.y],cannon?'#fff1c5':'#cafbf2',Math.max(1,s*(cannon?.055:.029)));
    if(cannon)oval(ctx,head.x,head.y,s*.11,s*.094,'#ffcd80');
  }
  function render(game,dt=0,settings={},events=[]) {
    resize();
    if(!view.w || !game?.p)return;
    if(game.elapsed<previousTime||game.wave!==lastWave){fx=[];shake=0;lastWave=game.wave;}
    previousTime=game.elapsed;
    const stage=descentStage(game.wave);
    if(stage!==currentStage){
      currentStage=stage;resize();backgroundDirty=true;cellSheets.clear();
      if(game.wave>0 && game.wave<5)backplate(descentStage(game.wave+1));
    }
    if(backgroundDirty){paintBackground(stage);backgroundDirty=false;}
    const active=game.state==='playing', rescue=game.state==='victory' ? game.rescue : null;
    const delta=active||rescue?Math.min(.2,Math.max(0,dt)):0;
    const time=(game.elapsed||0)+(rescue?.elapsed||0);clock+=delta;
    addFx(events||[],game,time);
    ctx.clearRect(0,0,view.w,view.h);ctx.save();
    if(rescue){
      const mix=rescueCameraMix(rescue.elapsed,settings.motion===false);
      const spot=project(reunion.focus.x,reunion.focus.z,reunion.focus.y);
      const zoom=1+(clamp(view.h/(6.1*view.s),1.75,3.5)-1)*mix;
      ctx.translate(spot.x+(view.w*.5-spot.x)*mix,spot.y+(view.h*.50-spot.y)*mix);
      ctx.scale(zoom,zoom);ctx.translate(-spot.x,-spot.y);
    }
    if(active && settings.shake!==false && settings.motion!==false && shake>0){
      ctx.translate(Math.sin(clock*86)*shake*view.s*.22,Math.cos(clock*102)*shake*view.s*.15);
    }
    shake=Math.max(0,shake-delta);
    ctx.drawImage(back,0,0);
    if(settings.motion!==false&&settings.reduceMotion!==true&&settings.reducedMotion!==true)drawLavaFlow(ctx,stage,view,clock);
    if(settings.motion!==false){
      ctx.fillStyle="#"+stage.dust.toString(16);
      for(let k=0;k<18;k++){
        const x=(k*4771.13)%view.w;
        const y=((k*313.56-clock*(6+k%5))%(view.h*.95)+view.h*.95)%(view.h*.95);
        const alpha=.18+.25*(.5+.5*Math.sin(k+clock));
        ctx.globalAlpha=alpha;ctx.fillRect(x+Math.sin(k+clock*.5)*4,y,1.3,1.9);
      }
      ctx.globalAlpha=1;
    }
    for(const e of game.enemies)if(e.phase==='windup'||e.phase==='attack'){
      drawForecast(e,clamp(1-e.t/(e.phaseTime||1),0,1),e.phase==='attack');
    }
    if(game.portal){
      const at=project(game.portal.x,game.portal.z,1.75),s=view.s;
      const rx=1.25*s,ry=1.75*ELEVATION*s;
      ctx.drawImage(portalFace(descentStage(game.wave+1).gate),at.x-rx,at.y-ry,2*rx,2*ry);
      oval(ctx,at.x,at.y,rx,ry,null,'#abfff1',Math.max(2,.10*s));
    }
    // Nearer bodies cover muzzle flashes and projectiles fired away from the camera.
    const cast=rescue && rescue.elapsed>.38 ? [] : game.enemies;
    const layers=[...cast,rescue?.actor??game.p].map(actor=>({z:actor.z,actor}));
    if(!game.training)for(const cell of prisonAt(game.wave))layers.push({z:cell.z+.47,cell});
    for(const shot of (rescue ? [] : game.shots||[])){
      const cannon=shot.weapon==='cannon';
      const path=tracerSegment(shot,tracerPaths.get(shot),cannon?.46:.75,cannon?.91:.88);
      layers.push({z:(path.head.z+path.tail.z)*.5,shot,path});
    }
    for(const item of fx)if(item.muzzle)layers.push({z:item.muzzle.z,flash:item});
    layers.sort((a,b)=>a.z-b.z);
    for(const layer of layers){
      if(layer.cell)drawCell(layer.cell,game.elapsed,prisonEscape(game),settings.motion===false);
      else if(layer.actor)drawActor(layer.actor,time,settings);
      else if(layer.shot)drawShot(layer.shot,layer.path);
      else drawFx(layer.flash,settings);
    }
    for(const item of fx){
      if(!item.muzzle)drawFx(item,settings);
      item.t+=delta;
    }
    fx=fx.filter(item=>item.t<item.max);ctx.restore();
  }
  return {render,pick,project,dispose(){fx=[];back.width=back.height=1;}};
}

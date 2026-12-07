// Painted orthographic arena for devices without WebGL. Sprite sheets are baked
// from the same rigs as the real-time scene; all combat still uses ForgeGame.
import { backplateFrame, descentStage } from "./descent.js";
import { portalFace } from "./portal.js";
import { lightMuzzles } from "./assets/light-muzzles.js";
import { recordMuzzle, tracerSegment } from "./tracers.js";

const TAU = Math.PI * 2;
const DEPTH = .60;
const ELEVATION = .80;
const HERO_SCALE = 1.30;
const sheets = {
  hero: { file: 'hero', cell: 112, span: 2.85, anchor: .68 },
  hound: { file: 'hound', cell: 96, span: 3.0, anchor: .55 },
  guard: { file: 'guard', cell: 112, span: 3.35, anchor: .68 },
  boss: { file: 'boss', cell: 144, span: 5.6, anchor: .69 },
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
function scenery(c, v) {
  const {w,h,s,cx,cy} = v;
  const floor = (x,z,y=0) => [cx+x*s,cy+(z*DEPTH-y*ELEVATION)*s];
  function plate(points, fill, edge, width) {
    poly(c,points.map(([x,z,y])=>floor(x,z,y)),fill,edge,width);
  }
  function segment(x,z,y,u,vv,yy,color,width) {
    stroke(c,floor(x,z,y),floor(u,vv,yy),color,width);
  }
  const bg=c.createLinearGradient(0,0,0,h);
  bg.addColorStop(0,'#132c39'); bg.addColorStop(.52,'#162327'); bg.addColorStop(1,'#070e18');
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  glow(c,cx,cy-5.7*s,5.4*s,'#7b453257','#572c1700');
  for(let i=-5;i<=5;i++){
    const x=i*3.45, level=i%2?3.55:2.7;
    plate([[x-.54,-9.8],[x+.54,-9.8],[x+.35,-9.8,level],[x-.28,-9.8,level]],'#142028','#2e4147',1);
    segment(x-.28,-9.8,level,x+.3,-9.8,.12,'#263842',Math.max(2,s*.08));
    for(const offset of [-.73,-.60]) segment(x+offset,-9.65,0,x+offset,-9.65,level+.5,'#34474a',s*.065);
  }
  for(const z of [-8.72,-8.52]){
    segment(-14,z,.38,14,z,.38,'#101820',s*.19);
    segment(-14,z,.44,14,z,.44,'#576065',s*.044);
  }
  // Independent cooling gutters run beneath each suspended edge of the floor.
  plate([[-12.12,-8.2],[12.12,-8.2],[12.12,8.38],[-12.12,8.38]],'#151e25','#05080f',3);
  plate([[-12.35,8.15],[12.35,8.15],[12.35,8.70],[-12.35,8.70]],'#141b22','#4e5353',1);
  for (const x of [-12.50,12.50]) {
    plate([[x-.18,-8.3],[x+.18,-8.3],[x+.18,8.5],[x-.18,8.5]],'#18383a','#294c52',1);
    segment(x,-8.35,.018,x,8.35,.018,'#5baba04d',s*.045);
    for(let z=-8;z<8;z+=1.15) segment(x-.20,z,0,x+.20,z,0,'#755e52',s*.06);
  }
  const bed=c.createLinearGradient(0,cy-5*s,0,cy+5*s);
  bed.addColorStop(0,'#313b46');bed.addColorStop(.43,'#34434e');bed.addColorStop(1,'#374450');
  plate([[-12,-8],[12,-8],[12,8],[-12,8]],bed);
  let seed=97531;
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  for(let j=0;j<8;j++)for(let i=0;i<10;i++){
    const x=-12+i*2.4,z=-8+j*2, gap=.025;
    const brightness=~~(random()*15);
    plate([[x+gap,z+gap],[x+2.4-gap,z+gap],[x+2.4-gap,z+2-gap],[x+gap,z+2-gap]],
      'rgba(106,150,162,'+(.023+brightness*.003)+')','#25333b',s*.027);
    segment(x+.08,z+1.96,0,x+2.3,z+1.96,0,'#b2bfba20',s*.015);
    for(const end of [.12,2.28]){
      const [px,py]=floor(x+end,z+.14);
      oval(c,px,py,Math.max(.7,s*.026),Math.max(.52,s*.016),'#1b2831');
    }
    if(random()>.48){
      const xx=x+random()*1.6, zz=z+.3+random()*1.3;
      segment(xx,zz,0,xx+.28,zz-.13,0,'#acbdc41d',Math.max(.55,s*.014));
    }
  }
  for(const z of [-7.76,7.75]){
    segment(-11.8,z,0,11.8,z,0,'#81634e',s*.14);
    segment(-11.8,z,0,11.8,z,0,'#d6a165',s*.028);
    for(let x=-11.5;x<12;x+=1.25){
      segment(x,z-.10,0,x+.26,z+.11,0,'#242e36',s*.087);
    }
  }
  function ring(radius,color,width) {const [a,b]=floor(0,0);oval(c,a,b,s*radius,s*radius*DEPTH,null,color,width);}
  for(const [r,color,thick] of [[5.1,'#182a34',.17],[5.14,'#62747b',.026],[4.98,'#62727b',.033],[3.58,'#6279796b',.04],[.73,'#68818683',.04]]){
    ring(r,color,s*thick);
  }
  for(let k=0;k<48;k++){
    const a=k*TAU/48, x=Math.sin(a),z=Math.cos(a);
    const inner=k%4===0?4.59:4.84;
    segment(x*inner,z*inner,0,x*4.96,z*4.96,0,k%4===0?'#bc9c77aa':'#82919569',s*(k%4===0?.062:.027));
  }
  const mark=[[-.8,-.25],[0,-1.3],[.85,-.3],[.4,.05],[.10,-.35],[-.4,.35],[-.41,.67],[-.81,.84]];
  plate(mark,'#81918d71');
  for(const x of [-9.5,9.5]) for(const z of [-5.1,4.8]){
    plate([[x-.62,z-.59],[x+.62,z-.59],[x+.62,z+.59],[x-.62,z+.59]],'#26323c','#53626b',1);
    for(let k=-2;k<=2;k++) segment(x-.48,z+k*.18,0,x+.48,z+k*.18,0,'#101e28',s*.07);
  }
  for(const x of [-10.2,-5.6,5.6,10.2]) {
    const r= .61, z=-8.53;
    // Glowing slit behind a ribbed metal furnace mouth.
    plate([[x-r,z],[x+r,z],[x+r,z,1.10],[x+r*.52,z,1.65],[x-r*.52,z,1.65],[x-r,z,1.10]],'#242a30','#6d5b4a',s*.065);
    plate([[x-r*.64,z,.18],[x+r*.64,z,.18],[x+r*.56,z,.85],[x,z,1.3],[x-r*.56,z,.85]],'#d98542','#6b392c',s*.072);
    for(let k=-1;k<=1;k++) segment(x+k*.22,z,.15,x+k*.22,z,1.14-Math.abs(k)*.13,'#302d32',s*.055);
    const [fx,fy]=floor(x,z,.75);
    glow(c,fx,fy,s*.9,'#ffa04d3c','#de492400');
  }
  // Paired overhead rails throw narrow slots of light on the back plates.
  c.save();
  c.beginPath();
  const [fl, ft]=floor(-12,-8),[fr,fb]=floor(12,8);
  c.rect(fl,ft,fr-fl,fb-ft);
  c.clip();
  for(const x of [-10.2,-5.6,5.6,10.2]){
    const [fx,fy]=floor(x,-7.8);
    c.save();c.translate(fx,fy);c.scale(1.1,.66);
    glow(c,0,0,s*3.45,'#e38b3e22','#ac582900');
    c.restore();
    for(let k=-1;k<=1;k++)segment(x+k*.19,-7.72,0,x+k*.21+.08,-6.87,0,'#fcaa6330',s*.021);
  }
  for(const x of [-11.65,11.65]){
    const [gx,gy]=floor(x,1.5);
    c.save();c.translate(gx,gy);c.scale(.58,1.25);
    glow(c,0,0,s*4.2,'#7ac6c826','#25697400');c.restore();
  }
  for(let i=0;i<240;i++){
    const x=random()*24-12,z=random()*16-8,length=.025+random()*.19;
    segment(x,z,0,x+length,z-.03-random()*.07,0,
      i%3===0?'#c1ccbe26':'#05131e32',Math.max(.6,s*.011));
  }
  c.restore();
  // Embedded service plates and engraved hazard diagonals mark the four corners.
  for(const signX of [-1,1])for(const signZ of [-1,1]){
    const x=signX*11.42,z=signZ*7.26;
    plate([[x-.35,z-.35],[x+.35,z-.35],[x+.35,z+.35],[x-.35,z+.35]],'#242b33','#796956',s*.034);
    for(const d of [-.21,0,.21])segment(x+d-.06,z-.22,0,x+d+.06,z+.22,0,'#ad8056',s*.055);
  }
  for(const sign of [-1,1]){
    const start=sign*11.69;
    segment(start,-6.55,0,start,6.55,0,'#81929455',s*.043);
    for(const z of [-6,0,6]){
      const [x,y]=floor(start,z);
      oval(c,x,y,s*.092,s*.092*DEPTH,'#142831','#8ba6a79c',s*.021);
    }
  }
  for(const sign of [-1,1]){
    const p=floor(sign*7.3,-8.9,1.13);
    const radius=s*.62;
    oval(c,p[0],p[1],radius,radius,'#10242b','#536265',s*.065);
    oval(c,p[0],p[1],radius*.68,radius*.68,'#1e353c','#687174',s*.035);
    for(let j=0;j<8;j++){
      const a=j*TAU/8;
      stroke(c,[p[0]+Math.sin(a)*radius*.24,p[1]+Math.cos(a)*radius*.24],
        [p[0]+Math.sin(a+.24)*radius*.7,p[1]+Math.cos(a+.24)*radius*.7],'#59676a',s*.043);
    }
    oval(c,p[0],p[1],radius*.21,radius*.21,'#34454a','#9b8b72',s*.027);
  }
  const edge=c.createRadialGradient(w*.49,h*.49,s*3,w*.49,h*.49,Math.max(w,h)*.69);
  edge.addColorStop(0,'#060d1a00');edge.addColorStop(1,'#03080d85');
  c.fillStyle=edge;c.fillRect(0,0,w,h);
}

function phaseRow(e,time) {
  const walkFrame = Math.floor((time + (e.id || 0)*.13) * 8) % 4;
  if (!e.kind) {
    const base = e.weapon === 'cannon' ? 8 : 0;
    if (e.swapT > 0) return base + 7;
    if (e.dashT > 0) return base + 6;
    if (e.recoil > .13) return base + 5;
    return base + (e.moving ? 1+walkFrame : 0);
  }
  if (e.phase === 'windup') return e.kind === 'boss' ? ({charge:6,summon:7,slam:5}[e.plan?.type] || 5) : 5;
  if (e.phase === 'attack') return e.kind === 'boss' ? ({charge:9,summon:10,slam:8}[e.plan?.type] || 8) : 6;
  if (e.phase === 'recover') return e.kind === 'boss' ? 11 : 7;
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
  function backplate(stage){
    if(stage.key==="furnace")return null;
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
    if(!plate){scenery(bg,view);return;}
    bg.fillStyle="#"+stage.sky.toString(16).padStart(6,"0");
    bg.fillRect(0,0,view.w,view.h);
    if(plate.naturalWidth){
      const w=backplateFrame.width*view.s, h=backplateFrame.height*view.s;
      bg.drawImage(plate,view.cx-w*.5,view.cy-h*backplateFrame.horizon,w,h);
    }else{
      // A matching field underfoot while the first room image decodes.
      const x=view.cx-12*view.s,y=view.cy-8*DEPTH*view.s;
      bg.fillStyle="#34434a";
      bg.fillRect(x,y,24*view.s,16*DEPTH*view.s);
      bg.strokeStyle="#91a5a3";
      bg.strokeRect(x,y,24*view.s,16*DEPTH*view.s);
    }
  }
  backplate(descentStage(1));
  function resize(){
    const rect=canvas.getBoundingClientRect();
    if(rect.width<2 || rect.height<2)return;
    const ratio=Math.min(1.5,globalThis.devicePixelRatio||1);
    const w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);
    if(w===view.w&&h===view.h)return;
    canvas.width=back.width=w;canvas.height=back.height=h;
    view={w,h,s:Math.min(w/27.55,h/12.75),cx:w*.5,cy:h*.567};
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
    const saturated=isActive?'#ffe5a9':'#ffb287';
    const fill=isActive?'#ff7a5633':'rgba(253,104,74,'+(.08+.09*progress)+')';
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
      poly(ctx,pts,fill,saturated,Math.max(1.25,view.s*.034));
      for(let f=.8;f<len;f+=1.1){
        const tip=transform(0,f),rear=transform(0,f-.26);
        stroke(ctx,tip,rear,'#ffd5ad',Math.max(.95,view.s*.032));
      }
    }else if(plan.type==='sweep'){
      const at=project(plan.x,plan.z);pts=[[at.x,at.y]];
      for(let i=0;i<=22;i++){
        const a=-plan.arc+2*plan.arc*i/22;
        pts.push(transform(Math.sin(a)*plan.radius,Math.cos(a)*plan.radius));
      }
      poly(ctx,pts,fill,saturated,Math.max(1.25,view.s*.034));
    }else{
      const p=project(plan.x,plan.z),r=view.s*plan.radius;
      const color=plan.type==='summon'?'#d69df7':saturated;
      ctx.setLineDash(plan.type==='summon'?[7,5]:[]);
      oval(ctx,p.x,p.y,r,r*DEPTH,fill,color,Math.max(1.25,view.s*.037));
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
    if(hero){
      oval(ctx,xx,yy+.01*s,.55*s,.55*s*DEPTH,null,'#83e0d7ac',Math.max(.9,s*.035));
    }
    const sheet=sheets[kind], image=sprites[kind], cell=sheet.cell;
    const row=phaseRow(e,time);
    const col=spriteDirection(e.angle), size=sheet.span*s*(hero?HERO_SCALE:1);
    ctx.save();ctx.globalAlpha=dd;
    if(e.phase==='dead'){ctx.translate(0,yy*(1-dd));ctx.scale(1,dd);}
    if(image?.complete && image.naturalWidth>0){
      ctx.drawImage(image, col*cell, row*cell,cell,cell, xx-size/2,yy-size*sheet.anchor,size,size);
    }else{
      // Short local silhouette while a sprite sheet decodes on a slow device.
      const h=(hero?1.87:kind==='boss'?3.55:kind==='guard'?2.2:1.1)*s*.8,w=(hero?.4:rad*1.48)*s;
      const body=hero?'#dfcba8':kind==='boss'?'#996553':kind==='guard'?'#8ea4aa':'#a16c80';
      poly(ctx,[[xx-w*.3,yy],[xx-w*.7,yy-h*.48],[xx-w*.9,yy-h*.72],[xx,yy-h],[xx+w*.72,yy-h*.65],[xx+w*.40,yy]],body,'#18232a',.9);
      const end=hero?spriteMuzzle(e,time):{x:e.x+Math.sin(e.angle)*.5,z:e.z+Math.cos(e.angle)*.5,y:.65};
      const tip=project(end.x,end.z,end.y);
      stroke(ctx,[xx,yy-h*.56],[tip.x,tip.y],hero?'#94d4c8':'#f8a87a',s*.09);
      if(hero)oval(ctx,xx,yy-h*.93,w*.39,w*.42,'#3178c9');
    }
    ctx.restore();
    if(dd<1)return;
    if(e.throne){
      const at=project(e.x,e.z,3.58),w=s*.42;
      poly(ctx,[[at.x-w,at.y],[at.x-w,at.y-w*.67],[at.x-w*.45,at.y-w*.31],[at.x,at.y-w],[at.x+w*.45,at.y-w*.31],[at.x+w,at.y-w*.67],[at.x+w,at.y]],"#edc468","#685320",1);
    }
    if(kind==='boss' && e.exposure){
      const flank=e.exposure==='flank',direction=flank?-.58:.70;
      const at=project(e.x+Math.sin(e.angle)*direction,e.z+Math.cos(e.angle)*direction,flank?2.25:2.14);
      const size=Math.max(5,s*.17),color=flank?'#adf6ed':'#ffe59b';
      poly(ctx,[[at.x,at.y-size],[at.x+size,at.y],[at.x,at.y+size],[at.x-size,at.y]],'#1c2b34',color,2);
      stroke(ctx,[at.x-size*.48,at.y],[at.x+size*.48,at.y],color,1.5);
      stroke(ctx,[at.x,at.y-size*.48],[at.x,at.y+size*.48],color,1.5);
    }
    if(!hero && e.hp<e.maxHp && e.kind!=='boss'){
      const p=project(e.x,e.z,e.kind==='guard'?2.44:1.47),width=s*(e.kind==='guard'?1.03:.78);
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
      if(ev.type==='explode'||ev.type==='playerHit'||ev.type==='dash'||ev.type==='spawn'||ev.type==='kill'||ev.type==='hit'||ev.type==='shot'||ev.type==='proc'||ev.type==='exposure'){
        const max=ev.type==='proc'||ev.type==='exposure'?.50:ev.type==='hit'||ev.type==='playerHit'?.46:ev.type==='shot'?.085:ev.type==='spawn'?.37:.4;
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
      currentStage=stage;backgroundDirty=true;
      if(game.wave>0 && game.wave<5)backplate(descentStage(game.wave+1));
    }
    if(backgroundDirty){paintBackground(stage);backgroundDirty=false;}
    const active=game.state==='playing', delta=active?Math.min(.2,Math.max(0,dt)):0;
    const time=game.elapsed||0;clock+=delta;
    addFx(events||[],game,time);
    ctx.clearRect(0,0,view.w,view.h);ctx.save();
    if(active && settings.shake!==false && settings.motion!==false && shake>0){
      ctx.translate(Math.sin(clock*86)*shake*view.s*.22,Math.cos(clock*102)*shake*view.s*.15);
    }
    shake=Math.max(0,shake-delta);
    ctx.drawImage(back,0,0);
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
    const layers=[...game.enemies,game.p].map(actor=>({z:actor.z,actor}));
    for(const shot of (game.shots||[])){
      const cannon=shot.weapon==='cannon';
      const path=tracerSegment(shot,tracerPaths.get(shot),cannon?.46:.75,cannon?.91:.88);
      layers.push({z:(path.head.z+path.tail.z)*.5,shot,path});
    }
    for(const item of fx)if(item.muzzle)layers.push({z:item.muzzle.z,flash:item});
    layers.sort((a,b)=>a.z-b.z);
    for(const layer of layers){
      if(layer.actor)drawActor(layer.actor,time,settings);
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

// The furnace is built in world space. Gameplay always uses X/Z, including cursor picking.
import { descentStage } from "./descent.js";
import { portalFace } from "./portal.js";
import { createDescentRoom, createRoomLighting } from "./descent-rooms.js";
import { prisonAt, prisonEscape, prisonFrames } from "./prison-cells.js";
import { createPrisonCell } from "./prison-models.js";
import { createHero } from "./hero.js";
import { createMonster } from "./monsters.js?hell-counter";
import {bossSheets} from './boss-frames.js';
import { recordMuzzle, tracerSegment } from "./tracers.js";
import { reunion, rescueCameraMix } from "./rescue-story.js";

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function noise(seed = 48273) {
  let n = seed >>> 0;
  return () => ((n = (1664525 * n + 1013904223) >>> 0) / 4294967296);
}

function texture(THREE, width, height, paint) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  paint(c.getContext("2d"), width, height);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function pool(THREE, scene, geometry, mat, cap) {
  const mesh = new THREE.InstancedMesh(geometry,mat,cap);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;
  mesh.setColorAt(0,new THREE.Color());
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);
  return {
    mesh, reset(){mesh.count=0;},
    add(matrix,color) {
      if(mesh.count>=cap) return;
      mesh.setMatrixAt(mesh.count,matrix);mesh.setColorAt(mesh.count,color);mesh.count++;
    },
    flush(){ mesh.visible=!!mesh.count;if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;} }
  };
}

function telegraphMesh(THREE, scene) {
  const capacity=48000, pos=new Float32Array(capacity*3), col=new Float32Array(capacity*3);
  const geometry=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage);
  const colors=new THREE.BufferAttribute(col,3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position",positions);geometry.setAttribute("color",colors);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    blending:THREE.AdditiveBlending,toneMapped:false
  }));
  mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);
  let count=0;
  function point(x,z,c,y=.043){
    if(count>=capacity) return;
    const i=count++*3;pos[i]=x;pos[i+1]=y;pos[i+2]=z;col[i]=c[0];col[i+1]=c[1];col[i+2]=c[2];
  }
  function tri(a,b,c,ink){for(const v of [a,b,c]) point(v[0],v[1],ink);}
  function edge(a,b,w,c) {
    const dx=b[0]-a[0],dz=b[1]-a[1], l=Math.hypot(dx,dz)||1,px=-dz*w*.5/l,pz=dx*w*.5/l;
    const d=[a[0]+px,a[1]+pz],e=[b[0]+px,b[1]+pz],f=[b[0]-px,b[1]-pz],g=[a[0]-px,a[1]-pz];
    tri(d,e,f,c);tri(d,f,g,c);
  }
  function draw(enemy){
    const plan=enemy.plan;
    if(!plan || (enemy.phase!=="windup" && enemy.phase!=="attack")) return;
    const pct=enemy.phase==="windup"?clamp(1-enemy.t/(plan.windup||1),0,1):1;
    const {x,z,angle,radius,length,width,type}=plan;
    const dirX=Math.sin(angle),dirZ=Math.cos(angle);
    const at=(side,forward)=>[x+Math.cos(angle)*side+dirX*forward,z-Math.sin(angle)*side+dirZ*forward];
    const danger=plan.danger;
    const rim=danger?[1.0,.052+.06*pct,.105]:type==="summon"?[.74,.28,.98]:[.98,.38+.18*pct,.13];
    const fill=danger?[.25+.055*pct,.004,.017]:[.065+.037*pct,.014,.012];
    for(const site of plan.summons??[]){
      const r=site.kind==="guard"?.90:.60;
      for(let j=0;j<24;j++){
        const a=j*Math.PI/12,b=(j+1)*Math.PI/12;
        edge([site.x+r*Math.sin(a),site.z+r*Math.cos(a)],[site.x+r*Math.sin(b),site.z+r*Math.cos(b)],.11,rim);
      }
      edge([site.x-r*.39,site.z],[site.x+r*.39,site.z],.075,[.92,.48,.36]);
    }
    const inner=rim.map(v=>v*(.1+.22*pct));
    if(type==="leap"||type==="charge") {
      const h=Math.max(width,(enemy.radius||0)+.7);
      const p=[at(-h,0),at(-h,length)];
      for(let i=1;i<=14;i++){
        const a=-Math.PI/2+Math.PI*i/14;
        p.push(at(Math.sin(a)*h,length+Math.cos(a)*h));
      }
      p.push(at(h,0));
      for(let i=1;i<14;i++){
        const a=Math.PI/2+Math.PI*i/14;
        p.push(at(Math.sin(a)*h,Math.cos(a)*h));
      }
      const mid=at(0,length*.5);
      for(let i=0;i<p.length;i++){
        tri(mid,p[i],p[(i+1)%p.length],fill);
        edge(p[i],p[(i+1)%p.length],danger?.15:.078,rim);
      }
      for(let k=.40;k<length+.12;k+=.81){
        edge(at(-h*.38,k-.22),at(0,k+.06),.056,danger?[.94,.48,.36]:k/length<=pct?rim:inner);
        edge(at(0,k+.06),at(h*.38,k-.22),.056,danger?[.94,.48,.36]:k/length<=pct?rim:inner);
      }
      return;
    }
    const half=type==="sweep"?plan.arc:Math.PI, n=type==="sweep"?23:48;
    const origin=[x,z];
    const ringPoint=(a,r)=>[x+Math.sin(angle+a)*r,z+Math.cos(angle+a)*r];
    for(let i=0;i<n;i++){
      const a=-half+2*half*i/n,b=-half+2*half*(i+1)/n;
      const pa=ringPoint(a,radius),pb=ringPoint(b,radius);
      if(plan.innerRadius){
        const ia=ringPoint(a,plan.innerRadius),ib=ringPoint(b,plan.innerRadius);
        tri(ia,pa,pb,fill);tri(ia,pb,ib,fill);edge(ia,ib,.13,rim);
      }else tri(origin,pa,pb,fill);
      edge(pa,pb,danger?.15:.085,rim);
      const front=(plan.innerRadius||0)+(radius-(plan.innerRadius||0))*pct;
      if(pct>.05)edge(ringPoint(a,front),ringPoint(b,front),.055,inner);
      if(i%4===0)edge(ringPoint(a,radius-.16),pa,.055,rim);
    }
    if(type==="sweep"){edge(origin,ringPoint(-half,radius),.06,rim);edge(origin,ringPoint(half,radius),.06,rim);}
  }
  return {reset(){count=0;},draw,flush(){
    geometry.setDrawRange(0,count);mesh.visible=count>0;
    if(count){positions.needsUpdate=true;colors.needsUpdate=true;}
  }};
}

// Actor parts keep their own animation hierarchy; repeated geometry is drawn by material family.
function rigLayer(THREE, scene) {
  const families={
    cloth:new THREE.MeshStandardMaterial({roughness:.72,metalness:.06}),
    metal:new THREE.MeshStandardMaterial({roughness:.48,metalness:.4}),
    lit:new THREE.MeshBasicMaterial({toneMapped:false})
  };
  const drawGroups=new Map();
  const color=new THREE.Color();
  const white=new THREE.Color(0xffffff);
  const list=[];
  function getBank(part,style,material) {
    const geo=part.geometry,key=geo.id+"-"+style;
    if(!drawGroups.has(key)) {
      const cap=geo.userData.actorCapacity??(["BoxGeometry","SphereGeometry","ConeGeometry","DodecahedronGeometry","CylinderGeometry"].includes(geo.type)?256:16);
      const batch=pool(THREE,scene,geo,material,cap);
      drawGroups.set(key,batch);
      if(material===part.material){
        const release=()=>{
          material.removeEventListener("dispose",release);
          scene.remove(batch.mesh);batch.mesh.dispose();drawGroups.delete(key);
        };
        material.addEventListener("dispose",release);
      }
    }
    return drawGroups.get(key);
  }
  function submit(node) {
    if(!node.visible)return;
    if(node.isMesh){
      const m=node.material;
      const lit=m.emissive && m.emissive.getHex()!==0 && m.emissiveIntensity>.14;
      const painted=m.vertexColors && node.geometry.hasAttribute("color");
      const style=painted?"paint-"+m.id:lit?"lit":m.metalness>.28?"metal":"cloth";
      color.copy(m.color);
      if(lit){
        const glow=Math.min(1.7,m.emissiveIntensity*.7);
        color.r+=m.emissive.r*glow;color.g+=m.emissive.g*glow;color.b+=m.emissive.b*glow;
      }
      const b=getBank(node,style,painted?m:families[style]);
      b.add(node.matrixWorld,painted?white:color);
    }
    for(const child of node.children) submit(child);
  }
  return {
    reset(){for(const b of drawGroups.values()) b.reset();list.length=0;},
    add(group){group.updateMatrixWorld(true);list.push(group);},
    flush(){for(const g of list)submit(g);for(const b of drawGroups.values())b.flush();}
  };
}

export function createScene(canvas, THREE) {
  const renderer=new THREE.WebGLRenderer({ canvas, antialias:true, alpha:false, powerPreference:"high-performance" });
  renderer.setClearColor(0x162532,1);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x182a38);
  scene.fog=new THREE.FogExp2(0x273948,.013);
  const cam=new THREE.PerspectiveCamera(37,1.7,.15,125);
  const base=new THREE.Vector3(0,17.25,19.45),look=new THREE.Vector3(0,.55,-1.05);
  cam.position.copy(base);cam.lookAt(look);cam.updateMatrixWorld(true);
  const battleRotation=cam.quaternion.clone();
  const familyEye=new THREE.Vector3(reunion.focus.x-.8,4.9,reunion.focus.z+8);
  const familyLook=new THREE.Vector3(reunion.focus.x,reunion.focus.y,reunion.focus.z);
  const shotLook=new THREE.Vector3();
  const lightRoom=createRoomLighting(THREE,scene);
  // Stage-specific scenery is built on arrival and cached across retries.
  const aniso=Math.min(6,renderer.capabilities.getMaxAnisotropy());
  const rooms=new Map();
  const prisonModels=new Map();
  let activeStage, activeRoom;
  function enterRoom(stage){
    if(activeRoom)activeRoom.visible=false;
    activeStage=stage;
    if(!rooms.has(stage.key)){
      const room=createDescentRoom(THREE,stage,aniso);
      rooms.set(stage.key,room);scene.add(room);
    }
    activeRoom=rooms.get(stage.key);
    activeRoom.visible=true;
    lightRoom(stage);
    renderer.shadowMap.needsUpdate=true;
  }
  const soft=texture(THREE,64,64,(g)=>{
    const gradient=g.createRadialGradient(32,32,1,32,32,31);
    gradient.addColorStop(0,"rgba(255,255,255,.95)");
    gradient.addColorStop(.38,"rgba(255,255,255,.76)");
    gradient.addColorStop(.75,"rgba(255,255,255,.26)");
    gradient.addColorStop(1,"rgba(255,255,255,0)");
    g.fillStyle=gradient;g.fillRect(0,0,64,64);
  });
  const plane=new THREE.PlaneGeometry(1,1);
  const basic=(opt={})=>new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false,...opt});
  const blobs=pool(THREE,scene,plane,basic({map:soft,transparent:true,depthWrite:false,opacity:.75}),32);
  blobs.mesh.renderOrder=1;
  const exitGate = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1,.075,8,64),basic({color:0x90fff0}));
  const shaft=new THREE.CanvasTexture(portalFace(descentStage(2).gate));
  shaft.colorSpace=THREE.SRGBColorSpace;
  const veil = new THREE.Mesh(new THREE.CircleGeometry(.99,64),basic({map:shaft,side:THREE.DoubleSide}));
  exitGate.add(rim,veil);
  exitGate.scale.set(1.25,1.75,1);
  scene.add(exitGate);
  const painter=rigLayer(THREE,scene);
  const hero=createHero(THREE), mobs=new Map();
  const warnings=telegraphMesh(THREE,scene);
  const ringGeo=new THREE.TorusGeometry(1,.026,4,44);
  const ring=pool(THREE,scene,ringGeo,basic(),100);
  const rayGeo=new THREE.CylinderGeometry(.5,.5,1,6);
  rayGeo.rotateX(Math.PI/2);
  const trails=pool(THREE,scene,rayGeo,basic(),230);
  const motes=pool(THREE,scene,new THREE.OctahedronGeometry(1,0),basic(),360);
  const bars=pool(THREE,scene,plane,basic({depthTest:false,depthWrite:false}),80);
  bars.mesh.renderOrder=7;
  const color=new THREE.Color(),work=new THREE.Object3D();
  function add(batch,c,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) {
    work.position.set(x,y,z);work.rotation.set(rx,ry,rz);work.scale.set(sx,sy,sz);work.updateMatrix();
    batch.add(work.matrix,color.set(c));
  }
  function billboard(batch,c,x,y,z,w,h) {
    work.position.set(x,y,z);work.quaternion.copy(cam.quaternion);work.scale.set(w,h,1);work.updateMatrix();
    batch.add(work.matrix,color.set(c));
  }
  function halo(x,z,r,c) {add(ring,c,x,.054,z,r,r,1,-Math.PI/2);}
  const cursorPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const raycaster=new THREE.Raycaster(),mousen=new THREE.Vector2(),target=new THREE.Vector3();
  const muzzleVector=new THREE.Vector3();
  const tracerPaths=new WeakMap(),traceDirection=new THREE.Vector3(),forwardAxis=new THREE.Vector3(0,0,1);
  let width=0,height=0,dpr=0,clock=0,lastState=null,sinceReset=0,shake=0,frameCost=.016,slowFrames=0,trackX=0,trackZ=0;
  const viewport=()=> [Math.max(1,canvas.clientWidth||canvas.width),Math.max(1,canvas.clientHeight||canvas.height)];
  function resize(){
    const [w,h]=viewport();
    let scale=Math.min(1.35,window.devicePixelRatio||1);
    if(slowFrames>28) scale=Math.min(scale,.83);
    if(slowFrames>72) scale=Math.min(scale,.69);
    if(w===width&&h===height&&scale===dpr) return false;
    width=w;height=h;dpr=scale;renderer.setPixelRatio(scale);renderer.setSize(w,h,false);
    const aspect=w/h;
    const tanHalf=Math.max(Math.tan(37*Math.PI/360),.62/aspect);
    cam.fov=2*Math.atan(tanHalf)*180/Math.PI;cam.aspect=aspect;cam.updateProjectionMatrix();
    return true;
  }
  function pick(clientX,clientY,worldHeight=0) {
    resize();
    const rect=canvas.getBoundingClientRect();
    mousen.set((clientX-rect.left)/Math.max(1,rect.width)*2-1,1-(clientY-rect.top)/Math.max(1,rect.height)*2);
    cursorPlane.constant=-worldHeight;
    raycaster.setFromCamera(mousen,cam);
    if(!raycaster.ray.intersectPlane(cursorPlane,target))return {x:0,z:0};
    return {x:target.x,z:target.z};
  }

  const rand=noise(2626), effects=[], labels=[], numberMaps=new Map();
  // Draw using cached small bitmaps so Korean glyphs and numeric hit feedback stay sharp.
  function numberMap(word){
    if(numberMaps.has(word))return numberMaps.get(word);
    const map=texture(THREE,128,56,(g)=>{
      g.textAlign="center";g.textBaseline="middle";
      g.font="900 35px Arial, 'Malgun Gothic', sans-serif";
      g.lineJoin="round";g.lineWidth=6;g.strokeStyle="#101c26";g.strokeText(word,64,28);
      g.fillStyle="#ffffff";g.fillText(word,64,28);
    });
    numberMaps.set(word,map);return map;
  }
  function label(word,swatch,x,y,z,stationary=false) {
    if(labels.length>=24){const a=labels.shift();scene.remove(a.s);a.s.material.dispose();}
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:numberMap(String(word)),color:swatch,transparent:true,depthWrite:false,depthTest:false,toneMapped:false}));
    sp.renderOrder=8;sp.position.set(x+(rand()-.5)*.20,y,z);sp.scale.set(1.07,.48,1);scene.add(sp);
    labels.push({s:sp,t:0,stationary});
  }
  function burst(x,y,z,swatches,n,force=1) {
    for(let i=0;i<n;i++){
      const a=rand()*TAU,speed=(.65+rand()*2)*force;
      effects.push({kind:"spark",c:swatches[i%swatches.length],x,y,z,vx:Math.sin(a)*speed,vz:Math.cos(a)*speed,vy:(.9+rand()*2.2)*force,
        size:(.025+rand()*.055)*Math.sqrt(force),t:0,life:.28+rand()*.29});
    }
  }
  function shock(x,z,r,c,duration=.38) {effects.push({kind:"shock",x,z,r,c,t:0,life:duration});}
  const procCues = {
    pierce: {color:0x81eaf8,text:"관통",height:1.18},
    chain: {color:0xffbd5c,text:"연쇄",height:1.33},
    shield: {color:0xa799ff,text:"흡수",height:2.00},
    recovery: {color:0x9ff5b8,text:"회복",height:2.58},
  };
  function drawProc(event,reduced) {
    const cue=procCues[event.kind];
    if(!cue)return;
    const {x,z,amount}=event;
    const linked=event.kind==="pierce"||event.kind==="chain";
    const word=event.kind==="recovery"?`+${amount}`:cue.text;
    label(word,cue.color,x,cue.height,z,reduced);
    effects.push({kind:event.kind,x,z,fromX:event.fromX,fromZ:event.fromZ,c:cue.color,
      reduced,t:0,life:linked?.32:.48});
  }
  function beam(x,z,toX,toZ,y,width,color) {
    const dx=toX-x,dz=toZ-z;
    add(trails,color,(x+toX)*.5,y,(z+toZ)*.5,width,width,Math.hypot(dx,dz),0,Math.atan2(dx,dz),0);
  }
  function process(events,reduced,flash,shots) {
    for(const ev of events||[]) {
      const x=ev.x??0,z=ev.z??0;
      switch(ev.type){
        case "proc":drawProc(ev,reduced);break;
        case "exposure":
          label(ev.kind==="core"?"핵 노출":"측면 개방",ev.kind==="core"?0xffe59b:0xadf6ed,x,3.55,z,reduced);
          break;
        case "shot": {
          hero.muzzle.getWorldPosition(muzzleVector);
          recordMuzzle(tracerPaths,shots,ev,muzzleVector);
          const heavy=ev.weapon==="cannon", dx=Math.sin(ev.angle),dz=Math.cos(ev.angle);
          if(flash){
            effects.push({kind:"muzzle",c:heavy?0xffb24d:0xb3fff4,x:muzzleVector.x,y:muzzleVector.y,z:muzzleVector.z,dx,dz,t:0,fresh:true,life:heavy?.095:.064,size:heavy?.27:.14});
            if(!reduced && heavy) burst(muzzleVector.x,muzzleVector.y,muzzleVector.z,[0xffecad,0xffa445],5,.52);
          }
          break;
        }
        case "blast":
          shock(x,z,ev.radius||2.35,0xffaa53,.33);
          if(flash)shock(x,z,(ev.radius||2.35)*.72,0xffdaa1,.24);
          burst(x,.22,z,[0xffd689,0xffa03e,0xbb6860],reduced?4:22,1.25);
          if(!reduced)shake=Math.max(shake,.11);
          break;
        case "hit": {
          const c=ev.blocked?0x9ccfff:ev.weak?0xffe47b:ev.weapon==="cannon"?0xffc082:0xdaf5ed;
          const y=ev.kind==="boss"?2.65:ev.kind==="guard"?1.7:1.03;
          label(ev.damage,c,x,y+.14,z);
          burst(x,y*.68,z,[c,0xffd581],reduced?2:5,.61);
          break;
        }
        case "playerHit":
          label("−"+ev.damage,0xff7b68,x,2.12,z);
          burst(x,1,z,[0xff6766,0xffc7a2],reduced?2:9,.8);
          if(!reduced)shake=Math.max(shake,.20);
          break;
        case "dash": {
          const a=ev.angle||0;
          for(let k=0;k<(reduced?2:6);k++)effects.push({kind:"dash",x:x+Math.sin(a)*k*.15,z:z+Math.cos(a)*k*.15,a,c:0x8afff2,t:-k*.014,life:.27});
          break;
        }
        case "swapEnd":shock(x,z,.92,ev.weapon==="cannon"?0xffb55b:0x73e8df,.28);break;
        case "kill":
          burst(x,.75,z,[0xffb84c,0xe0a965,0x95f2e2],reduced?4:14,1);
          break;
        case "spawn":shock(x,z,ev.kind==="boss"?2.1:.83,0xe98163,.55);break;
        case "bossHeal":shock(x,z,3.8,0x91efad,.70);label(ev.amount?"+"+ev.amount+" 재생":"재생 소진",0xabf3bf,x,3.62,z,reduced);break;
        case "snare":label("갈퀴 감속",0xffbd6b,x,2.08,z,reduced);break;
        case "enrage":shock(x,z,3.2,0xff8b45,.58);if(!reduced)shake=Math.max(shake,.15);break;
        case "attack":
          if(ev.attackType==="slam") {
            shock(x,z,ev.radius||4.25,0xff784c,.34);
            burst(x,.12,z,[0xf5ab70,0xc27a54],reduced?6:20,1.1);
            if(!reduced)shake=Math.max(shake,.2);
          }
          break;
      }
    }
    if(effects.length>310)effects.splice(0,effects.length-310);
  }
  function drawEffects(dt,flashes) {
    for(let i=effects.length-1;i>=0;i--){
      const e=effects[i];
      if(e.fresh)e.fresh=false;else e.t+=dt;
      if(e.t>=e.life){effects.splice(i,1);continue;}
      if(e.t<0)continue;
      const u=e.t/e.life,f=1-u;
      if(e.kind==="spark"){
        e.x+=e.vx*dt;e.z+=e.vz*dt;e.y+=e.vy*dt;e.vy-=8*dt;
        if(e.y<.085){e.y=.085;e.vy=Math.abs(e.vy)*.22;}
        const r=e.size*(.18+.82*f);
        add(motes,e.c,e.x,e.y,e.z,r,r*1.7,r,u*3,u*2,0);
      } else if(e.kind==="shock") {
        const r=e.r*(.12+.88*(1-f*f));
        add(ring,e.c,e.x,.068,e.z,r,r,Math.max(.25,f),-Math.PI/2);
      } else if(e.kind==="pierce") {
        beam(e.fromX,e.fromZ,e.x,e.z,.93,.034+f*.05,e.c);
        add(motes,e.c,e.x,.94,e.z,.14*f,.04,.14*f,0,0,Math.PI/4);
      } else if(e.kind==="chain") {
        const dx=e.x-e.fromX,dz=e.z-e.fromZ;
        const d=Math.hypot(dx,dz)||1;
        const offset=e.reduced?.16:.28;
        const mx=e.fromX+dx*.48-dz*offset/d,mz=e.fromZ+dz*.48+dx*offset/d;
        beam(e.fromX,e.fromZ,mx,mz,.62,.032+f*.05,e.c);
        beam(mx,mz,e.x,e.z,.62,.032+f*.05,e.c);
        add(motes,e.c,e.x,.70,e.z,.19*f,.29*f,.19*f);
      } else if(e.kind==="shield") {
        const y=e.reduced?.90:.69+u*.62;
        const size=.66+.21*f;
        add(ring,e.c,e.x,y,e.z,size,size,.7,-Math.PI/2);
        add(ring,e.c,e.x,y,e.z,size,size,.7,0,Math.PI/4);
      } else if(e.kind==="recovery") {
        const y=e.reduced?1.28:1.05+u*.74;
        add(motes,e.c,e.x,y,e.z,.25*f,.055,.055);
        add(motes,e.c,e.x,y,e.z,.055,.25*f,.055);
      } else if(e.kind==="muzzle") {
        if(!flashes)continue;
        const s=e.size*f,a=Math.atan2(e.dx,e.dz);
        add(motes,e.c,e.x+e.dx*s*.65,e.y,e.z+e.dz*s*.65,s,s*.82,s*2.1,0,a,0);
      } else if(e.kind==="dash") {
        add(trails,e.c,e.x,.16,e.z,.045*f,.085*f,.60*f,0,e.a,0);
      }
    }
    for(let i=labels.length-1;i>=0;i--){
      const l=labels[i];l.t+=dt;
      if(l.t>.59){scene.remove(l.s);l.s.material.dispose();labels.splice(i,1);continue;}
      if(!l.stationary)l.s.position.y+=dt*.64;
      l.s.material.opacity=Math.min(1,(.59-l.t)*5);
    }
  }
  const ashSeeds=Array.from({length:34},()=>({
    x:(rand()-.5)*28,z:rand()>.52?-8.65-rand()*1.45:8.65+rand()*.7,t:rand()*6,rate:.28+rand()*.46
  }));
  function clearTransient(){
    effects.length=0;
    for(const l of labels){scene.remove(l.s);l.s.material.dispose();}
    labels.length=0;
    for(const m of mobs.values())m.model.dispose?.();
    mobs.clear();shake=0;
  }

  function render(game, realDt=1/60, settings={}, events=[]) {
    if(!game?.p)return;
    const state=String(game.state||"title").toLowerCase(),active=state==="playing";
    const changed=resize(),fresh=state!==lastState || (game.elapsed||0)+.001<sinceReset;
    if((state==="title"&&lastState!=="title") || (active&&(game.elapsed||0)+.001<sinceReset))clearTransient();
    const stage=descentStage(game.wave);
    const entered=stage!==activeStage;
    const rescue=state==="victory" ? game.rescue : null;
    if(!active&&!rescue&&!fresh&&!changed&&!entered)return;
    if(entered){clearTransient();enterRoom(stage);}
    const t=clamp(Number(realDt)||0,0,.1), dt=active||rescue?t:0;
    const reduced=settings.reduceMotion===true||settings.reducedMotion===true||settings.motion===false;
    const flashes=settings.flash!==false && settings.flashes!==false;
    if(active&&t>0){
      frameCost=.94*frameCost+.06*t;
      if(frameCost>.034)slowFrames=Math.min(90,slowFrames+1);
      else if(frameCost<.022)slowFrames=Math.max(0,slowFrames-.12);
    }
    clock+=dt;sinceReset=game.elapsed||0;lastState=state;
    shake=Math.max(0,shake-dt*1.18);
    const aimTrackX=reduced?0:clamp(game.p.x*.16,-1.4,1.4),aimTrackZ=reduced?0:clamp((game.p.z-1)*.15,-.62,.75);
    const smoothing=fresh?1:1-Math.exp(-dt*4.5);
    trackX+=(aimTrackX-trackX)*smoothing;trackZ+=(aimTrackZ-trackZ)*smoothing;
    cam.position.copy(base);
    if(stage.key==="throne")cam.position.sub(look).multiplyScalar(1.41).add(look);
    cam.position.x+=trackX;cam.position.z+=trackZ-(stage.key==="throne"?.78:0);
    cam.quaternion.copy(battleRotation);
    if(!reduced && settings.shake!==false && shake>.001){
      cam.position.x+=Math.sin(clock*93)*shake*.50;
      cam.position.y+=Math.cos(clock*74)*shake*.32;
    }
    if(rescue){
      const mix=rescueCameraMix(rescue.elapsed,reduced);
      shotLook.copy(look);shotLook.x+=trackX;shotLook.z+=trackZ;
      cam.position.lerp(familyEye,mix);
      cam.lookAt(shotLook.lerp(familyLook,mix));
    }
    cam.updateMatrixWorld(true);
    exitGate.visible=Boolean(game.portal);
    if(game.portal){
      exitGate.position.set(game.portal.x,1.75,game.portal.z);
      const face=portalFace(descentStage(game.wave+1).gate);
      if(shaft.image!==face){shaft.image=face;shaft.needsUpdate=true;}
      const glow=reduced?1:.98+.025*Math.sin(clock*2.8);
      rim.scale.set(glow,glow,1);
    }
    activeRoom.userData.animate?.(reduced?0:clock);
    const p=rescue?.actor??game.p;
    hero.group.position.set(p.x,0,p.z);hero.group.rotation.y=p.angle||0;hero.group.scale.setScalar(1.30);
    hero.update(p,dt,clock);
    painter.reset();painter.add(hero.group);
    if(!game.training)for(const cell of prisonAt(game.wave)){
      if(!prisonModels.has(cell.key)){
        const model=createPrisonCell(THREE,cell);
        model.group.position.set(cell.x,0,cell.z);
        prisonModels.set(cell.key,model);
      }
      const model=prisonModels.get(cell.key), escape=prisonEscape(game);
      const releaseTime=reduced?Math.min(escape,prisonFrames.duration):escape;
      const time=escape>=0 ? cell.phase+releaseTime : reduced ? .18*prisonFrames.period : game.elapsed+cell.phase;
      model.update(time,escape);painter.add(model.group);
    }
    for(const b of [blobs,ring,trails,motes,bars])b.reset();
    warnings.reset();
    add(blobs,0x101922,p.x+.12,.039,p.z+.17,1.65,1.13,1,-Math.PI/2);
    add(blobs,0x19202d,p.x+.31,.038,p.z+.37,1.27,1.73,1,-Math.PI/2);
    if(!rescue){
      const pc=p.weapon==="cannon"?0xffc078:0x79e9df;
      halo(p.x,p.z,.53,pc);
      const dirX=Math.sin(p.angle||0),dirZ=Math.cos(p.angle||0);
      for(const sign of [-1,1]){
        const a=(p.angle||0)+sign*.48;
        add(trails,pc,p.x+dirX*.71+sign*dirZ*.078,.072,p.z+dirZ*.71-sign*dirX*.078,
          .055,.055,.34,0,a,0);
      }
    }
    const keep=new Set();
    for(const en of game.enemies||[]){
      if(rescue && rescue.elapsed>.38)continue;
      keep.add(en.id);let item=mobs.get(en.id);
      if(!item||item.kind!==en.kind||item.throne!==Boolean(en.throne)){
        if(item)item.model.dispose?.();
        item={kind:en.kind,throne:Boolean(en.throne),model:createMonster(THREE,en.kind,en.throne)};
        mobs.set(en.id,item);
      }
      const m=item.model;
      m.group.position.set(en.x,.016,en.z);m.group.rotation.y=en.angle||0;
      m.group.scale.setScalar(en.kind==="imp"||en.kind==="hound"?1.12:en.kind==="guard"?1.06:bossSheets[en.throne?'king':'boss'].scale);
      m.update(en,dt,clock);painter.add(m.group);
      const r=en.kind==="boss"?1.58:en.kind==="guard"?.93:.68;
      add(blobs,0x111722,en.x,.040,en.z+.065,r*2.14,r*1.62,1,-Math.PI/2);
      if(en.hp>0){
        warnings.draw(en);
        if(en.phase==="awaken"){
          halo(en.x,en.z,1.87,0xb5caff);
          add(ring,0xbecaff,en.x,1.65,en.z,1.80,1.96,1,.05,0,.07);
          add(ring,0x959deb,en.x,1.65,en.z,1.80,1.96,1,.05,1.06,-.11);
        }
        if(en.kind==="boss"&&en.exposure){
          const side=en.exposure==="flank";
          const angle=en.angle||0;
          const forward=side?-.66:.96;
          const x=en.x+Math.sin(angle)*forward,z=en.z+Math.cos(angle)*forward;
          const c=side?0xadf6ed:0xffe59b;
          const y=en.throne?(side?2.45:2.66):(side?1.94:2.06);
          billboard(bars,c,x,y,z,.32,.064);
          billboard(bars,c,x,y,z,.064,.32);
        }
        if(en.kind!=="boss"&&(en.hp<en.maxHp||en.phase==="windup")){
          const y=en.kind==="guard"?2.26:en.kind==="imp"?2.08:1.20, w=en.kind==="guard"?1.12:.83;
          billboard(bars,0x192431,en.x,y,en.z,w+.055,.11);
          const part=clamp(en.hp/en.maxHp,0,1);
          billboard(bars,en.kind==="guard"?0xd8ac78:0xff8c84,en.x-(1-part)*w*.5,y+.008,en.z+.008,w*part,.058);
        }
      }
    }
    for(const [id,m] of mobs)if(!keep.has(id)){m.model.dispose?.();mobs.delete(id);}
    process(events,reduced,flashes,game.shots||[]);
    for(const shot of rescue ? [] : game.shots||[]){
      const heavy=shot.weapon==="cannon",a=shot.angle;
      const {head,tail}=tracerSegment(shot,tracerPaths.get(shot),heavy?.65:1.23,heavy?.91:.88);
      traceDirection.set(head.x-tail.x,head.y-tail.y,head.z-tail.z);
      const len=traceDirection.length(),width=heavy?.16:.064;
      if(len>.001){
        work.position.set((head.x+tail.x)*.5,(head.y+tail.y)*.5,(head.z+tail.z)*.5);
        work.quaternion.setFromUnitVectors(forwardAxis,traceDirection.multiplyScalar(1/len));
        work.scale.set(width,width,len);work.updateMatrix();
        trails.add(work.matrix,color.set(heavy?0xf48a45:0x73d9ef));
      }
      add(motes,heavy?0xffdc90:0xe1feff,head.x,head.y,head.z,heavy?.18:.063,heavy?.18:.063,heavy?.24:.21,0,a,0);
    }
    drawEffects(dt,flashes);
    if(!reduced)for(const s of ashSeeds){
      const u=(clock*s.rate+s.t)%3.0;
      const f=Math.sin(Math.PI*u/3),r=(.021+s.rate*.016)*f;
      add(motes,stage.dust,s.x+Math.sin(s.t+u)*u*.11,-.43+u*.86,s.z,r,r*1.75,r);
    }
    painter.flush();for(const b of [blobs,ring,trails,motes,bars])b.flush();
    warnings.flush();renderer.render(scene,cam);
  }
  function dispose(){
    clearTransient();
    const geometries=new Set(),materials=new Set(),textures=new Set();
    const collect=o=>{
      if(o.geometry)geometries.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(m){materials.add(m);if(m.map)textures.add(m.map);}
      }
    };
    scene.traverse(collect);hero.group.traverse(collect);
    for(const v of numberMaps.values())textures.add(v);
    for(const set of [geometries,materials,textures]) for(const item of set)item.dispose?.();
    renderer.dispose();
  }
  return {render,pick,dispose, getStats: () => ({drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,pixelRatio:dpr})};
}

import { arenaLayout } from "./arena-layout.js";
import { addDeck, seeded } from "./foundry-deck.js";

const TAU=Math.PI*2;
// The depot and its underground works use the same castings. Copper is the live feeder.
const soot=0x202827, iron=0x363e3d, casting=0x505852, rim=0x72766a;
const oxhide=0x655140, copper=0x9e7051, aged=0x9a8866, honey=0xe2ae75;
const wells={yard:3.7,pumps:4.80,furnace:6.65,vault:7.70,throne:9.25};

export function createRoomLighting(THREE,scene){
  const hemi=new THREE.HemisphereLight(0xd6e3e4,0x968577,1.30);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffddb1,2.36);sun.position.set(-9,15,-10);scene.add(sun);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-21,right:21,top:19,bottom:-19,far:70});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.025;sun.shadow.bias=-.00035;
  const edge=new THREE.DirectionalLight(0xa7c2ca,1.16);edge.position.set(7,6,7);scene.add(edge);
  const task=new THREE.PointLight(0xffb880,73,14,2);scene.add(task);
  const side=new THREE.PointLight(0xbd9d73,33,11,2);scene.add(side);
  return stage=>{
    scene.background.setHex(stage.sky);scene.fog.color.setHex(stage.fog);scene.fog.density=stage.density;
    sun.color.setHex(stage.sun);edge.color.setHex(stage.rim);
    task.color.setHex(stage.gate);const exit=arenaLayout(stage.wave).exit;
    task.position.set(exit.x,2.5,exit.z-2);task.intensity=stage.key==="furnace"?105:63;
    side.color.setHex(stage.key==="pumps"?0x80aea6:0xdd9b62);
    side.position.set(stage.key==="pumps"?7:-8,1.65,stage.key==="pumps"?0:-2);
  };
}

function architecture(THREE) {
  const geo={
    box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(1,1,1,16),
    ring:new THREE.TorusGeometry(1,.10,7,32),nut:new THREE.CylinderGeometry(1,1,1,8),
  };
  const metal=new THREE.MeshStandardMaterial({roughness:.75,metalness:.25});
  const glowing=new THREE.MeshBasicMaterial();
  const dummy=new THREE.Object3D(),banks=new Map();
  function shape(key,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,lit=false){
    const id=key+(lit?"!":"");
    if(!banks.has(id))banks.set(id,{geometry:geo[key],material:lit?glowing:metal,items:[]});
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
    banks.get(id).items.push([dummy.matrix.clone(),new THREE.Color(color)]);
  }
  const box=(c,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,lit=false)=>shape("box",c,x,y,z,sx,sy,sz,rx,ry,rz,lit);
  const cyl=(c,x,y,z,r,h,rx=0,ry=0,rz=0,lit=false)=>shape("cylinder",c,x,y,z,r,h,r,rx,ry,rz,lit);
  const beam=(color,a,b,width,height=width)=>{
    const delta=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=delta.length();if(len<.001)return;
    const angles=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.multiplyScalar(1/len)));
    box(color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,len,height,angles.x,angles.y,angles.z);
  };
  function wire(c,a,b,r){
    const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length();if(len<.001)return;
    const e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.multiplyScalar(1/len)));
    cyl(c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,e.x,e.y,e.z);
  }
  function build(group){
    for(const bank of banks.values()){
      const mesh=new THREE.InstancedMesh(bank.geometry,bank.material,bank.items.length);
      bank.items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      mesh.computeBoundingSphere();mesh.castShadow=mesh.receiveShadow=bank.material===metal;
      group.add(mesh);
    }
  }
  return {box,cyl,shape,wire,beam,build};
}

function conduit(k,points,r=.20,color=copper){
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
    if(len<.01)continue;
    k.wire(color,a,b,r);
    const joints=Math.ceil(len/1.65);
    const t0=.076/len;
    for(let q=0;q<joints;q++){
      const t=(q+.24)/joints;
      k.wire(rim,[a[0]+dx*(t-t0),a[1]+dy*(t-t0),a[2]+dz*(t-t0)],[a[0]+dx*(t+t0),a[1]+dy*(t+t0),a[2]+dz*(t+t0)],r*1.19);
    }
  }
}
function column(k,x,z,from,to,w=.40) {
  k.box(iron,x,(from+to)/2,z,w,to-from,w);
  for(const d of [from+.17,to-.18])k.box(casting,x,d,z,w*1.51,.24,w*1.51);
  for(let y=from+1.38;y<to-1;y+=2.15)k.box(oxhide,x,y,z,w*1.08,.12,w*1.08);
}
function truss(k,a,b,y,z,height=.65,separation=1.65,color=casting){
  for(const h of [y-height*.5,y+height*.5])k.box(color,(a+b)*.5,h,z,b-a,.15,.34);
  const n=Math.ceil((b-a)/separation);
  for(let j=0;j<n;j++){
    const x=a+j*(b-a)/n,xx=a+(j+1)*(b-a)/n;
    k.beam(j%4===0?oxhide:color,[x,y-height*.5,z],[xx,y+height*.5,z],.095,.15);
    k.beam(color,[xx,y+height*.5,z],[xx,y-height*.5,z],.10,.18);
  }
}
function workLamp(k,x,y,z,color=honey){
  k.box(soot,x,y,z,.54,.28,.30);k.box(color,x,y-.023,z+.162,.38,.105,.043,0,0,0,true);
}
function gasket(k,x,y,z,r,face=true){
  k.shape("ring",casting,x,y,z,r,r,.67,face?0:Math.PI/2);
  for(let j=0;j<8;j++){
    const a=j*TAU/8,dx=r*Math.cos(a),d=r*Math.sin(a);
    k.cyl(aged,x+dx,y+(face?d:.08),z+(face?.08:d),.044+r*.014,.091,face?Math.PI/2:0);
  }
}
function pressureWheel(k,x,y,z,r){
  gasket(k,x,y,z,r);
  for(let j=0;j<3;j++)k.box(oxhide,x,y,z+.025,r*1.81,.075,.09,0,0,j*Math.PI/3);
  k.cyl(copper,x,y,z+.10,r*.22,.19,Math.PI/2);
}
function addServiceBed(THREE,group,pit){
  const c=document.createElement("canvas");c.width=c.height=384;
  const g=c.getContext("2d"),rand=seeded(927);
  g.fillStyle="#1d2525";g.fillRect(0,0,384,384);
  for(let j=0;j<4;j++)for(let i=0;i<3;i++){
    const x=i*128,z=j*96,gradient=g.createLinearGradient(x,z,x+128,z+96);
    gradient.addColorStop(0,(i+j)%3?"#252d2c":"#2a302d");gradient.addColorStop(1,"#242b2b");
    g.fillStyle=gradient;g.fillRect(x+1,z+1,126,94);
    g.fillStyle="#373d37";g.fillRect(x+2,z+93,124,1);
    for(const d of [5,121]){g.fillStyle="#4b4a3c";g.fillRect(x+d,z+6,1.8,1.8);}
  }
  for(let i=0;i<1600;i++){
    g.fillStyle=i%2?"rgba(112,113,89,.11)":"rgba(6,16,19,.15)";
    g.fillRect(rand()*384,rand()*384,rand()*5.3+1,.7+rand());
  }
  for(const side of [0,1]){
    const x=78+side*190;g.fillStyle="#161e20";g.fillRect(x,0,13,384);
    for(let y=0;y<384;y+=6){
      g.fillStyle="#43473d";g.fillRect(x+1,y,11,1.85);g.fillStyle="#303933";g.fillRect(x+1,y+2,11,1.3);
    }
  }
  for(let n=0;n<15;n++){
    const x=rand()*384,y=rand()*384,r=rand()*38+8;
    const pool=g.createRadialGradient(x,y,0,x,y,r);pool.addColorStop(0,"rgba(11,20,22,.36)");pool.addColorStop(1,"rgba(10,19,21,0)");
    g.fillStyle=pool;g.fillRect(x-r,y-r,r*2,r*2);
  }
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(90/8,70/8);
  const bed=new THREE.Mesh(new THREE.PlaneGeometry(90,70),new THREE.MeshStandardMaterial({map,roughness:.88,metalness:.09}));
  bed.rotation.x=-Math.PI/2;bed.position.set(0,-pit-.062,-3);bed.receiveShadow=true;group.add(bed);
}
function shaftWorks(k,pit){
  // Lower freight galleries pass under the same structural bents on every level.
  // The low-lit track bed is several metres below the playable steel, including in cutouts.
  for(const x of [-14.70,-8.3,8.3,14.70]){
    for(const d of [-.84,.84]){
      k.box(0x414946,x+d,-pit+.08,-1,.11,.16,41);
      k.box(0x5a5f55,x+d,-pit+.169,-1,.071,.023,41);
    }
    for(let z=-19;z<17;z+=1.15)k.box(0x373d3b,x,-pit+.012,z,2.30,.13,.21);
  }
  for(const s of [-1,1]){
    for(const z of [-13.0,-8.4,-3.8,.8,5.4,10]){
      const x=s*14.1;
      column(k,x,z,-pit,-1.85,.39);
      k.beam(0x414844,[x,-pit+.43,z],[x,-2.04,z+3.98],.12,.14);
      k.box(0x545950,x,-2.0,z,.32,.24,4.66);
      if(z<7)k.box(0xb19871,x-s*.19,-2.27,z,.065,.08,.39,0,0,0,true);
    }
    conduit(k,[[s*14.8,-2.55,-18],[s*14.8,-2.55,13]],.22,0x595146);
    conduit(k,[[s*15.3,-2.98,-18],[s*15.3,-2.98,13]],.11,0x434b46);
  }
  // Pipeline inspection galleries hang between the deep tracks and the elevated return pipes.
  for(const side of [-1,1]){
    const x=side*12.25;
    for(const z of [-9.5,-4.35,.8,5.95]){
      const y=-pit*.64;
      k.box(iron,x,y,z,1.10,.21,4.52);
      for(let j=-6;j<=6;j++)k.box(casting,x,y+.13,z+j*.34,1.07,.066,.12);
      for(const a of [-1.59,1.59])k.box(oxhide,x+side*.56,y+.44,z+a,.077,.86,.097);
      k.box(aged,x+side*.56,y+.79,z,.073,.067,4.34);
      k.beam(0x424a43,[x+side*.42,y-.14,z],[side*14.1,y-.95,z],.12,.14);
    }
  }
  k.box(iron,0,-.81,-16.13,49,.33,2.34);
  for(let x=-23;x<24;x+=2.1){
    k.box(casting,x,-.47,-15.10,.14,.74,.14);
    if(Math.abs(x)%4<2)k.box(0xa6916e,x,-.97,-14.92,.48,.082,.06,0,0,0,true);
  }
  k.box(oxhide,0,-.11,-15.10,49,.082,.084);
  // Gaps between the rear bays show the next level of steelwork through the haze.
  for(let j=-3;j<=3;j++){
    const x=j*6.5,z=-16.5-(Math.abs(j)%2)*.90;
    column(k,x,z,-pit,3.60+(j%2)*.35,.54);
    k.beam(0x414644,[x,-2.70,z],[x+3.65,.72,z],.20,.25);
    for(let n=0;n<3;n++){
      k.box(iron,x+2.72,.40+n*.67,z-1.32,4.62,.14,.21);
      if(n===0)workLamp(k,x+1.1,-.48,z-.88,0xb79769);
    }
  }
  truss(k,-25,25,2.84,-16.8,.84,2.6,0x444b45);
  conduit(k,[[-27,1.72,-16.4],[27,1.72,-16.4]],.24,0x665647);
}
function receivingLift(k,stage,layout,pit){
  // Every landing docks to the same hydraulic freight lift. The final apse feeds the throne.
  const {x,z}=layout.exit, apron=stage.key==="throne";
  const near=z-(apron?2.94:2.55),w=apron?2.18:1.72;
  for(const s of [-1,1]){
    column(k,x+s*w,near,-pit,.69,.34);
    k.box(aged,x+s*w,.32,near,.43,.17,.49);
    k.box(soot,x+s*w,.68,near,.52,.31,.47);
    k.box(stage.gate,x+s*w,.71,near+.250,.33,.076,.04,0,0,0,true);
    conduit(k,[[x+s*w,-pit+.18,near],[x+s*w,-.03,near],[x+s*(w+.54),.18,near-.45]],.15);
  }
  k.box(soot,x,-.84,near,w*2,.61,.58);
  for(let j=0;j<5;j++)k.box(j%2?oxhide:casting,x+(j-2)*.42,-.47,near,.25,.17,.67,0,.21);
}

function freight(k,pit){
  // A loading crane over a parked open wagon, its rails continuing beneath the lower yard.
  const z=-9.72;
  for(const x of [-7.8,9.65]){
    for(const dz of [-1.80,0])column(k,x,z+dz,-pit,4.05,.62);
    k.beam(aged,[x-.2,.32,z],[x-.2,3.70,z-1.80],.19,.16);
    k.beam(casting,[x,.32,z-1.80],[x,3.70,z],.19,.16);
    for(const side of [-1,1]){
      k.box(soot,x+side*.20,1.87,z+.32,.070,3.35,.085);
      for(let y=.40;y<3.6;y+=.37)k.box(oxhide,x,y,z+.34,.52,.056,.12);
    }
    k.box(aged,x,1.05,z,.65,.143,.67);workLamp(k,x,2.87,z+.34);
  }
  truss(k,-8.75,10.60,3.88,z,1.03,1.35,0x877959);
  k.box(soot,-1.66,3.31,z+.02,2.55,.36,1.12);
  for(const x of [-2.41,-.95])k.cyl(casting,x,3.33,z+.61,.26,.19,Math.PI/2);
  for(const x of [-2.23,-1.11])k.wire(soot,[x,3.18,z+.14],[-1.67,1.40,z+.14],.058);
  k.cyl(oxhide,-1.67,1.23,z+.14,.56,.40);k.cyl(iron,-1.67,1.00,z+.14,.74,.14);
  // Bogies, couplings and corrugated cargo bins are mounted on real rail wagons.
  function wagon(x,z,length,y){
    k.box(iron,x,y-.46,z,2.45,.32,length+.25);
    for(const side of [-1,1]){
      for(const end of [-1,1])k.cyl(soot,x+side*.96,y-.74,z+end*length*.33,.42,.28,0,0,Math.PI/2);
      k.box(oxhide,x+side*1.15,y+.23,z,.17,1.17,length);
      k.box(aged,x+side*1.15,y+.85,z,.215,.09,length+.05);
      for(let t=-length*.46;t<length*.48;t+=.80)k.box(casting,x+side*1.24,y+.21,z+t,.09,1.13,.13);
    }
    for(const end of [-1,1])k.box(oxhide,x,y+.21,z+end*length*.48,2.40,1.17,.12);
    k.box(soot,x,y-.12,z,2.23,.14,length-.26);
    for(let t=-length*.33;t<length*.42;t+=1.44){
      k.box(0x5c6159,x-.13,y+.20,z+t,1.73,.71,1.08);
      k.box(copper,x-.13,y+.58,z+t+.26,1.74,.056,.10);
    }
  }
  wagon(-9.65,-5.52,4.55,-1.23);wagon(10.10,4.45,4.78,-2.0);
  for(const x of [-9.64,10.12])for(const d of [-.95,.95])k.box(casting,x+d,-2.26,-2,.12,.19,19);
  for(let j=0;j<5;j++){
    const x=-14.1+j*5.65,z=-19.0-(j%2)*1.8,h=2.5+(j%3)*.93;
    k.box(iron,x,-1.05,z,3.82,2.10,2.9);
    k.cyl(casting,x+.72,h/2,z,.60,h);
    for(let n=0;n<3;n++)k.cyl(oxhide,x+.72,h-.42-n*.45,z,.64,.105);
  }
  conduit(k,[[-13.8,-1.38,6.8],[-13.8,-1.38,-7.9],[-11.35,-1.38,-10.36],[7.1,-1.38,-10.36]],.24);
}
function cooling(k,pit,group,THREE){
  // Intake, heat exchanger and return headers are plumbed together around the dogleg.
  const enamel=0x566d64, pale=0x829184, green=0x94caba;
  const hubs=[];
  for(const [x,z,dir] of [[-5.1,-10.65,1],[6.7,-5.05,-1]]){
    const y=dir>0?1.22:-.34,r=dir>0?1.73:1.41;
    k.box(soot,x,y,z-.53,r*2.44,r*2.46,.64);
    k.box(enamel,x,y,z-.14,r*2.26,r*2.31,.38);
    k.cyl(soot,x,y,z+.12,r,.35,Math.PI/2);
    gasket(k,x,y,z+.37,r*1.04);
    const rotor=new THREE.Group(),v=architecture(THREE);
    for(let i=0;i<9;i++){
      const a=i*TAU/9;
      v.box(pale,Math.sin(a)*r*.54,Math.cos(a)*r*.54,0,r*.23,r*.67,.13,.23,0,-a+.40);
    }
    v.cyl(aged,0,0,.10,r*.21,.22,Math.PI/2);v.build(rotor);rotor.position.set(x,y,z+.355);group.add(rotor);hubs.push(rotor);
    for(const s of [-1,1]){
      column(k,x+s*r*.88,z-.43,-pit,y-r*.69,.46);
      workLamp(k,x+s*r*.92,y+r*1.17,z,green);
      k.box(rim,x+s*r*1.14,y,z-.01,.12,r*2.36,.42);
    }
    conduit(k,[[x+r*.79,y+r*.72,z-.84],[x+r*1.52,y+r*1.43,z-1.13],[10.85,y+r*1.43,z-1.13]],.21,enamel);
  }
  for(const [x,z] of [[-8.7,3.71],[-7.75,6.6],[6.30,-8.95]]){
    const y=-1.58;
    k.cyl(iron,x,y-.13,z,.91,2);k.cyl(enamel,x,y,z,.84,1.84);
    for(let j=0;j<4;j++)k.cyl(casting,x,y-.72+j*.47,z,.91,.096);
    k.cyl(aged,x,y+.82,z,.83,.19);k.cyl(soot,x,y+.98,z,.49,.15);
    pressureWheel(k,x,y+.40,z+.87,.33);
    conduit(k,[[x,y-1.12,z],[x,y-1.60,z],[x+1.12,y-2.55,z],[x+2.74,y-2.55,z]],.22,enamel);
  }
  for(const x of [-11.5,9.7]){
    const z=x>0?-4.55:5.64;
    k.box(iron,x,-2.15,z,1.85,.65,4.4);
    for(let j=0;j<19;j++)k.box(rim,x,-1.77,z-1.95+j*.22,1.49,.11,.095);
  }
  conduit(k,[[-13.8,-1.91,8],[-8.74,-1.91,8],[-8.74,-1.91,2.2],[-10.6,-1.91,.35],[-10.6,-1.91,-9.58],[-5.88,-1.91,-9.58]],.25);
  group.userData.animate=t=>hubs.forEach((r,i)=>{r.rotation.z=t*(i?-.54:.42);});
}

function hotRace(THREE,group){
  const c=document.createElement("canvas");c.width=c.height=640;
  const g=c.getContext("2d"),image=g.createImageData(c.width,c.height);
  const rand=seeded(319),n=48,noise=Array.from({length:n*n},rand);
  function sm(x,y){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    const ux=u*u*(3-2*u),vy=v*v*(3-2*v),at=(x,y)=>noise[((x%n+n)%n)+n*((y%n+n)%n)];
    return (at(i,j)*(1-ux)+at(i+1,j)*ux)*(1-vy)+(at(i,j+1)*(1-ux)+at(i+1,j+1)*ux)*vy;
  }
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
    const dx=x-320,dy=y-320,r=Math.hypot(dx,dy)/320;
    if(r<.76||r>1.02)continue;
    const a=Math.atan2(dy,dx),flow=sm(dx/16+23,dy/16+17)*.71+sm(dx/5+4,dy/5+11)*.29;
    const vein=Math.exp(-7*Math.abs(Math.sin(r*72+flow*5+3*Math.cos(6*a))));
    const heat=.26+flow*.39+vein*.33+Math.sin(a*4)*.06;
    const i=4*(x+y*640);
    image.data[i]=107+heat*139;image.data[i+1]=44+heat*108;image.data[i+2]=27+heat*38;image.data[i+3]=255;
  }
  g.putImageData(image,0,0);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  const ring=new THREE.Mesh(new THREE.RingGeometry(8.09,9.8,96),new THREE.MeshBasicMaterial({map,color:0xdfb599}));
  ring.rotation.x=-Math.PI/2;ring.position.y=-1.16;group.add(ring);
}
function smelter(k,pit,group,THREE){
  hotRace(THREE,group);
  // The deck is the tapping turntable. A refractory ring catches run-off all the way round.
  for(let j=0;j<48;j++){
    const a=j*TAU/48,x=Math.cos(a),z=Math.sin(a);
    k.box(j%5?casting:oxhide,x*9.92,-1.30,z*9.92,1.32,.61,.38,0,-a-Math.PI/2);
    if(j%4===0){
      k.box(iron,x*8.88,-1.35,z*8.88,1.94,.33,.31,0,-a);
      k.box(aged,x*9.86,-.97,z*9.86,.17,.095,.44,0,-a);
      column(k,x*9.93,z*9.93,-pit,-1.58,.52);
    }
  }
  const x=0,z=-11.50,y=1.68;
  k.cyl(soot,x,1.02,z,2.76,4.02);k.cyl(oxhide,x,1.54,z,2.58,3.35);
  for(const level of [-.22,.51,2.56,3.17])k.cyl(casting,x,level,z,2.73,.24);
  k.cyl(iron,x,3.48,z,2.50,.51);k.cyl(soot,x,3.82,z,2.11,.29);
  for(let j=0;j<12;j++){
    const a=j*TAU/12,xx=x+Math.cos(a)*2.53,zz=z+Math.sin(a)*2.53;
    k.box(iron,xx,1.57,zz,.18,2.72,.26,0,-a);
    k.cyl(copper,xx,2.76,zz,.14,.20);
  }
  // Fire door and pig-iron grid are continuous with the copper feed and smelting ring.
  k.cyl(soot,x,y,z+2.23,1.37,.65,Math.PI/2);
  gasket(k,x,y,z+2.57,1.38);
  k.cyl(0xfc9e57,x,y,z+2.59,1.17,.10,Math.PI/2,0,0,true);
  k.cyl(0xffc37a,x,y-.13,z+2.65,.91,.053,Math.PI/2,0,0,true);
  for(let j=-3;j<=3;j++){
    const dx=j*.29,h=2*Math.sqrt(1.20**2-dx**2);
    k.box(oxhide,x+dx,y,z+2.69,.11,h,.14);
  }
  k.box(iron,x,y-.38,z+2.72,2.22,.14,.15);
  for(const side of [-1,1]){
    const xx=side*10.24,zz=side<0?-1.52:2.47,by=-1.01;
    k.cyl(iron,xx,by,zz,1.03,2.65);
    k.cyl(oxhide,xx,by+.38,zz,.92,2.15);
    for(let j=0;j<4;j++)k.cyl(casting,xx,by-.3+j*.42,zz,1.0,.13);
    k.cyl(soot,xx,by+1.57,zz,.79,.23);k.cyl(aged,xx,by+1.89,zz,.43,.44);
    k.box(0xe1a466,xx,by+.36,zz+.91,.48,.18,.07,0,0,0,true);
    conduit(k,[[xx,by-1.04,zz],[xx,by-1.04,-5.4],[side*8.5,-2.06,-7.9],[side*3.39,-2.06,-10.33]],.25);
    k.cyl(iron,side*4.89,1.68,-12.45,.83,4.65);
    for(const h of [.05,1,2.37,3.37])k.cyl(casting,side*4.89,h,-12.45,.90,.14);
    conduit(k,[[side*4.89,3.58,-12.45],[side*4.89,4.39,-12.45],[side*3.40,4.39,-12.45],[side*2.50,3.52,-12.45]],.24);
  }
}
function advanceLock(k,pit,group,THREE){
  // The split lane clears a low pinion in a real well. The spindle is never a walkable cap.
  const z=-.61;
  k.cyl(soot,0,-pit*.54,z,.71,pit*.96);
  for(let y=-pit+.81;y<-1.60;y+=.85)k.cyl(oxhide,0,y,z,.81,.17);
  k.cyl(iron,0,-1.29,z,1.40,.74);
  k.cyl(casting,0,-.88,z,1.57,.23);
  const rotor=new THREE.Group(),v=architecture(THREE);
  v.cyl(oxhide,0,0,0,1.30,.38);v.cyl(soot,0,.234,0,.90,.11);
  v.shape("ring",aged,0,.29,0,.84,.84,.51,Math.PI/2);
  for(let j=0;j<12;j++){
    const a=j*TAU/12,x=Math.cos(a),zz=Math.sin(a);
    v.box(aged,x*1.38,-.012,zz*1.38,.43,.29,.34,0,-a);
    if(j%3===0)v.box(copper,x*.48,.31,zz*.48,.56,.09,.16,0,-a);
  }
  v.shape("nut",rim,0,.34,0,.35,.16,.35);v.build(rotor);rotor.position.set(0,-.73,z);group.add(rotor);
  group.userData.animate=t=>{rotor.rotation.y=.14*t;};
  for(const side of [-1,1]){
    // The rack teeth run into the underside of each independent side gallery.
    const x=side*3.15;
    k.box(iron,x,-1.30,z,3.75,.56,.95);k.box(copper,x,-.99,z,3.56,.13,.39);
    for(let j=0;j<12;j++)k.box(casting,side*(1.47+j*.28),-.96,z+.28,.17,.17,.30);
    const xx=side*6.55,zz=-8.35;
    k.box(iron,xx,1.18,zz,1.68,3.34,1.43);
    k.cyl(oxhide,xx,1.24,zz+.80,.61,.36,Math.PI/2);pressureWheel(k,xx,1.24,zz+1.06,.54);
    k.box(aged,xx,2.77,zz,1.95,.24,1.61);
    for(const d of [-.50,.5])k.cyl(rim,xx+d,1.15,zz+.82,.067,2.77);
    k.box(iron,xx,-1.03,zz,2.05,1.08,1.91);
    conduit(k,[[x,-1.62,z],[xx,-1.62,z],[xx,-1.62,zz],[xx,1.1,zz]],.235);
  }
  const x=1.50,zz=-10.35;
  k.box(soot,x,1.13,zz,5.90,3.42,.95);
  for(const side of [-1,1]){
    const xx=x+side*1.38;
    k.box(casting,xx,1.16,zz+.53,2.61,2.96,.24);
    for(let j=0;j<7;j++){
      const y=-.02+j*.39;
      k.box(j%2?iron:0x414943,xx,y,zz+.68,2.46,.29,.12);
      k.box(oxhide,x+side*(j%2?.09:.23),y,zz+.79,.41,.27,.12);
    }
    k.box(aged,x+side*2.86,1.28,zz+.50,.27,3.52,.57);
    for(let j=0;j<4;j++)k.box(casting,x+side*2.84,.09+j*.78,zz+.82,.56,.13,.20);
  }
  k.box(iron,x,3.06,zz,6.39,.43,1.10);
  workLamp(k,x,2.94,zz+.66,0xdfb27c);
}
function machineThrone(k,pit){
  const skyIron=0x454c48,gild=0xa18a62;
  // Two inclined heavy chords bring the freight lift rails to the winding drum above the seat.
  for(const side of [-1,1]){
    const x=side*4.58,z=-9.65;
    column(k,x,z,-pit,3.78,.74);
    k.beam(iron,[x,-.46,z],[side*2.35,4.60,-10.25],.56,.55);
    k.beam(gild,[x,-.15,z+.33],[side*2.32,4.56,-9.97],.15,.12);
    for(let i=0;i<3;i++){
      const xx=side*(5.65+2.2*i),zz=-6.88-i*.63;
      k.cyl(iron,xx,.32,zz,.67,1.56);
      for(const y of [-.38,.22,.91])k.cyl(oxhide,xx,y,zz,.72,.10);
      k.cyl(rim,xx,1.20,zz,.50,.36);k.cyl(soot,xx,1.44,zz,.59,.15);
      k.cyl(0xe6b173,xx,1.53,zz,.34,.065,0,0,0,true);
      conduit(k,[[xx,-.49,zz],[xx,-1.41,zz],[side*3.65,-1.41,-10.0]],.18);
    }
    // The stepped cuts on both shoulders reveal descending counterweights and their cables.
    for(let i=0;i<3;i++){
      const xx=side*(5.35+2.62*i),zz=6.02-2.08*i;
      k.box(iron,xx,-3.12,zz,1.04,2.2,.98);
      for(let j=0;j<5;j++)k.box(casting,xx,-3.92+j*.38,zz,1.23,.13,1.19);
      for(const d of [-.31,.31])k.wire(oxhide,[xx+d,-2,zz],[xx+d,-.39,zz],.056);
      k.cyl(aged,xx,-.59,zz,.38,.77,0,0,Math.PI/2);
    }
  }
  const z=-9.72;
  for(let j=0;j<4;j++){
    k.box(j%2?iron:skyIron,0,-.32+j*.21,z-j*.14,6.45-j*.57,.31,2.45-j*.29);
    k.box(aged,0,-.17+j*.21,z+1.23-j*.285,6.44-j*.58,.052,.083);
  }
  k.box(casting,0,.88,z+.26,2.04,.81,1.25);k.box(soot,0,2.14,z-.17,2.19,2.72,.51);
  for(const side of [-1,1]){
    const x=side*1.15;
    k.box(gild,x,1.34,z+.47,.36,.24,1.18);k.box(iron,x,.93,z+.98,.29,.73,.31);
    for(let j=0;j<3;j++){
      const xx=side*(.50+.43*j),h=2.64-.42*j;
      k.box(gild,xx,1.39+h*.5,z-.50,.18,h,.27,0,0,-side*.22);
    }
  }
  const y=3.47,zz=-10.69;
  k.cyl(soot,0,y,zz-.17,2.22,.62,Math.PI/2);
  k.shape("ring",oxhide,0,y,zz+.21,2.15,2.15,.78);
  k.shape("ring",gild,0,y,zz+.32,1.87,1.87,.57);
  for(let i=0;i<16;i++){
    const a=i*TAU/16,xx=Math.sin(a),yy=Math.cos(a);
    k.box(i%4?casting:gild,xx*2.25,y+yy*2.25,zz+.10,.24,i%4?.41:.61,.48,0,0,-a);
    if(i%2===0)k.box(oxhide,xx*.96,y+yy*.96,zz+.26,.14,1.49,.18,0,0,-a);
  }
  k.shape("nut",gild,0,y,zz+.39,.52,.29,.52,Math.PI/2);
  k.cyl(0xf4c184,0,y,zz+.57,.20,.12,Math.PI/2,0,0,true);
}
const stations={yard:freight,pumps:cooling,furnace:smelter,vault:advanceLock,throne:machineThrone};

export function createDescentRoom(THREE,stage,anisotropy=1){
  const group=new THREE.Group(),kit=architecture(THREE);
  const layout=arenaLayout(stage.wave),pit=wells[stage.key];
  addDeck(THREE,group,kit,stage,layout,anisotropy,pit);
  addServiceBed(THREE,group,pit);
  shaftWorks(kit,pit);
  stations[stage.key](kit,pit,group,THREE);
  receivingLift(kit,stage,layout,pit);kit.build(group);
  return group;
}

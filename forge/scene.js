// The furnace is built in world space. Gameplay always uses X/Z, including cursor picking.
import { createHero } from "./hero.js";
import { createMonster } from "./monsters.js";
import { recordMuzzle, tracerSegment } from "./tracers.js";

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

function plateTexture(THREE) {
  return texture(THREE, 1536, 1024, (g, w, h) => {
    const rand = noise(917);
    g.fillStyle = "#18242f";
    g.fillRect(0, 0, w, h);
    const cols = 12, rows = 8, cell = 128;
    function line(x, y, dx, dy, ink, weight = 1) {
      g.lineWidth = weight;
      g.strokeStyle = ink;
      g.beginPath(); g.moveTo(x,y); g.lineTo(dx,dy); g.stroke();
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * cell, y = j * cell, tint = Math.floor(rand()*8);
      const shade = g.createLinearGradient(x,y,x+112,y+135);
      shade.addColorStop(0, 'rgb('+[61+tint,74+tint,84+tint].join(',')+')');
      shade.addColorStop(1, 'rgb('+[48+tint,60+tint,70+tint].join(',')+')');
      g.fillStyle = shade; g.fillRect(x+2,y+2,124,124);
      line(x+2,y+2,x+124,y+2,"#778088",1.5);
      line(x+2,y+3,x+2,y+124,"#60727d",1);
      line(x+4,y+124,x+124,y+124,"#23303a",2);
      for (const bx of [9,118]) for (const by of [10,117]) {
        g.fillStyle = "#29353b"; g.fillRect(x+bx-1,y+by-1,3.5,3);
        g.fillStyle = "#829097"; g.fillRect(x+bx-1,y+by+1,2,1);
      }
      if ((i + 2*j) % 7 === 1) {
        for (let s=0; s < 7; s++) {
          line(x+29+s*10,y+90,x+35+s*10,y+81,"#29363f",3);
          line(x+29+s*10,y+92,x+35+s*10,y+83,"#63727a",1);
        }
      }
    }
    for(let i=0;i<14000;i++) {
      g.fillStyle = rand() > .46 ? "rgba(169,175,171,.08)" : "rgba(2,13,20,.11)";
      const x=rand()*w,y=rand()*h, len=2+rand()*10;
      g.fillRect(x,y,len,rand()<.2?1.4:.65);
    }
    // Soot by the tap gate, mineral staining at the coolant returns, and rubbed paths.
    for(const [xx,yy,rx,ry,rgb,strength] of [
      [790,65,318,196,"38,25,24",.52],[220,615,140,91,"27,57,60",.26],
      [1270,383,152,112,"74,53,35",.28],[690,800,275,68,"104,105,96",.17],
      [64,875,183,129,"37,40,39",.41],[1390,913,190,98,"58,41,32",.28]
    ]) {
      g.save();g.translate(xx,yy);g.scale(rx,ry);
      const stain=g.createRadialGradient(0,0,.12,0,0,1);
      stain.addColorStop(0,"rgba("+rgb+","+strength+")");stain.addColorStop(1,"rgba("+rgb+",0)");
      g.fillStyle=stain;g.fillRect(-1,-1,2,2);g.restore();
    }
    for(let i=0;i<230;i++) {
      const x=rand()*w,y=rand()*h,len=3+rand()*14;
      line(x,y,x+len,y+len*.45,rand()<.5?"rgba(170,160,143,.19)":"rgba(29,37,40,.3)");
    }
    // A heavy circular turntable, embedded in the plates.
    const midX=w/2,midY=h/2,r=293;
    for (const [radius,width,col] of [[r+15,4,"#293843"],[r+10,2,"#72818a"],
      [r,5,"#243640"],[r-4,2,"#677a84"],[r-33,2,"#65757a"],[r-38,3,"#2d3e49"]]) {
      g.beginPath();g.strokeStyle=col;g.lineWidth=width;g.arc(midX,midY,radius,0,TAU);g.stroke();
    }
    for(let i=0;i<96;i++){
      const a=i*TAU/96, long=i%4===0;
      line(midX+Math.cos(a)*(r+2),midY+Math.sin(a)*(r+2),
        midX+Math.cos(a)*(r+(long?12:7)),midY+Math.sin(a)*(r+(long?12:7)),
        long?"#9c8870":"#53666f",long?4:2);
    }
    for(let i=0;i<12;i++){
      const a=(i+.5)*TAU/12, xx=midX+Math.cos(a)*(r-19), yy=midY+Math.sin(a)*(r-19);
      g.beginPath();g.fillStyle="#263641";g.arc(xx,yy,5,0,TAU);g.fill();
      line(xx-2,yy+2,xx+2,yy-2,"#849096",1.4);
    }
    // Recessed access hatches and diagonal power feeds break up repeat tiling.
    for(const [xx,yy,side] of [[281,267,1],[1252,265,-1],[277,760,1],[1250,760,-1]]) {
      g.save();g.translate(xx,yy);
      const top=yy<h/2?1:-1;
      for(const [stroke,size] of [["#2c3c47",8],["#65737b",2]]) {
        g.beginPath();g.strokeStyle=stroke;g.lineWidth=size;
        g.moveTo(-side*104,-top*50);g.lineTo(0,-top*50);g.lineTo(side*45,0);
        g.lineTo(side*123,0);g.stroke();
      }
      g.beginPath();g.strokeStyle="#394e58";g.lineWidth=4;g.moveTo(-side*98,-top*56);g.lineTo(side*5,-top*56);g.lineTo(side*48,-top*9);g.lineTo(side*121,-top*9);g.stroke();
      const dialY=top*8, dialX=-side*35;
      for(const [r,fill] of [[34,"#303f48"],[31,"#728086"],[28,"#354651"],[24,"#495962"]]){
        g.beginPath(); for(let i=0;i<8;i++){const a=(i+.5)*TAU/8;const x=dialX+Math.cos(a)*r,y=dialY+Math.sin(a)*r;if(i===0)g.moveTo(x,y);else g.lineTo(x,y);}g.closePath();g.fillStyle=fill;g.fill();
      }
      for(let i=-2;i<=2;i++)line(dialX-13,dialY+i*5,dialX+13,dialY+i*5,"#273946",2.5);
      g.restore();
    }
    for(const [xx,yy] of [[72,430],[w-118,540],[146,179],[w-224,852]]) {
      g.fillStyle="#273742";g.fillRect(xx,yy,61,22);
      line(xx,yy+23,xx+61,yy+23,"#768087",1.8);
      for(let k=0;k<7;k++){
        line(xx+3+k*8,yy+19,xx+8+k*8,yy+5,"#69787c",3);
        line(xx+5+k*8,yy+19,xx+10+k*8,yy+5,"#394951",2);
      }
    }
    for(const k of [0,1,2,3]){
      const xx=k%2?w-205:143, yy=k<2?55:h-70;
      g.fillStyle="#3c483e";g.fillRect(xx,yy,62,15);
      for(let q=0;q<6;q++)line(xx+3+q*10,yy+13,xx+10+q*10,yy+2,"#a18a55",4);
    }
    g.save();g.translate(midX,midY);
    for(const flip of [-1,1]){
      g.save();g.scale(flip,1);g.fillStyle="rgba(164,154,119,.27)";
      g.beginPath();g.moveTo(-4,27);g.lineTo(-50,-7);g.lineTo(-50,-19);
      g.lineTo(-31,-14);g.lineTo(-4,6);g.closePath();g.fill();
      g.beginPath();g.moveTo(-5,-4);g.lineTo(-27,-21);g.lineTo(-19,-29);
      g.lineTo(-5,-16);g.closePath();g.fill();g.restore();
    } g.restore();
    for(const y of [22,h-22]) {
      line(19,y,w-19,y,"rgba(167,128,76,.63)",5);
      for(let x=32;x<w-32;x+=26) line(x,y-3,x+7,y+3,"rgba(43,51,53,.9)",5);
    }
    for(const x of [22,w-22]) {
      line(x,21,x,h-21,"rgba(126,137,126,.6)",3);
      for(let y=35;y<h-28;y+=24) line(x-3,y,x+3,y+5,"#33434b",4);
    }
    for(const i of [0,1,2,3]) {
      g.save();g.translate(i%2?w-93:93,i<2?85:h-85);
      g.scale(i%2?-1:1,i<2?1:-1);
      for(let p=0;p<5;p++) line(p*18,0,p*18+10,-14,"rgba(200,158,84,.52)",7);
      g.restore();
    }
    const edge = g.createRadialGradient(w/2,h*.49,220,w/2,h*.5,920);
    edge.addColorStop(0,"rgba(2,16,28,0)");edge.addColorStop(.75,"rgba(8,18,27,.04)");edge.addColorStop(1,"rgba(6,13,22,.27)");
    g.fillStyle=edge;g.fillRect(0,0,w,h);
  });
}

function buildFoundry(THREE, scene) {
  const geo = {
    box:new THREE.BoxGeometry(1,1,1),
    pipe:new THREE.CylinderGeometry(1,1,1,12),
    ring:new THREE.TorusGeometry(1,.115,7,32),
    cog:new THREE.CylinderGeometry(1,1,1,10),
    rock:new THREE.DodecahedronGeometry(1,0),
  };
  const stock = new THREE.MeshStandardMaterial({color:0xffffff,roughness:.78,metalness:.24});
  const lamp = new THREE.MeshBasicMaterial({color:0xffffff});
  const banks = new Map();
  const dummy = new THREE.Object3D();
  function shape(key, colour, x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,glow=false) {
    const name=key+(glow?"!":"");
    if(!banks.has(name)) banks.set(name,{geometry:geo[key],material:glow?lamp:stock,items:[]});
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
    banks.get(name).items.push([dummy.matrix.clone(), new THREE.Color(colour)]);
  }
  const box=(c,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,g=false)=>shape("box",c,x,y,z,sx,sy,sz,rx,ry,rz,g);
  const cyl=(c,x,y,z,r,h,rx=0,ry=0,rz=0,glow=false)=>shape("pipe",c,x,y,z,r,h,r,rx,ry,rz,glow);
  const wire=(c,a,b,r)=>{
    const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),delta=to.clone().sub(from);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize());
    const e=new THREE.Euler().setFromQuaternion(dummy.quaternion);
    const mid=from.add(to).multiplyScalar(.5);
    cyl(c,mid.x,mid.y,mid.z,r,delta.length(),e.x,e.y,e.z);
  };
  const iron=0x283242, gun=0x46505c, border=0x6e7275, rust=0x845744,
    copper=0xb8804c, dark=0x151e29, cyan=0x79ddd6;
  box(0x222b36,0,-.86,0,26.5,1.26,17.9);
  box(border,0,-.23,0,25.7,.36,17.0);
  const plate = plateTexture(THREE);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(24.85,16.75),
    new THREE.MeshStandardMaterial({map:plate,roughness:.71,metalness:.18}));
  deck.rotation.x=-Math.PI/2;deck.position.y=.015;deck.receiveShadow=true;scene.add(deck);
  for(const s of [-1,1]){
    box(gun,0,-.10,s*8.60,25.5,.34,.34);
    box(gun,s*12.68,-.10,0,.32,.34,17.47);
    box(dark,0,-.55,s*8.96,27,.40,.26);
    box(dark,s*13.20,-.55,0,.28,.40,18.14);
    for(let i=-6;i<=6;i++){
      const x=i*2;
      box(i%3?gun:rust,x,-.27,s*8.80,.89,.50,.36);
      box(i%3?border:copper,x,-.04,s*8.83,.87,.09,.36);
      box(0xe9b564,x,-.15,s*9.0,.36,.047,.035,0,0,0,true);
      for (const k of [-1,1]) cyl(dark,x+k*.3,.03,s*8.8,.047,.025);
    }
    for(let i=-3;i<=3;i++){
      const z=i*2.4;
      box(gun,s*12.92,-.26,z,.43,.46,1.02);
      box(border,s*12.91,-.025,z,.43,.07,1);
      box(cyan,s*13.15,-.10,z,.04,.05,.44,0,0,0,true);
    }
  }
  // Rear boiler, its refractory arch and three armoured counterweights.
  box(0x262e38,0,.33,-11.25,25.8,1.55,2.5);
  box(gun,0,1.13,-11.4,25.7,.15,2.7);
  for(const s of [-1,1]){
    box(iron,s*3.23,2.4,-12,1.0,3.2,1.1);
    box(rust,s*3.16,3.85,-11.86,1.09,.37,1.14);
    box(border,s*3.10,1.3,-11.47,1.21,.37,1.40);
    for(const i of [0,1,2,3]) box(i%2?gun:dark,s*3.23,1.78+i*.56,-11.38,1.0,.25,.16);
    box(0x67737d,s*2.65,4.19,-11.85,1.55,.4,.85,0,0,-s*.74);
    wire(copper,[s*1.22,4.90,-11.9],[s*2.71,3.9,-11.9],.11);
    // Lateral stacks are beyond the play space.
    for (const j of [0,1]) {
      const x=s*(6.0+j*3.25), h=j?3.55:2.75;
      cyl(dark,x,h/2+.55,-12.4,1.08,h+.73);
      cyl(j?0x495c64:0x694f48,x,h/2+.69,-12.31,.95,h);
      for (let k=0;k<5;k++) cyl(k===2?rust:gun,x,.99+h*k/5,-12.31,1.05,.13);
      cyl(border,x,h+.63,-12.31,1.11,.22);
      cyl(dark,x,h+.81,-12.31,.65,.19);
      cyl(gun,x,h+1,-12.31,.40,.36);
      cyl(0x618089,x,h+1.14,-12.31,.48,.11);
      box(dark,x,1.59,-11.27,.68,.98,.13);
      box(j?0xe4a460:cyan,x,1.64,-11.187,.42,.52,.06,0,0,0,true);
      for(let k=0;k<3;k++) box(gun,x,1.48+k*.16,-11.14,.55,.035,.08);
      wire(rust,[x+.8*s,1.2,-11.95],[x+1.28*s,1.44,-11.95],.19);
    }
    for(let j=0;j<5;j++) {
      const x=s*(3.15+j*2.05);
      box(gun,x,1.05,-10.24,1.82,.28,.53);
      box(iron,x,.89,-9.97,1.88,.67,.22);
      box(border,x,.76,-9.81,.16,1.17,.23);
      box(0xe2ae70,x+.38*s,1.08,-9.83,.30,.06,.045,0,0,0,true);
    }
    // Overhead pipework, flanges and braces.
    wire(0x55616a,[s*3.6,2.1,-13.05],[s*13.05,2.1,-13.05],.32);
    wire(rust,[s*5,3.58,-13.20],[s*14,3.58,-13.20],.17);
    for(let x=3.8;x<14;x+=1.45) cyl(border,s*x,2.1,-13.05,.36,.12,0,0,Math.PI/2);
    for(let x=5;x<14;x+=2.6) cyl(copper,s*x,3.58,-13.2,.215,.08,0,0,Math.PI/2);
    // Coolant lines and gridded maintenance walkways.
    for(let row=0;row<2;row++){
      const x=s*(14.45+row*.55);
      cyl(row?rust:gun,x,-.20,0,.22,18,Math.PI/2);
      for(let j=-4;j<=4;j++) cyl(row?copper:border,x,-.2,j*1.95,.26,.10,Math.PI/2);
    }
    for(let j=-3;j<=3;j++) {
      const z=j*2.55;
      box(gun,s*15.55,-.56,z,1.06,.23,2.23);
      for(let k=0;k<8;k++) box(0x788087,s*15.55,-.39,z-.92+k*.26,1.00,.09,.10);
      box(rust,s*16.10,.20,z,.13,1.5,.15);
    }
    box(0x8c7769,s*16.1,.85,0,.12,.12,18.3);
    box(0x3f5260,s*16.1,.35,0,.09,.10,18.3);
  }
  // The thirty-tooth furnace door reads as a single silhouette behind combat.
  cyl(iron,0,2.32,-12.33,2.45,1.05,Math.PI/2);
  shape("ring",border,0,2.34,-11.73,2.26,2.26,1.15);
  shape("ring",rust,0,2.34,-11.54,1.90,1.90,1.25);
  cyl(0x502c26,0,2.32,-11.51,1.83,.27,Math.PI/2);
  cyl(0xe46d3d,0,2.32,-11.32,1.55,.18,Math.PI/2,0,0,true);
  cyl(0xffcd70,0,2.31,-11.20,1.25,.065,Math.PI/2,0,0,true);
  for(let i=0;i<24;i++){
    const a=i*TAU/24;
    box(i%3?gun:copper,Math.cos(a)*2.18,2.34+Math.sin(a)*2.18,-11.55,.27,.34,.36,0,0,a);
  }
  for(let i=-3;i<=3;i++){
    const height=2*Math.sqrt(Math.max(.09,1.60*1.60-i*i*.42*.42));
    box(i%2?rust:gun,i*.42,2.32,-11.16,.115,height,.15);
  }
  for(const y of [1.75,2.86]) box(rust,0,y,-11.10,2.83,.11,.15);
  // Piston headers, handwheels, braced power feeds and rockers silhouette the arena edges.
  for(const side of [-1,1]){
    for(const [z,h] of [[-7.5,2.1],[-2.6,1.12],[4.2,.89]]){
      const x=side*13.2;
      cyl(0x364650,x,.08,z,.52,.38);
      cyl(0x635147,x,h*.43,z,.40,h*.80);
      cyl(0xadb0a0,x,h*.71,z,.29,h*.45);
      cyl(dark,x,h*.93,z,.46,.20);
      cyl(0x65858a,x,h,z,.48,.075);
      for(const sg of [-1,1])wire(0x9a845f,[x+sg*.30,.37,z+.23],[x+sg*.30,h*.97,z+.23],.040);
      shape("ring",rust,x+side*.23,h*.68,z+.38,.27,.27,.6);
      for(let t=0;t<3;t++){
        const a=t*Math.PI/3;
        box(copper,x+side*.23,h*.68,z+.38,.51,.032,.06,0,0,a);
      }
      box(0x8b5f4b,x-.19*side,.46,z,.33,.64,.63);
      box(side===1?0xb4f6e7:0xfac486,x-.36*side,.56,z,.055,.20,.33,0,0,0,true);
    }
    for(const z of [-6.1, 6.3]) {
      const x=side*14.27;
      for(let n=0;n<3;n++)box(n%2?gun:dark,x,-.22+n*.17,z,1.20-n*.08,.18,.7);
      box(copper,x,.29,z,1.02,.10,.76);
      for(const off of [-.35,.35])cyl(iron,x+off,.35,z,.075,.045);
    }
    for(let j=0;j<3;j++){
      const x=side*(2.32+j*2.55),z=-9.56;
      box(0x323c46,x,-.13,z,.4,.33,.95);
      box(0x7c776b,x,.045,z,.42,.055,.91);
      for(const k of [-1,1])box(rust,x+k*.1,.09,z,.047,.035,.73);
    }
    // A diagonal connection from stack house into the gate.
    wire(0x645851,[side*4.48,2.14,-11.97],[side*3.56,2.78,-11.97],.16);
    wire(0x7d6751,[side*4.76,2.38,-12.0],[side*3.8,3.1,-12.0],.12);
    for(let i=0;i<6;i++){
      const a=(i+.5)*TAU/6;
      cyl(0xa58a64,side*3.22+Math.cos(a)*.26,2.9+Math.sin(a)*.26,-11.33,.04,.07,Math.PI/2);
    }
  }
  // The overhead gantries survive only on the horizon, outside the combat footprint.
  for(const [left,right,y,z] of [[-20,-4.05,5.80,-15.6],[6.4,20,5.0,-15.15]]){
    for(const h of [y-.64,y+.08])box(0x414c58,(left+right)/2,h,z,right-left,.16,.38);
    let side=1;
    for(let x=left;x+.8<right;x+=1.18){
      const end=Math.min(x+1.18,right);
      wire(0x7a6356,[x,side===1?y-.58:y+.04,z+.10],[end,side===1?y+.04:y-.58,z+.10],.068);
      side*=-1;
    }
    for(const x of [left+.50,right-.72]){
      box(dark,x,y*.5-.08,z,.43,y+.12,.56);
      box(gun,x,.16,z,.73,.38,.85);
    }
  }
  for(let j=0;j<3;j++){
    const x=-10.7+j*.57,top=6.7+j*.38;
    cyl(0x3d4853,x,top*.5,-16.1,.24,top);
    for(let i=0;i<3;i++)cyl(0x6a6561,x,top-.3-.42*i,-16.1,.275,.09);
  }
  const rigX=8.55;
  box(rust,rigX,5.21,-15.04,.68,.47,.62);
  for(const x of [rigX-.14,rigX+.14])cyl(0x98a3a1,x,4.26,-14.95,.027,1.62);
  shape("ring",copper,rigX,3.35,-14.95,.195,.22,.60);
  const rand=noise(57239);
  for(let i=0;i<36;i++){
    const x=(rand()-.5)*48,z=-15-rand()*8,h=2+rand()*5;
    box(i%4?0x253342:0x384551,x,h*.5-.2,z,.45+rand()*1.55,h,1+rand()*2);
    if(i%3===0) cyl(0x526372,x,h-.35,z,.36,1.3);
  }
  for(let i=0;i<27;i++){
    const s=i%2?1:-1,x=s*(15.05+rand()*6),z=rand()*20-10;
    const r=.20+rand()*.75;
    shape("rock",i%4?0x394450:0x6e5148,x,-1.08,z,r,r*.73,r*1.3,rand(),rand());
  }
  box(0x131e2b,0,-1.48,0,57,.25,49);
  for(const bank of banks.values()) {
    const mesh=new THREE.InstancedMesh(bank.geometry,bank.material,bank.items.length);
    bank.items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m); mesh.setColorAt(i,c);});
    mesh.computeBoundingSphere();mesh.castShadow=bank.material===stock;mesh.receiveShadow=bank.material===stock;scene.add(mesh);
  }

  // A slow-moving emissive clinker pattern in the channels.
  const moltenMat=new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0}},
    vertexShader:`varying vec3 vWorld;void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 vWorld;uniform float uTime;
      float hash(vec2 p){return fract(sin(dot(p,vec2(72.3,209.1)))*43758.5453);}
      float sm(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);}
      void main(){vec2 p=vWorld.xz;float t=uTime*.22;float n=sm(p*2.7+vec2(t,-t))*.58+sm(p*6.1+vec2(-t,t))*.29+sm(p*12.)*.13;float vein=1.-smoothstep(.012,.115,abs(n-.49));vec3 c=mix(vec3(.32,.105,.075),vec3(.82,.32,.13),smoothstep(.30,.72,n));c=mix(c,vec3(1.,.67,.28),vein*.88);if(abs(p.x)>13.15 && abs(p.y)<9.1){c=mix(vec3(.06,.19,.22),vec3(.30,.68,.63),vein*.66+n*.25);}gl_FragColor=vec4(c,1.);}`
  });
  function lava(x,z,w,h){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),moltenMat);
    m.rotation.x=-Math.PI/2;m.position.set(x,-.79,z);scene.add(m);
  }
  lava(0,-9.58,27.2,1.26);lava(0,9.62,27.2,1.45);
  lava(-13.83,0,1.16,19.6);lava(13.83,0,1.16,19.6);
  const fireMaterial=new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0},uHeat:{value:1}},
    vertexShader:`varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUV;uniform float uTime;uniform float uHeat;
    float hash(vec2 p){return fract(sin(dot(p,vec2(73.1,54.7)))*38259.414);}
    float field(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);}
    void main(){vec2 q=vUV;float n=.57*field(vec2(q.x*8.,q.y*4.-uTime*.8))+.3*field(vec2(q.x*15.,q.y*9.-uTime*1.15))+.13*field(q*25.);
    float heat=clamp(1.13-q.y*.76+n*.40+sin(8.*q.x+uTime*.6)*.055,0.,1.);
    vec3 shade=mix(vec3(.65,.17,.07),vec3(1.,.61,.22),smoothstep(.24,.69,heat));
    shade=mix(shade,vec3(1.,.86,.55),smoothstep(.69,.95,heat));gl_FragColor=vec4(shade*uHeat,1.);}`
  });
  const core=new THREE.Mesh(new THREE.CircleGeometry(1.51,48),fireMaterial);
  core.position.set(0,2.32,-11.15);scene.add(core);
  return {plate,update(t,wave){moltenMat.uniforms.uTime.value=t;fireMaterial.uniforms.uTime.value=t;fireMaterial.uniforms.uHeat.value=wave===3?1.05:1;}};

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
    const rim=type==="summon"?[.74,.28,.98]:[.98,.38+.18*pct,.13];
    const fill=type==="summon"?[.060,.013,.085]:[.065+.037*pct,.014,.012];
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
        edge(p[i],p[(i+1)%p.length],.078,rim);
      }
      for(let k=.40;k<length+.12;k+=.81){
        edge(at(-h*.38,k-.22),at(0,k+.06),.056,k/length<=pct?rim:inner);
        edge(at(0,k+.06),at(h*.38,k-.22),.056,k/length<=pct?rim:inner);
      }
      return;
    }
    const half=type==="sweep"?plan.arc:Math.PI, n=type==="sweep"?23:48;
    const origin=[x,z];
    const ringPoint=(a,r)=>[x+Math.sin(angle+a)*r,z+Math.cos(angle+a)*r];
    for(let i=0;i<n;i++){
      const a=-half+2*half*i/n,b=-half+2*half*(i+1)/n;
      const pa=ringPoint(a,radius),pb=ringPoint(b,radius);
      tri(origin,pa,pb,fill);edge(pa,pb,.085,rim);
      if(pct>.05)edge(ringPoint(a,radius*pct),ringPoint(b,radius*pct),.055,inner);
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
      const cap=["BoxGeometry","SphereGeometry","ConeGeometry","DodecahedronGeometry","CylinderGeometry"].includes(geo.type)?256:16;
      drawGroups.set(key,pool(THREE,scene,geo,material,cap));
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
  const hemi=new THREE.HemisphereLight(0xc9e5fc,0x9a796c,1.32);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffdab0,2.50);sun.position.set(-9,15,-10);scene.add(sun);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-20,right:20,top:18,bottom:-18,far:66});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.025;sun.shadow.bias=-.00035;
  const edgeLight=new THREE.DirectionalLight(0x83d6ef,1.24);edgeLight.position.set(7,6,6);scene.add(edgeLight);
  const gateLight=new THREE.PointLight(0xff8849,115,16,2);gateLight.position.set(0,2.7,-9.15);scene.add(gateLight);
  const coolantLight=new THREE.PointLight(0x5fd7e6,46,14,2);coolantLight.position.set(-10,1.55,-1.1);scene.add(coolantLight);
  const foundry=buildFoundry(THREE,scene);
  foundry.plate.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());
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
  // Each light decal is attached to the floor and cannot conceal a hazard or an actor.
  function lightPool(x,z,w,h,c,op) {
    const mesh=new THREE.Mesh(plane,basic({map:soft,color:c,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false}));
    mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.025,z);mesh.scale.set(w,h,1);mesh.renderOrder=0;scene.add(mesh);
  }
  lightPool(0,-6.93,12,5.7,0xff8743,.26);
  lightPool(-10.8,-1.8,3.3,9.8,0x639dba,.17);
  lightPool(10.8,2.1,3.1,9.8,0x74b2c2,.17);
  const exitGate = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1,.075,8,64),basic({color:0x90fff0}));
  const veil = new THREE.Mesh(new THREE.CircleGeometry(.97,64),basic({color:0x37d5da,transparent:true,opacity:.38,depthWrite:false,side:THREE.DoubleSide}));
  exitGate.add(rim,veil);
  exitGate.scale.set(1.25,1.75,1);
  scene.add(exitGate);
  const gateHalo=new THREE.Mesh(plane,basic({map:soft,color:0xff783c,transparent:true,opacity:.36,blending:THREE.AdditiveBlending,depthWrite:false}));
  gateHalo.position.set(0,2.4,-11.01);gateHalo.scale.set(5.8,5.8,1);scene.add(gateHalo);
  // Overlapping soot-soft steam puffs live behind the rail, never in front of actors.
  const vapor=texture(THREE,96,96,(g)=>{
    const r=noise(1573);
    for(let i=0;i<17;i++){
      const x=38+r()*24,y=38+r()*20,rad=15+r()*20;
      const cloud=g.createRadialGradient(x,y,1,x,y,rad);
      cloud.addColorStop(0,"rgba(255,255,255,.33)");cloud.addColorStop(1,"rgba(255,255,255,0)");
      g.fillStyle=cloud;g.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
  });
  const steam=[];
  for(const [x,y,z,dir] of [[-6.0,3.61,-12.4,-1],[9.25,4.41,-12.4,1],[-9.25,4.41,-12.4,-1]]){
    for(let i=0;i<4;i++){
      const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:vapor,color:dir<0?0xb2cbd1:0xb5aaa0,transparent:true,opacity:0,depthWrite:false,rotation:.52*i,toneMapped:false}));
      scene.add(sp);steam.push({sp,x,y,z,dir,index:i});
    }
  }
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
    if(!active&&!fresh&&!changed)return;
    const t=clamp(Number(realDt)||0,0,.1), dt=active?t:0;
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
    cam.position.copy(base);cam.position.x+=trackX;cam.position.z+=trackZ;
    if(!reduced && settings.shake!==false && shake>.001){
      cam.position.x+=Math.sin(clock*93)*shake*.50;
      cam.position.y+=Math.cos(clock*74)*shake*.32;
    }
    cam.updateMatrixWorld(true);
    exitGate.visible=Boolean(game.portal);
    if(game.portal){
      exitGate.position.set(game.portal.x,1.75,game.portal.z);
      veil.material.opacity=reduced?.38:.38+.12*Math.sin(clock*3);
    }
    const throne=game.wave>=4;
    scene.background.setHex(throne?0x21192d:0x182a38);
    scene.fog.color.setHex(throne?0x452d53:0x273948);
    edgeLight.color.setHex(throne?0xc59dfb:0x83d6ef);
    foundry.update(reduced?0:clock,game.wave);
    for(const puff of steam){
      const u=((reduced?.7:clock*.19)+puff.index*.25+(puff.dir>0?.16:0))%1;
      const size=.42+1.4*u;
      puff.sp.position.set(puff.x+puff.dir*(u*u*1.13+Math.sin(u*5)*.12),puff.y+u*2.38,puff.z);
      puff.sp.scale.set(size*1.14,size,1);puff.sp.material.opacity=.24*Math.sin(u*Math.PI);
    }
    const p=game.p;
    hero.group.position.set(p.x,0,p.z);hero.group.rotation.y=p.angle||0;hero.group.scale.setScalar(1.30);
    hero.update(p,dt,clock);
    painter.reset();painter.add(hero.group);
    for(const b of [blobs,ring,trails,motes,bars])b.reset();
    warnings.reset();
    add(blobs,0x101922,p.x+.12,.039,p.z+.17,1.65,1.13,1,-Math.PI/2);
    add(blobs,0x19202d,p.x+.31,.038,p.z+.37,1.27,1.73,1,-Math.PI/2);
    const pc=p.weapon==="cannon"?0xffc078:0x79e9df;
    halo(p.x,p.z,.53,pc);
    const dirX=Math.sin(p.angle||0),dirZ=Math.cos(p.angle||0);
    // A small forward-facing mark remains visible against both edge lights.
    for(const sign of [-1,1]){
      const a=(p.angle||0)+sign*.48;
      add(trails,pc,p.x+dirX*.71+sign*dirZ*.078,.072,p.z+dirZ*.71-sign*dirX*.078,
        .055,.055,.34,0,a,0);
    }
    const keep=new Set();
    for(const en of game.enemies||[]){
      keep.add(en.id);let item=mobs.get(en.id);
      if(!item||item.kind!==en.kind){
        if(item)item.model.dispose?.();
        item={kind:en.kind,model:createMonster(THREE,en.kind,en.throne)};
        mobs.set(en.id,item);
      }
      const m=item.model;
      m.group.position.set(en.x,.016,en.z);m.group.rotation.y=en.angle||0;
      m.group.scale.setScalar(en.kind==="hound"?1.12:en.kind==="guard"?1.06:en.throne?1.20:1);
      m.update(en,dt,clock);painter.add(m.group);
      const r=en.kind==="boss"?1.58:en.kind==="guard"?.93:.68;
      add(blobs,0x111722,en.x,.040,en.z+.065,r*2.14,r*1.62,1,-Math.PI/2);
      if(en.hp>0){
        warnings.draw(en);
        if(en.kind==="boss"&&en.exposure){
          const side=en.exposure==="flank";
          const angle=en.angle||0;
          const forward=side?-.66:.96;
          const x=en.x+Math.sin(angle)*forward,z=en.z+Math.cos(angle)*forward;
          const c=side?0xadf6ed:0xffe59b;
          const y=side?2.35:2.19;
          billboard(bars,c,x,y,z,.32,.064);
          billboard(bars,c,x,y,z,.064,.32);
        }
        if(en.kind!=="boss"&&(en.hp<en.maxHp||en.phase==="windup")){
          const y=en.kind==="guard"?2.26:1.20, w=en.kind==="guard"?1.12:.83;
          billboard(bars,0x192431,en.x,y,en.z,w+.055,.11);
          const part=clamp(en.hp/en.maxHp,0,1);
          billboard(bars,en.kind==="guard"?0xd8ac78:0xff8c84,en.x-(1-part)*w*.5,y+.008,en.z+.008,w*part,.058);
        }
      }
    }
    for(const [id,m] of mobs)if(!keep.has(id)){m.model.dispose?.();mobs.delete(id);}
    process(events,reduced,flashes,game.shots||[]);
    for(const shot of game.shots||[]){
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
      add(motes,0xffb36b,s.x+Math.sin(s.t+u)*u*.11,-.43+u*.86,s.z,r,r*1.75,r);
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

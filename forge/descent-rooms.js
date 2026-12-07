// Campaign rooms. Set dressing stays outside the 24 × 16 combat footprint.
const TAU = Math.PI * 2;

function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function createRoomLighting(THREE,scene){
  const hemi=new THREE.HemisphereLight(0xc9e5fc,0x9a796c,1.32);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffdab0,2.50);sun.position.set(-9,15,-10);scene.add(sun);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-20,right:20,top:18,bottom:-18,far:66});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.025;sun.shadow.bias=-.00035;
  const edgeLight=new THREE.DirectionalLight(0x83d6ef,1.24);edgeLight.position.set(7,6,6);scene.add(edgeLight);
  const gateLight=new THREE.PointLight(0xff8849,115,16,2);gateLight.position.set(0,2.7,-9.15);scene.add(gateLight);
  const coolantLight=new THREE.PointLight(0x5fd7e6,46,14,2);coolantLight.position.set(-10,1.55,-1.1);scene.add(coolantLight);
  return stage => {
    scene.background.setHex(stage.sky);
    scene.fog.color.setHex(stage.fog);scene.fog.density=stage.density;
    sun.color.setHex(stage.sun);edgeLight.color.setHex(stage.rim);
    gateLight.color.setHex(stage.gate);
    // Leave the light count constant to avoid recompiling character shaders at portals.
    coolantLight.color.setHex(stage.key==="throne"?0xd4aa64:0x5fd7e6);
    coolantLight.intensity={yard:0,pumps:46,furnace:46,vault:0,throne:18}[stage.key];
  };
}

export function createArchitecture(THREE) {
  const geo = {
    box:new THREE.BoxGeometry(1,1,1),
    pipe:new THREE.CylinderGeometry(1,1,1,12),
    ring:new THREE.TorusGeometry(1,.115,7,32),
    cog:new THREE.CylinderGeometry(1,1,1,10),
    rock:new THREE.DodecahedronGeometry(1,0),
    spire:new THREE.ConeGeometry(1,1,4),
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
  function build(group) {
    for(const bank of banks.values()) {
      const mesh=new THREE.InstancedMesh(bank.geometry,bank.material,bank.items.length);
      bank.items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m); mesh.setColorAt(i,c);});
      mesh.computeBoundingSphere();mesh.castShadow=bank.material===stock;mesh.receiveShadow=bank.material===stock;group.add(mesh);
    }
  }
  return {box,cyl,wire,shape,build};
}

// Author each floor in metres; the same art is also used for the 2D backplates.
function makeDeck(THREE, key) {
  const canvas = document.createElement("canvas");
  const w = canvas.width = 1250, h = canvas.height = 840;
  const g = canvas.getContext("2d");
  const rand = random(713);
  g.translate(w/2,h/2);
  g.scale(50,50);
  const line = (coords, color, width) => {
    g.beginPath();
    coords.forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y));
    g.strokeStyle=color; g.lineWidth=width; g.stroke();
  };
  const box = (x,y,w,h,color) => { g.fillStyle=color;g.fillRect(x,y,w,h); };
  const ring = (x,y,r,color,width,start=0,end=TAU) => {
    g.beginPath();g.arc(x,y,r,start,end);g.strokeStyle=color;g.lineWidth=width;g.stroke();
  };
  const dot = (x,y,r,color) => {
    g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=color;g.fill();
  };
  const hatch = (x,y,w,h) => {
    box(x,y,w,h,"#232c31");g.save();g.beginPath();g.rect(x+.05,y+.05,w-.10,h-.10);g.clip();
    for(let d=-h;d<w;d+=.36) line([[x+d,y+h],[x+d+h,y]],"#746c57",.14);
    g.restore();
  };

  const palette = {
    yard:["#62615a","#6b6a62","#565853","#828278"],
    pumps:["#3d5557","#455956","#303e42","#607477"],
    vault:["#424149","#4a474c","#2f3037","#68626a"],
    throne:["#34404a","#3c4650","#252f38","#565f63"],
  }[key];
  // Slightly uneven joints, countersunk rivets and rubbed metal in the play lane.
  box(-12.5,-8.4,25,16.8,palette[2]);
  const tileW=key==="pumps"?2.5:key==="vault"?3.2:2.05;
  const tileH= key==="vault"?1.27:2.1;
  for(let row=0;row*tileH<16.8;row++){
    const y=row*tileH-8.4;
    const shift=(key==="yard"||key==="vault")&&row%2 ? -.5*tileW : 0;
    for(let x=-12.5+shift;x<12.5;x+=tileW){
      const shade=g.createLinearGradient(x,y,x+tileW,y+tileH);
      shade.addColorStop(0,rand()<.42?palette[0]:palette[1]);shade.addColorStop(1,palette[0]);
      box(x+.025,y+.023,tileW-.05,tileH-.046,shade);
      line([[x+.04,y+tileH-.035],[x+tileW-.04,y+tileH-.035]],palette[3],.017);
      if(key!=="vault") for(const u of [.12,tileW-.12]){
        dot(x+u,y+.13,.027,palette[2]);
      }
    }
  }

  if(key==="yard"){
    // Wagon rails disappear under the portal gantry; the ties are flush with the concrete.
    for(const center of [-7.0,4.6]){
      for(let z=-8.2;z<=8.2;z+=.70) {
        box(center-1.20,z,2.4,.16,"#55564f");
        for(const side of [-1,1])box(center+side*.87-.16,z-.035,.32,.23,"#444b49");
      }
      for(const side of [-1,1]){
        const x=center+side*.87;
        box(x-.074,-8.4,.148,16.8,"#383f40");
        box(x-.04,-8.4,.056,16.8,"#8c9187");
      }
    }
    for(const side of [-1,1]){
      for(let x=-11.5;x<11.7;x+=2.2) box(x,side*7.60,.94,.07,"#a9986b");
      hatch(side<0?-11.70:8.77,5.75,2.93,.24);
      for(let z=-5.4;z<5.4;z+=2)line([[side*11.75,z],[side*10.80,z],[side*10.80,z+.46]],"#8d8a72",.055);
    }
  } else if(key==="pumps"){
    // Two vent trenches along the pipe galleries; arrowheads show the flow of water.
    for(const x of [-7.65,7.65]){
      box(x-.59,-8.4,1.18,16.8,"#23383b");
      for(let z=-8.3;z<8.4;z+=.20)box(x-.53,z,1.06,.062,"#53696b");
      for(const side of [-1,1])box(x+side*.62,-8.4,.068,16.8,"#758280");
      for(const z of [-5.9,-2.2,1.5,5.2]){
        const a=x+Math.sign(x)*1.73;
        for(const d of [0,.42])line([[a-.28,z+d],[a,z+d-.29],[a+.28,z+d]],"#819b8c",.065);
      }
    }
    for(const y of [-3.5,3.65]){
      line([[-6.98,y],[-4.5,y],[-3.9,y-.60],[3.9,y-.60],[4.5,y],[6.98,y]],"#27474a",.17);
      line([[-6.98,y],[-4.5,y],[-3.9,y-.60],[3.9,y-.60],[4.5,y],[6.98,y]],"#678e87",.034);
    }
    for(const side of [-1,1]) for(const z of [-5.0,4.8]){
      const x=side*4.2;ring(x,z,.72,"#273e43",.20);ring(x,z,.77,"#788a83",.035);
      for(let k=0;k<8;k++)dot(x+Math.cos(k*TAU/8)*.72,z+Math.sin(k*TAU/8)*.72,.039,"#909588");
      line([[x-.32,z],[x+.32,z]],"#273f45",.07);
    }
  } else if(key==="vault"){
    // Steel locking dogs are socketed into stone and lead to the rear blast shutter.
    for(const x of [-8.6,-4.0,4.0,8.6]){
      const inner=x*.32;
      line([[x,-8.4],[x,-5.4],[inner,-2.4],[inner,0]],"#323039",.28);
      line([[x,-8.4],[x,-5.4],[inner,-2.4],[inner,0]],"#75636a",.053);
    }
    for(const z of [-5.10,-.84,3.42,7.69]){
      box(-12.5,z-.12,25,.22,"#353442");box(-12.5,z-.105,25,.026,"#796d73");
      for(let x=-11.7;x<12;x+=1.45)dot(x,z,.039,"#8b7974");
    }
    for(const side of [-1,1]) for(const z of [-6.48,-2.24,2.02,6.32]){
      const x=side*10.2;box(x-.65,z-.32,1.30,.64,"#37343d");
      for(let k=-2;k<=2;k++)line([[x+k*.23-.10,z+.19],[x+k*.23+.10,z-.19]],"#81716c",.065);
    }
  } else {
    // The audience path narrows toward the crown. A broken brass inlay encircles the dais.
    const ink="#938369",mid="#746858",dark="#28333c";
    box(-3.75,-8.4,7.5,16.8,"#354452");
    for(const side of [-1,1]){
      box(side*3.82,-8.4,.085,16.8,ink);
      box(side*4.08,-8.4,.035,16.8,mid);
      for(const y of [-7,-4.5,-2,2,4.5,7]){
        const x=side*9.45;
        line([[x+side*1.15,y-.47],[x,y-.47],[x-side*.62,y+.14],[x-side*1.59,y+.14]],mid,.056);
        dot(x,y-.47,.095,mid);
      }
    }
    for(let n=0;n<12;n++){
      const a=n*TAU/12;
      ring(0,0,4.62,mid,.065,a+.033,a+TAU/12-.033);
      ring(0,0,4.49,dark,.16,a+.04,a+TAU/12-.04);
      line([[4.23*Math.sin(a),4.23*Math.cos(a)],[4.77*Math.sin(a),4.77*Math.cos(a)]],ink,.055);
    }
    ring(0,0,2.55,mid,.045);
    for(let i=0;i<8;i++){
      const a=TAU*i/8;
      line([[.47*Math.cos(a-.52),.47*Math.sin(a-.52)],[(i%2?1.59:2.18)*Math.cos(a),(i%2?1.59:2.18)*Math.sin(a)],[.47*Math.cos(a+.52),.47*Math.sin(a+.52)]],mid,.045);
    }
  }
  if(key!=="throne"){
    // Worn stencils near the transfer point repeat along the actual route.
    g.save();g.globalAlpha=.41;g.fillStyle=key==="yard"?"#c6b58b":key==="pumps"?"#aec6b5":"#b4a299";
    g.font="bold 1.18px monospace";g.translate(-2.75,4.47);g.scale(1,1.24);
    g.fillText({yard:"01",pumps:"02",vault:"04"}[key],0,0);
    g.restore();
  }
  if(key==="vault"||key==="throne"){
    for(let i=0;i<64;i++){
      const x=rand()*24-12,y=rand()*16-8,length=.22+rand()*.72;
      line([[x,y],[x+length*.35,y-.15],[x+length*.44,y-.09],[x+length,y-.34]],
        key==="vault"?"rgba(19,22,29,.36)":"rgba(151,157,156,.14)",.017+rand()*.017);
    }
  }
  if(key==="yard"||key==="pumps"){
    // Rubbed paint and droplets sit below the telegraphs.
    for(const side of [-1,1]) for(let i=0;i<80;i++){
      const y=rand()*16-8,x=side*(key==="yard"?8.2+rand()*2.4:7.50+rand()*.95);
      line([[x,y],[x+(rand()-.5)*.12,y+rand()*.28]],key==="yard"?"#726b58":"#698380",.014);
    }
    for(const side of [-1,1]){
      const x=side*11.68;line([[x,-7.79],[x,7.79]],key==="yard"?"#9c8d68":"#7b9284",.063);
      for(let y=-7.70;y<7.8;y+=.55)line([[x-.07,y],[x+.07,y+.18]],"#39454a",.061);
    }
  }
  // Weathering by hand-sized patches rather than high-contrast white noise.
  for(let i=0;i<7200;i++){
    const x=rand()*25-12.5,y=rand()*16.8-8.4;
    box(x,y,.012+rand()*.12,.009+rand()*.014,rand()<.48?"rgba(176,185,175,.12)":"rgba(12,22,29,.16)");
  }
  for(let i=0;i<35;i++){
    const x=rand()*23-11.5,y=rand()*15-7.5,r=.45+rand()*1.58;
    const patina=g.createRadialGradient(x,y,0,x,y,r);
    patina.addColorStop(0,"rgba(17,22,24,.16)");patina.addColorStop(1,"rgba(17,22,24,0)");
    box(x-r,y-r,r*2,r*2,patina);
  }
  const deck=new THREE.CanvasTexture(canvas);
  deck.colorSpace=THREE.SRGBColorSpace;
  return deck;
}

const iron=0x2e3741, steel=0x536368, seam=0x818b87, black=0x202931;
const bronze=0x967049, brass=0xbb9253, amber=0xf6c17d;

function drawYard({box,cyl,wire,shape}){
  const yellow=0xb48a4e;
  // Surface skyline. Close posts frame the sky but leave the north exit visible.
  const rand=random(43);
  for(let i=0;i<24;i++){
    const x=(i-11.5)*2.7,z=-23-rand()*7,h=2+rand()*4;
    box(0x586768,x,h*.5-1,z,1.6+rand()*2.8,h,2.6);
    if(i%4===1){
      cyl(0x726d63,x,h+1,z,.51,4);
      for(let k=0;k<3;k++)cyl(0x536267,x,h+.5+k*.7,z,.55,.11);
    }
  }
  box(0x59615e,0,-1.3,-12.2,38,1.65,7);
  // Riveted gantry running across a railhead, with a hanging lifting magnet.
  for(const x of [-11.4,9.6]){
    for(const z of [-12.2,-9.4]){
      box(steel,x,.09,z,1.13,.40,1.03);
      box(yellow,x,2.27,z,.52,4.4,.57);
      for(let k=0;k<3;k++)box(iron,x,.58+k*.32,z,.55,.13,.60);
    }
    wire(steel,[x,.57,-12.2],[x,4.15,-9.4],.12);
    wire(steel,[x,.57,-9.4],[x,4.15,-12.2],.12);
  }
  for(const y of [3.70,4.73])box(yellow,-.9,y,-9.8,23.3,.21,.70);
  for(let x=-12.4;x<10;x+=1.65){
    wire(yellow,[x,3.80,-9.53],[x+.78,4.63,-9.53],.093);
    wire(yellow,[x+.78,4.63,-9.53],[x+1.65,3.80,-9.53],.093);
  }
  box(black,-3.7,3.72,-9.77,2.65,.48,1.08);
  box(steel,-3.7,3.47,-9.65,1.66,.34,.88);
  for(const x of [-4.25,-3.15])wire(iron,[x,3.50,-9.52],[-3.70,1.73,-9.52],.043);
  cyl(bronze,-3.7,1.45,-9.52,.66,.56);
  cyl(iron,-3.7,1.18,-9.52,.79,.12);
  // Stacks of ribbed freight cases and tie-down corners.
  for(const [x,z,y,width,paint] of [[-8.1,-9.72,0,3.5,0x84624c],[-7.75,-10.5,1.07,2.82,0x647d76],[6.4,-10,0,3.4,0x526e71],[7.25,-11.5,1.07,2.75,0x947353],[13.58,-1.3,-.48,1.54,0x84735b],[-14,2.4,-.45,1.55,0x566b6c]]){
    box(paint,x,y+.54,z,width,1.04,1.54);
    for(let dx=-width*.45;dx<width*.47;dx+=.30)box(paint,x+dx,y+.54,z+.78,.068,.85,.06);
    for(const h of [.12,.94])box(iron,x,y+h,z+.81,width+.07,.09,.13);
    for(const side of [-1,1])box(seam,x+side*width*.47,y+.54,z+.82,.10,1.07,.13);
  }
  // Pulley drums, ladder and work lamps make the upper hoist readable in silhouette.
  for(const x of [-4.41,-3.04]){
    cyl(iron,x,3.90,-9.35,.29,.17,Math.PI/2);
    cyl(bronze,x,3.90,-9.22,.13,.12,Math.PI/2);
  }
  for(const x of [8.9,9.43])box(steel,x,2.3,-8.98,.055,4.25,.09);
  for(let y=.28;y<4.4;y+=.33)box(seam,9.16,y,-8.93,.58,.063,.09);
  for(const x of [-11.38,9.6]){
    box(iron,x,2.86,-9.06,.70,.49,.26);
    box(0xffdd9a,x,2.83,-8.88,.44,.21,.06,0,0,0,true);
  }
  for(const sign of [-1,1]){
    // Cable reels beside the loading platform and transverse steel ties below its lip.
    for(const z of [-5.4,3.5]){
      const x=sign*14.2;
      cyl(iron,x,.10,z,.55,1.14,0,0,Math.PI/2);
      for(const end of [-1,1])cyl(bronze,x+end*.55,.10,z,.70,.10,0,0,Math.PI/2);
      for(let i=-3;i<=3;i++)cyl(black,x+i*.123,.10,z,.57,.04,0,0,Math.PI/2);
    }
    for(let z=-7.55;z<8;z+=1.65){
      box(0x4a514f,sign*12.78,-.19,z,.66,.30,.70);
      box(seam,sign*12.9,-.07,z,.42,.07,.71);
    }
  }
  for(const x of [-13.18,13.20]){
    for(let z=-6.4;z<=7;z+=4.16){
      box(iron,x,.38,z,.14,.86,.18);box(yellow,x,.85,z,.21,.15,.20);
    }
    box(steel,x,.71,0,.09,.08,15.55);
  }
}

function drawPumps({box,cyl,wire,shape}){
  const deep=0x29414a, enamel=0x447372, light=0x85a29a, signal=0x8ae1cd;
  box(deep,0,2.4,-11.8,33,6.2,1.15);
  // A row of intake fans and a gap between the two return manifolds.
  for(const x of [-7.2,7.2]){
    box(black,x,1.65,-10.98,5.50,3.93,.78);
    box(enamel,x,1.70,-10.61,4.73,3.66,.38);
    cyl(black,x,1.75,-10.28,1.56,.39,Math.PI/2);
    shape("ring",light,x,1.75,-10.01,1.55,1.55,.87);
    shape("ring",steel,x,1.75,-10.02,1.39,1.39,.65);
    for(let i=0;i<9;i++){
      const a=TAU*i/9;
      box(0x708d86,x+Math.sin(a)*.81,1.75+Math.cos(a)*.81,-10.06,.27,1.12,.20,.14,0,-a+.23);
    }
    cyl(bronze,x,1.75,-9.89,.34,.32,Math.PI/2);
    for(const side of [-1,1]){
      box(steel,x+side*2.26,1.7,-10.25,.18,3.70,.37);
      for(const y of [.40,2.98])box(signal,x+side*1.92,y,-10.28,.33,.057,.12,0,0,0,true);
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const x=side*(2.14+i*.49);
      wire(i===1?enamel:steel,[x,.16,-9.50],[x,3.75+i*.27,-9.50],.13);
      wire(i===1?enamel:steel,[x,3.75+i*.27,-9.50],[side*15.6,3.75+i*.27,-9.50],.13);
      for(let y=.6;y<3.7;y+=1.11)cyl(0x778b83,x,y,-9.50,.17,.09);
    }
    for(const z of [-6.2,-.8,4.6]){
      const x=side*13.38;
      cyl(enamel,x,.30,z,.70,1.24);
      cyl(steel,x,.94,z,.76,.18);
      cyl(brass,x,1.13,z,.47,.22);
      shape("ring",signal,x,1.30,z,.37,.37,.22,Math.PI/2,0,0,true);
      wire(deep,[x,.20,z],[x,.18,z+3.25],.31);
    }
    for(let z=-17;z<-9;z+=3) {
      box(deep,side*12.8,3.3,z,.51,7,.49);
      box(steel,side*6.3,6.55,z,13.15,.27,.48,0,0,-side*.054);
    }
  }
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      const z=-6.2+j*5.4,x=side*13.38;
      for(const offset of [.68,1.78,2.78])cyl(steel,x,.20,z+offset,.35,.09,Math.PI/2);
      const offset=side*1.08;
      cyl(black,x+offset,-.12,z,.32,1.0);
      shape("ring",bronze,x+offset,.58,z,.39,.39,.66,Math.PI/2);
      for(let k=0;k<3;k++)box(seam,x+offset,.57,z,.71,.035,.058,0,k*Math.PI/3);
    }
    for(let n=0;n<8;n++){
      const x=side*(4.22+n*.97);box(iron,x,.09,-9.40,.74,.39,.65);
      box(light,x,.25,-9.16,.65,.055,.26);
    }
    for(let k=0;k<8;k++){
      const a=k*TAU/8; cyl(bronze,side*7.2+Math.sin(a)*1.70,1.75+Math.cos(a)*1.70,-9.98,.076,.15,Math.PI/2);
    }
  }
  box(iron,0,3.08,-10.86,3.58,.20,.38);
  for(const x of [-.79,0,.79])box(signal,x,3.06,-10.62,.42,.068,.15,0,0,0,true);
  for(let j=0;j<5;j++){
    box(j%2?0x34575a:0x263e46,0,.29+j*.67,-11.12,3.3,.30,.16);
  }
}

function drawVault({box,cyl,wire,shape}){
  const rock=0x494753, basalt=0x33353e, bevel=0x635e66;
  const rand=random(601);
  for(let j=0;j<33;j++){
    const x=(j-16)*1.1,z=-12.8-rand()*2.9,h=1+2.25*rand();
    shape("rock",j%3===0?rock:basalt,x,h*.39,z,1.52+rand()*.88,h,2.4,.32*rand(),rand(),.25*rand());
  }
  // Layered locks; a heavy split shutter with interlocking teeth closes the tunnel.
  box(basalt,0,1.51,-10.60,7.8,3.95,1.25);
  for(const side of [-1,1]){
    const x=side*1.67;
    box(0x68616a,x,1.58,-9.86,3.22,3.39,.25);
    for(let k=0;k<8;k++){
      box(k%2?0x45404c:0x554e5a,x,.13+k*.42,-9.66,3.06,.28,.14);
      box(0x393642,side*(k%2?.07:.31),.13+k*.42,-9.50,.48,.27,.18);
    }
    box(0x9c897a,side*3.54,1.52,-9.82,.27,3.75,.40);
    for(const x of [side*5.4,side*9.5]){
      box(0x635b63,x,.18,-9.76,1.69,.55,1.56);
      box(0x55505b,x,1.70,-10,1.32,2.88,1.23);
      cyl(0x8c7f76,x,2.08,-9.30,.57,.38,Math.PI/2);
      cyl(0x373743,x,2.08,-9.06,.37,.13,Math.PI/2);
      box(0xb199ad,x,2.08,-8.95,.47,.07,.05,0,0,0,true);
      for(let j=0;j<3;j++)box(bevel,x,2.74+j*.22,-10.03,1.52-j*.15,.19,1.38-j*.10);
    }
    // Cable hoists dipping between the bastions.
    for(const rail of [0,.26]){
      const z=-9.73-rail;let prev=[side*5.5,2.62+rail,z];
      for(let j=1;j<=6;j++){
        const u=j/6,now=[side*(5.5+4*u),2.62+rail-.64*Math.sin(Math.PI*u),z];
        wire(0x302e37,prev,now,.07);prev=now;
      }
    }
    for(let j=0;j<10;j++){
      const z=-8.4+j*1.91,x=side*(13.7+rand()*.65);
      shape("rock",j%2?basalt:rock,x,-.49+rand()*.56,z,1.10+rand()*.45,.82+rand()*.56,1.36,rand()*.68,rand(),rand()*.36);
    }
  }
  // Armoured buttresses descend into a rock cut on both sides of the shutter.
  for(const side of [-1,1]){
    for(const z of [-7.04,-1.37,4.28]){
      const x=side*13.03;
      cyl(0x34343f,x,-.16,z,.59,.81);
      cyl(0x726673,x,.37,z,.50,.35);
      cyl(bronze,x,.52,z,.56,.098);
      box(0xbba5c5,x,.60,z,.27,.065,.37,0,0,0,true);
      wire(iron,[x,-.56,z],[side*14.2,-2.12,z-1.12],.19);
    }
    const x=side*7.42;
    cyl(0x39333d,x,1.13,-10.05,.69,2.12);
    for(let j=0;j<6;j++)cyl(j%2?bevel:bronze,x,.40+j*.27,-10.05,.73,.072);
    box(basalt,x,.37,-9.24,1.12,.72,.35);
    for(let j=0;j<4;j++)box(0x9b8c87,x,.17+j*.12,-9.05,.84,.035,.06);
    for(const u of [3.2,3.79])box(0xafa0a4,side*u,1.68,-9.50,.055,2.76,.095);
    for(const y of [.32,.80,2.52,3.01])box(iron,side*3.53,y,-9.42,.83,.14,.15);
  }
  box(bevel,0,3.51,-9.88,7.25,.40,.65);
  box(0x534a55,0,3.82,-10.12,6.34,.29,.76);
  // A small diamond set above the gate throws a lavender reflection on the seam.
  box(bronze,0,2.14,-9.34,.93,.93,.13,0,0,Math.PI/4);
  box(0xbaa6ce,0,2.14,-9.24,.37,.37,.14,0,0,Math.PI/4,true);
}

function drawThrone({box,cyl,wire,shape}){
  const blue=0x202e3e, slate=0x394657, gild=0xb3925f, gold=0xe3b972;
  box(blue,0,2.6,-13.8,37,7,.65);
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const x=side*(4.85+j*2.88);
      box(slate,x,2.62,-13.06,.64,5.45,.66);
      box(gild,x,2.65,-12.70,.13,5.31,.09);
      wire(slate,[x,4.75,-12.85],[x-side*1.3,6.46,-12.85],.16);
    }
    for(const z of [-7.9,-3.8,1.1,6.2]){
      const x=side*13.08;
      box(gild,x,-.03,z,.78,.20,.85);
      shape("spire",slate,x,.95,z,.54,1.84,.54,0,Math.PI/4,0);
      box(gold,x,.56,z,.28,.09,.30,0,Math.PI/4,0,true);
    }
    for(let i=0;i<4;i++){
      const h=3.8-i*.50,x=side*(1.04+i*.40);
      box(gild,x,h/2+.45,-11.30,.20,h,.36,0,0,-side*.13);
    }
  }
  for(const side of [-1,1]){
    // Votive dynamos and stepped fluted columns frame the throne.
    for(const j of [0,1]){
      const x=side*(5.42+j*3.96),z=-9.93;
      box(blue,x,.12,z,1.57,.47,1.40,0,.16*side);
      cyl(slate,x,.81,z,.63,1.26);
      for(const y of [.63,1.03,1.31])cyl(gild,x,y,z,.72,.095);
      cyl(black,x,1.53,z,.78,.21);
      for(let n=0;n<8;n++){
        const a=n*TAU/8,xx=x+Math.cos(a)*.63,zz=z+Math.sin(a)*.63;
        cyl(gild,xx,1.76,zz,.047,.46);
      }
      shape("spire",0xffce82,x,1.91,z,.31,.89,.31,0,Math.PI/4,0,true);
      for(const u of [-.46,.46])box(gild,x+u*side,3.26,-12.19,.13,3.81,.13,0,0,-u*.15);
    }
    for(const z of [-5.8,-.9,4.4]){
      const x=side*13.08;
      box(blue,x,-.41,z,.8,.86,3.3);
      box(gild,x,-.02,z,.84,.07,3.38);
      for(let k=-3;k<=3;k++)box(slate,x,-.08,z+k*.42,.96,.19,.17);
    }
  }
  for(let step=0;step<4;step++){
    box(step%2?slate:blue,0,-.26+step*.23,-10.73-step*.13,7.35-step*.55,.35,2.95-step*.33);
    box(gild,0,-.14+step*.23,-9.29-step*.31,7.22-step*.55,.038,.06);
  }
  box(slate,0,1.23,-10.75,2.28,1.15,1.23);
  box(blue,0,2.82,-11.19,2.16,3.25,.53);
  for(const x of [-1.17,1.17]){
    box(gild,x,1.60,-10.32,.34,.21,1.26);
    box(slate,x,1.26,-9.85,.26,.71,.32);
  }
  // Crown of the machine king: separated cogs and a suspended golden spindle.
  shape("ring",gild,0,3.84,-11.72,2.38,2.38,.74);
  shape("ring",steel,0,3.84,-11.62,2.13,2.13,.49);
  for(let j=0;j<16;j++){
    const a=j*TAU/16;
    box(j%4?gild:gold,Math.sin(a)*2.63,3.84+Math.cos(a)*2.63,-11.67,.15,j%4?.38:.77,.28,0,0,-a);
  }
  box(gold,0,3.36,-10.78,.69,.69,.20,0,0,Math.PI/4,true);
  shape("spire",bronze,0,4.37,-11.09,.36,1.78,.36,0,Math.PI/4,0);
}

const drawRoom = {yard:drawYard,pumps:drawPumps,vault:drawVault,throne:drawThrone};

export function createDescentRoom(THREE, stage, anisotropy=1){
  const group=new THREE.Group();
  const kit=createArchitecture(THREE);
  const under=stage.key==="yard"?0x4a504e:stage.key==="pumps"?0x233d43:stage.key==="vault"?0x383840:0x283341;
  kit.box(under,0,-.57,0,25.44,.99,17.28);
  kit.box(steel,0,-.16,0,25.18,.22,17.05);
  for(const side of [-1,1]){
    kit.box(under,side*13.55,-1.36,0,2.16,.40,18.8);
    kit.box(steel,side*12.60,-.16,0,.17,.29,17.47);
  }
  const pit={yard:1.8,pumps:3.5,vault:5.3,throne:8.2}[stage.key];
  kit.box(stage.key==="yard"?0x464c4a:0x17222b,0,-pit,0,66,.32,55);
  for(const side of [-1,1]){
    for(let z=-6.85;z<7.5;z+=3.80){
      const x=side*12.87;
      kit.box(under,x,-pit*.48,z,.51,pit,.70);
      kit.wire(steel,[x,-.57,z+.4],[x,-pit+.35,z+2.95],.092);
    }
  }
  drawRoom[stage.key](kit);
  kit.build(group);
  const deckMap=makeDeck(THREE,stage.key);
  deckMap.anisotropy=anisotropy;
  const deck=new THREE.Mesh(new THREE.PlaneGeometry(25,16.8),
    new THREE.MeshStandardMaterial({map:deckMap,roughness:.84,metalness:.14}));
  deck.rotation.x=-Math.PI/2;deck.position.y=.015;deck.receiveShadow=true;
  group.add(deck);
  return group;
}

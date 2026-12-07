// The collision contour is also the cut line for the steel plate, its fascia and the pit.
const TAU = Math.PI * 2;
const PX = 57;
const W = 26, H = 18;

export function seeded(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}
function trace(g, points) {
  g.beginPath();
  points.forEach(([x,z],i) => i ? g.lineTo(x,z) : g.moveTo(x,z));
}
function loop(g, points) { trace(g,points); g.closePath(); }

function paintDeck(THREE, stage, layout) {
  const c=document.createElement("canvas");
  c.width=W*PX; c.height=H*PX;
  const g=c.getContext("2d"), rand=seeded(2801);
  g.translate(c.width/2,c.height/2);g.scale(PX,PX);
  const fill=(x,z,w,h,color)=>{g.fillStyle=color;g.fillRect(x,z,w,h);};
  const line=(points,color,width)=>{trace(g,points);g.strokeStyle=color;g.lineWidth=width;g.stroke();};
  const ring=(x,z,r,color,w,a=0,b=TAU)=>{g.beginPath();g.arc(x,z,r,a,b);g.strokeStyle=color;g.lineWidth=w;g.stroke();};
  function dot(x,z,r,color){g.beginPath();g.arc(x,z,r,0,TAU);g.fillStyle=color;g.fill();}
  function stencil(text,x,z,size,opacity=.40){
    g.save();g.translate(x,z);g.scale(1,1.17);g.fillStyle='rgba(221,201,154,'+opacity+')';
    g.font='bold '+size+'px monospace';g.textAlign='center';g.fillText(text,0,0);g.restore();
  }
  function grate(x,z,w,h,rotation=0){
    g.save();g.translate(x,z);g.rotate(rotation);
    fill(-w/2-.06,-h/2-.06,w+.12,h+.12,"#655f52");fill(-w/2,-h/2,w,h,"#282c2d");
    const count=Math.max(3,Math.round(h/.16));
    for(let i=0;i<count;i++){
      const y=-h*.5+(i+.5)*h/count;
      fill(-w*.46,y,w*.92,.059,"#484d49");fill(-w*.44,y+.035,w*.88,.021,"#666963");
    }
    g.restore();
  }
  const plateTints={
    yard:["#565752","#4e514f","#62625a"],pumps:["#4b5655","#46504f","#59625c"],
    furnace:["#56544f","#4e504e","#646159"],vault:["#505252","#484c4d","#5b605b"],
    throne:["#505354","#494e50","#5d605c"],
  }[stage.key];
  fill(-W/2,-H/2,W,H,"#323736");
  const tileW=stage.key==="vault"?2.85:2.15,tileH=stage.key==="throne"?1.28:1.63;
  for(let j=0;j*tileH<H;j++){
    const z=-H/2+j*tileH;
    for(let x=-W/2-(j%2)*tileW/2;x<W/2;x+=tileW){
      const shade=g.createLinearGradient(x,z,x+tileW,z+tileH);
      shade.addColorStop(0,rand()>.73?plateTints[2]:plateTints[0]);shade.addColorStop(1,plateTints[1]);
      fill(x+.024,z+.019,tileW-.048,tileH-.038,shade);
      line([[x+.04,z+tileH-.043],[x+tileW-.04,z+tileH-.043]],"#6f7166",.023);
      for(const q of [.12,tileW-.12])for(const r of [.12,tileH-.12]){
        dot(x+q,z+r,.037,"#343a37");dot(x+q-.007,z+r+.009,.018,"#73766b");
      }
    }
  }
  const key=stage.key;
  if(key==="yard"){
    // Standard-gauge rails, switch frog, inset sleepers and the stencilled loading bays.
    for(const x of [-5.9,5.85]){
      for(let z=-8.5;z<8.6;z+=.71){
        fill(x-1.28,z,2.56,.14,"#4a4942");
        for(const side of [-1,1]) fill(x+side*.82-.16,z-.046,.32,.235,"#393f3d");
      }
      for(const side of [-1,1]){
        const rail=x+side*.83;
        line([[rail,-9],[rail,9]],"#323c3c",.17);line([[rail-.024,-9],[rail-.024,9]],"#85877a",.060);
      }
    }
    for(const d of [-.82,.82]){
      const points=[[-5.9+d,4.9],[-4.9+d,2.65],[1.7+d,-.90],[4.7+d,-3.1],[5.85+d,-6]];
      line(points,"#393e3d",.14);line(points,"#777b71",.043);
    }
    for(const z of [-2.5,1.7,5.9]){
      line([[-11,z],[-9.5,z],[-9.5,z+.52]],"#a29370",.063);
      line([[1.6,z],[.55,z],[.55,z+.4]],"#8d846c",.046);
    }
  }
  if(key==="pumps"){
    for(const x of [-5.4,3.7]){
      for(let z=-7.5;z<8;z+=2.02)grate(x,z,.70,1.85);
    }
    for(const [x,z] of [[-8,-4],[-3,-4],[1.6,1.3],[6.7,4.5]]){
      ring(x,z,.63,"#343f3d",.18);ring(x,z,.72,"#849086",.046);
      for(let j=0;j<6;j++)dot(x+.64*Math.cos(j*TAU/6),z+.64*Math.sin(j*TAU/6),.044,"#97988b");
    }
    for(let i=0;i<4;i++){
      const z=3.6-i*2.3,x=5-i*2.9;
      for(const oy of [0,.35])line([[x-.28,z+oy],[x,z+oy-.28],[x+.28,z+oy]],"#798e83",.068);
    }
  }
  if(key==="furnace"){
    g.save();g.scale(1.26,1);
    for(const [r,ink,w] of [[5.35,"#333b39",.29],[5.47,"#818070",.040],[5.13,"#8c7961",.048],[3.73,"#343d3e",.14],[3.67,"#747970",.034]]){
      ring(0,0,r,ink,w);
    }
    for(let j=0;j<64;j++){
      const a=j*TAU/64,x=Math.cos(a),z=Math.sin(a);
      line([[x*5.18,z*5.18],[x*(j%4?5.38:5.49),z*(j%4?5.38:5.49)]],j%4?"#666956":"#a08a60",j%4?.029:.055);
      if(j%8===0)grate(x*6.18,z*6.18,.91,.57,a+Math.PI/2);
    }
    g.restore();
  }
  if(key==="vault"){
    for(const x of [-5.35,5.35]){
      for(const side of [-1,1]){
        const xx=x+side*.76;
        line([[xx,7.5],[xx,3.6],[xx+side*.6,2],[xx+side*.6,-2],[xx,-3.62],[xx,-8]],"#35403f",.16);
        line([[xx,7.5],[xx,3.6],[xx+side*.6,2],[xx+side*.6,-2],[xx,-3.62],[xx,-8]],"#827f68",.041);
      }
      for(const z of [-3.9,3.9])grate(x,z,.84,1.18);
    }
  }
  if(key==="throne"){
    for(const side of [-1,1]){
      line([[side*2.20,8.8],[side*2.20,3.2],[side*3.05,1.9],[side*3.05,-1.5],[side*2.10,-3.2],[side*2.10,-8]],"#918369",.078);
      for(let z=-7.6;z<8.5;z+=.58)line([[side*2.42,z],[side*2.69,z-.13]],"#827965",.037);
    }
    for(const r of [1.65,3.38,3.55])ring(0,-.75,r,"#807961",.055);
    for(let n=0;n<12;n++){
      const a=n*TAU/12;
      line([[Math.cos(a)*3.19,Math.sin(a)*3.19-.75],[Math.cos(a)*3.70,Math.sin(a)*3.70-.75]],"#93866a",.067);
    }
    for(let z=2.8;z<8.8;z+=.82){
      line([[-4.0,z],[4,z]],"#353e3e",.12);line([[-4.0,z+.068],[4,z+.068]],"#7d7c6c",.045);
    }
  }
  // One recessed, twin-strand copper feeder follows the line to every transfer station.
  // Rails and busbars are flush with the walking surface.
  const {entry,exit}=layout;
  const turns={
    yard:[[-1.55,2.6],[-1.55,1.65],[3.70,-1.24]],
    pumps:[[4.85,3.35],[2.45,2.2],[1.35,1.1],[-1.35,.30],[-4.2,-2.55]],
    furnace:[[2.28,3.30],[3.84,1.18],[3.84,-1.93],[1.63,-4.43]],
    vault:[[4.78,3.82],[5.63,1.72],[5.63,-1.94],[3.99,-3.65]],
    throne:[[-1.6,4.25],[-1.6,2.90],[-2.91,1.52],[-2.91,-1.84],[-1.42,-3.72]],
  }[key];
  const path=[[entry.x,entry.z+1.60],[entry.x,entry.z],...turns,[exit.x,exit.z],[exit.x,exit.z-.72]];
  g.lineJoin="round";g.lineCap="round";
  line(path,"#363d3b",.37);line(path,"#967457",.195);line(path,"#4b4c43",.088);line(path,"#ab8667",.034);
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[xx,zz]=path[i],dx=xx-x,dz=zz-z,len=Math.hypot(dx,dz);
    if(len<.3)continue;
    const n=Math.max(1,Math.floor(len/1.25)),nx=-dz/len,nz=dx/len;
    for(let k=0;k<n;k++){
      const u=(k+.5)/n,cx=x+dx*u,cz=z+dz*u;
      line([[cx-.135*nx,cz-.135*nz],[cx+.135*nx,cz+.135*nz]],"#5a6158",.090);
    }
  }
  // Unpowered lift landing and serial help recognise the portal site before a wave ends.
  g.lineCap="butt";g.lineJoin="miter";
  ring(entry.x,entry.z,1.04,"#847c64",.075,.12*Math.PI,.88*Math.PI);
  for(const side of [-1,1]){
    line([[entry.x+side*.73,entry.z+.68],[entry.x+side*.73,entry.z+.94],[entry.x+side*.35,entry.z+.94]],"#938366",.075);
  }
  ring(exit.x,exit.z,.97,"#383d39",.18);ring(exit.x,exit.z,1.095,"#968967",.043);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    ring(exit.x,exit.z,1.18,i%3?"#7c7865":"#a5946b",.102,a+.03,a+.25);
  }
  if(key==="throne"){
    for(let j=0;j<3;j++){
      const a=j*TAU/3;
      line([[exit.x+.29*Math.cos(a-.48),exit.z+.29*Math.sin(a-.48)],
        [exit.x+.67*Math.cos(a),exit.z+.67*Math.sin(a)],
        [exit.x+.20*Math.cos(a+.30),exit.z+.20*Math.sin(a+.30)]],"#b29a70",.082);
    }
  }else{
    for(let i=-2;i<=2;i++)line([[exit.x+i*.29,exit.z+.54],[exit.x+i*.29,exit.z-.52]],"#65695b",.042);
  }
  stencil({yard:"F / 01",pumps:"F / 02",furnace:"F / 03",vault:"F / 04",throne:"F / 05"}[key],exit.x,exit.z+1.70,.48);
  for(const rim of [layout.outline,...layout.holes]){
    for(const [width,color] of [[.66,"#363d3c"],[.53,"#696b5e"],[.43,"#444b47"],[.20,"#807965"],[.095,"#535950"]]){
      loop(g,rim);g.lineJoin="round";g.strokeStyle=color;g.lineWidth=width;g.stroke();
    }
    loop(g,rim);g.setLineDash([.30,.46]);g.strokeStyle="#b0a177";g.lineWidth=.20;g.stroke();g.setLineDash([]);
  }
  for(let i=0;i<7500;i++){
    const x=rand()*W-W/2,z=rand()*H-H/2;
    fill(x,z,.012+rand()*.14,.009+rand()*.016,rand()<.50?"rgba(187,182,163,.12)":"rgba(18,26,28,.15)");
  }
  for(let i=0;i<68;i++){
    const x=rand()*W-W/2,z=rand()*H-H/2,r=.40+rand()*1.34;
    const patina=g.createRadialGradient(x,z,0,x,z,r);
    patina.addColorStop(0,i%3?"rgba(26,31,31,.15)":"rgba(134,96,60,.12)");
    patina.addColorStop(1,"rgba(46,42,34,0)");
    fill(x-r,z-r,r*2,r*2,patina);
  }
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

function makeContour(THREE, layout) {
  function makeLoop(points,clockwise) {
    const vs=points.map(([x,z])=>new THREE.Vector2(x,-z));
    if(THREE.ShapeUtils.isClockWise(vs)!==clockwise)vs.reverse();
    return vs;
  }
  const shape=new THREE.Shape(makeLoop(layout.outline,true));
  for(const hole of layout.holes)shape.holes.push(new THREE.Path(makeLoop(hole,false)));
  const geometry=new THREE.ShapeGeometry(shape);
  const pos=geometry.getAttribute("position"),uv=geometry.getAttribute("uv");
  for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)/W,.5+pos.getY(i)/H);
  geometry.rotateX(-Math.PI/2);return geometry;
}
export function addDeck(THREE,group,kit,stage,layout,anisotropy,pit) {
  const deckMap=paintDeck(THREE,stage,layout);deckMap.anisotropy=anisotropy;
  const surface=new THREE.Mesh(makeContour(THREE,layout),new THREE.MeshStandardMaterial({map:deckMap,roughness:.80,metalness:.14}));
  surface.position.y=.014;surface.receiveShadow=true;surface.name="WalkableDeck";group.add(surface);
  // Edge panels, cast iron webbing, three-quarter brackets and the drop stay below the plate.
  for(const [k,rim] of [layout.outline,...layout.holes].entries()){
    let run=0,nextPost=.90;
    for(let i=0;i<rim.length;i++){
      const [x,z]=rim[i],[xx,zz]=rim[(i+1)%rim.length],dx=xx-x,dz=zz-z,len=Math.hypot(dx,dz);
      if(len<.001)continue;
      const cx=(x+xx)/2,cz=(z+zz)/2,a=-Math.atan2(dz,dx);
      for(const [color,y,h,w] of [[0x3c4141,-.39,.76,.073],[0x737466,-.07,.105,.13],[0x292e30,-.46,.17,.13],[0x665746,-.70,.075,.16]]){
        kit.box(color,cx,y,cz,len+.028,h,w,0,a);
      }
      const bays=Math.ceil(len/1.8);
      for(let n=0;n<bays;n++){
        const t=(n+.50)/bays,bx=x+t*dx,bz=z+t*dz;
        kit.box(0x51534e,bx,-.395,bz,.13,.59,.18,0,a);
        if(bays>=2)kit.box(0x91846a,bx,-.17,bz,.08,.085,.195,0,a);
      }
      while(nextPost<run+len){
        const t=(nextPost-run)/len,px=x+t*dx,pz=z+t*dz;
        kit.box(0x414747,px,-(pit+.42)*.47,pz,.43,pit-.16,.47,0,a);
        kit.box(0x64625a,px,-.93,pz,.58,.18,.62,0,a);
        kit.box(0x776653,px,-1.27,pz,.48,.09,.50,0,a);
        if(k===0){
          const dirx=dx/len,dirz=dz/len,d=Math.min(1.05,len*(1-t));
          if(d>.36)kit.wire(0x585b53,[px,-2.12,pz],[px+dirx*d,-.67,pz+dirz*d],.11);
        }
        nextPost+=k?2.60:3.1;
      }
      run+=len;
    }
  }
}

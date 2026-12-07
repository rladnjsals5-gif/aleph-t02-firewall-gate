// Original volcanic river courses and hanging basalt faces, in the arena's X/Z coordinates.
import { seeded } from "./foundry-deck.js";

const TAU=Math.PI*2, WORLD=56;
// A course is river width followed by points upstream to downstream. Falls enter these basins.
const basins={
  yard:{
    level:-1.28,
    rivers:[
      [5.5,[[-15,-16],[-11,-10],[-8,-5],[-12,0],[-10,6],[-5,10],[2,11],[6,6],[11,3],[14,-3],[18,-8]]],
      [3.8,[[12,-18],[10,-10],[5,-8],[-1,-5],[-6,-5],[-10,-3]]],
      [2.5,[[-22,0],[-16,1],[-13,3],[-10,6]]],
      [2.8,[[19,13],[13,8],[9,7],[5,8],[3,11]]],
    ],
    falls:[[-10.65,-8.7,3.5,1.63,.50],[10.0,-13.25,2.9,1.04,-.37]],
    ribs:[[-13,-6,2.8],[11.9,-11,3.4]],
  },
  pumps:{
    level:-1.60,
    rivers:[
      [5.0,[[1,-18],[3,-10],[8,-8],[9,-3],[4,-2],[0,0],[-5,2],[-8,5],[-8,9],[-2,12],[8,11],[15,7]]],
      [4.4,[[-18,-9],[-12,-6],[-12,0],[-9,2],[-7,5]]],
      [3.5,[[15,-10],[14,-5],[13,2],[10,6],[5,10]]],
      [2.2,[[-19,12],[-16,8],[-11,8],[-8,5]]],
    ],
    falls:[[-12.1,-5.65,2.75,1.47,.54],[2.68,-11.2,4.06,1.60,-.31],[12.85,-6.8,2.33,.80,-.45]],
    ribs:[[-13.0,-9.25,3.15],[10.9,-9.5,2.3]],
  },
  furnace:{
    level:-1.43,
    rivers:[
      [8.3,[[-18,9],[-13,6],[-10,1],[-8,-5],[-3,-9],[3,-9],[9,-6],[12,0],[10,6],[6,9],[0,12],[-7,10],[-12,5]]],
      [5.8,[[-19,-13],[-15,-10],[-11,-6],[-7,-6]]],
      [5.1,[[18,-12],[14,-8],[11,-6],[10,-3]]],
      [3.0,[[15,15],[11,10],[6,8]]],
    ],
    falls:[[-11.2,-7.22,3.82,2.27,.42],[10.65,-8.4,3.21,1.58,-.69]],
    ribs:[[-13.4,-10,4.6],[12.2,-12,4.2]],
  },
  vault:{
    level:-1.86,
    rivers:[
      [5.2,[[-12,-17],[-13,-10],[-8,-7],[-4,-5],[0,-.9],[-1,3],[-6,5],[-11,5],[-15,3],[-18,-2]]],
      [4.9,[[12,-17],[11,-10],[9,-6],[13,-3],[11,1],[7,4],[1,5],[-5,5]]],
      [3.7,[[0,0],[4,-1],[7,-4],[9,-6]]],
      [2.8,[[1,5],[3,9],[2,14],[-4,18]]],
    ],
    falls:[[-12.55,-6.50,4.10,1.70,.48],[11.70,-7.15,4.45,1.91,-.54]],
    ribs:[[-13.2,-9.4,4.5],[12.6,-10.4,4.0]],
  },
  throne:{
    level:-1.65,
    rivers:[
      [6.9,[[-7,-18],[-9,-11],[-11,-7],[-11,-1],[-9,3],[-4,6],[0,9],[4,7],[9,4],[13,1],[12,-6],[7,-11],[5,-18]]],
      [4.8,[[-19,-2],[-16,0],[-12,2],[-8,3]]],
      [4.3,[[17,14],[12,10],[7,8],[3,8],[0,9],[-6,12],[-14,15]]],
      [3.2,[[-12,-8],[-7,-6],[-1,-8],[5,-9],[10,-6]]],
    ],
    falls:[[-10.0,-8.35,4.65,2.34,.55],[-6.22,-12.36,5.30,.98,.13],[10.85,-7.64,4.85,2.22,-.50]],
    ribs:[[-12,-11.3,5.9],[12.30,-11.8,5.6]],
  },
};
function riverMask(THREE,spec){
  const c=document.createElement("canvas");c.width=c.height=512;
  const g=c.getContext("2d");
  g.fillStyle="#000";g.fillRect(0,0,512,512);
  g.translate(256,256);g.scale(512/WORLD,512/WORLD);
  g.lineJoin="round";g.lineCap="round";g.globalCompositeOperation="lighten";
  for(const [width,points] of spec.rivers){
    g.beginPath();g.moveTo(...points[0]);
    for(let i=1;i<points.length-1;i++){
      const a=points[i],b=points[i+1];
      g.quadraticCurveTo(...a,(a[0]+b[0])/2,(a[1]+b[1])/2);
    }
    g.lineTo(...points[points.length-1]);
    for(let j=0;j<12;j++){
      const p=j/11,col=Math.round(255*(.04+.96*p));
      g.strokeStyle='rgb('+col+','+col+','+col+')';g.lineWidth=width*(1.48-.79*p);g.stroke();
    }
  }
  const mask=new THREE.CanvasTexture(c);mask.generateMipmaps=false;mask.minFilter=THREE.LinearFilter;mask.flipY=false;
  return mask;
}
const noise=`
  float hash12(vec2 p){
    vec3 t=fract(vec3(p.xyx)*.1031);t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);
  }
  float n2(vec2 p){
    vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
    return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),a.x),mix(hash12(i+vec2(0.,1.)),hash12(i+1.),a.x),a.y);
  }

`;
const vertex=`
  varying vec3 world; varying vec2 vUv;
  void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);world=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}
`;
const magma=`
  uniform sampler2D basin; uniform float uTime; uniform float origin; uniform bool uMask;
  varying vec3 world;varying vec2 vUv;
  `+noise+`
  void main(){
    vec2 p=world.xz, warp=vec2(n2(p*.43+3.2),n2(p*.52+7.9))-.5;
    vec2 uv=(p+warp*1.18)/56.+.5;
    float channel=texture2D(basin,uv).r;
    float drift=uTime*.23,phase=uTime*.09;
    vec2 q=p+warp*.83+vec2(.24*sin(p.y*.62+phase),.18*sin(p.x*.75-phase));
    float tide=n2(q*.76+vec2(drift,-drift*.63));
    float grain=n2(q*3.5+vec2(-drift*.30,drift*.40));
    float large=n2(p*.32+origin),rock=n2(p*1.5+large*2.);
    vec3 bank=mix(vec3(.055,.063,.116),vec3(.205,.175,.235),rock*.60+grain*.19);
    float edge=channel+(rock-.48)*.42+(grain-.50)*.24;
    float current=smoothstep(.10,.46,edge);
    if(uMask){gl_FragColor=vec4(0.,current,0.,1.);return;}
    // Broad thermal bands and torn crust advect at different speeds. Fine cracks
    // occur at cool shelves; they do not form a uniform honeycomb over the river.
    vec2 u=p*.62+vec2(1.82*n2(p*.30+1.7),1.64*n2(p*.39+13.));
    float streak=n2(vec2(u.x*1.52+u.y*.42+drift*.37,u.y*.85-drift*.52));
    float curls=n2(vec2(q.x*2.51+1.61*streak+drift*.36,q.y*1.32-drift*.65));
    float centre=smoothstep(.27,.94,edge);
    float heat=clamp(.19+.41*centre+.26*streak+.18*tide+.13*curls,0.,1.);
    vec3 glow=mix(vec3(.65,.102,.038),vec3(.96,.316,.045),smoothstep(.38,.76,heat));
    glow=mix(glow,vec3(1.,.655,.154),smoothstep(.65,.96,heat));
    float ribbon=1.-smoothstep(.014,.078,abs(curls-.54));
    glow=mix(glow,vec3(1.,.79,.28),ribbon*.32*smoothstep(.35,.71,streak));
    // Stretch discrete rafts in the current. The golden channel has a continuous heart.
    vec2 eddy=vec2(u.x*.51+u.y*.51,u.y*1.11-u.x*.67);
    eddy+=vec2(n2(p*.37+4.)*.89,1.28*n2(p*.47+9.));
    float rafts=.66*n2(eddy+vec2(drift*.14,-drift*.28))+.24*n2(eddy*2.6+drift*.16)+.10*grain;
    float threshold=.48+.17*centre;
    float crust=smoothstep(threshold,threshold+.106,rafts);
    float fissure=1.-smoothstep(.016,.125,abs(n2(eddy*4.73+2.63*grain)-.46));
    vec3 slag=mix(vec3(.18,.067,.074),vec3(.44,.128,.063),.32+.56*grain);
    slag=mix(slag,vec3(.79,.249,.068),fissure*.40);
    glow=mix(glow,slag,crust*(.92-.12*centre));
    vec3 shore=mix(bank,vec3(.54,.156,.090),smoothstep(-.06,.28,edge)*.76);
    gl_FragColor=vec4(mix(shore,glow,current),1.);
  }
`;
const cascade=`
  uniform float uTime;uniform bool uMask;varying vec3 world;varying vec2 vUv;
  `+noise+`
  void main(){
    float x=vUv.x,y=vUv.y;float t=uTime*.43;
    float twist=n2(vec2(x*5.,y*2.+t))-.5;
    float flow=n2(vec2(x*11.+twist*1.56,y*3.8+t*2.45));
    float silk=n2(vec2(x*17.+twist*3.6+1.22*sin(y*5.9+t),y*2.2+t*2.8));
    float edge=min(x,1.-x);
    if(edge<.025+.040*flow+.011*sin(y*19.))discard;
    if(uMask){gl_FragColor=vec4(0.,1.,0.,1.);return;}
    float middle=smoothstep(.055,.20,edge);
    float heat=clamp(.12+.45*flow+.39*silk+.16*middle,0.,1.);
    vec3 light=mix(vec3(.76,.133,.038),vec3(1.,.52,.095),smoothstep(.20,.72,heat));
    light=mix(light,vec3(1.,.85,.37),smoothstep(.56,.86,heat)*.90);
    gl_FragColor=vec4(mix(vec3(.37,.104,.084),light,smoothstep(.035,.14,edge)),1.);
  }
`;
function makeFalls(THREE,group,spec,clock,mask){
  const data=[],uvs=[];
  for(const [x,z,top,w,lean] of spec.falls){
    const side=(i,d)=>{
      const f=i/11,bend=lean*Math.sin(f*Math.PI)*.43;
      return [x+bend+(d-.5)*w*(.78+.38*f+.10*Math.sin(f*6.)),top+(spec.level-top)*f,
        z+f*.54+.13*Math.sin(f*Math.PI*2)+lean*(d-.5)*.35];
    };
    for(let i=0;i<11;i++){
      for(const [k,d] of [[i,0],[i+1,0],[i,1],[i,1],[i+1,0],[i+1,1]]){
        data.push(...side(k,d));uvs.push(d,1-k/11);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(data,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  group.add(new THREE.Mesh(geometry,new THREE.ShaderMaterial({uniforms:{uTime:clock,uMask:mask},vertexShader:vertex,fragmentShader:cascade,side:THREE.DoubleSide})));
}

function basaltMass(THREE,group,stage,spec){
  const random=seeded(91271+stage.wave*1801),verts=[],colors=[];
  const vec=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Color();
  function tri(p,q,r,swatch,tint){
    vec.crossVectors(a.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]),b.set(r[0]-p[0],r[1]-p[1],r[2]-p[2])).normalize();
    const warm=Math.max(0,1-Math.abs((p[1]+q[1]+r[1])/3-spec.level-1.05)/3.15);
    // Bake crevice occlusion and the reflected red light into each irregular facet.
    const side=.76+.22*Math.max(0,-vec.x*.46+Math.abs(vec.y)*.81+vec.z*.32)+tint;
    c.setHex(swatch);c.multiplyScalar(side);
    c.r+=warm*warm*.045;c.g+=warm*warm*.009;
    verts.push(...p,...q,...r);
    for(let i=0;i<3;i++)colors.push(c.r,c.g,c.b);
  }
  const palette=[0x34304a,0x3d384f,0x313749,0x413b53,0x383950,0x454053];
  function mass(x,z,rx,rz,levels,twist=0){
    const n=5+Math.floor(random()*4),rotation=random()*TAU;
    const spoke=Array.from({length:n},(_,j)=>({a:rotation+TAU*j/n+(random()-.5)*.20,r:.86+.23*random(),y:random()-.5}));
    const rings=levels.map(([y,scale,ox=0,oz=0],j)=>spoke.map(({a,r,y:uneven})=>{
      const rad=scale*r*(.94+random()*.11),angle=a+twist*j/levels.length;
      return [x+ox+Math.cos(angle)*rx*rad,y+uneven*Math.min(.70,rx*.25)*Math.min(1.0,scale*2.2),z+oz+Math.sin(angle)*rz*rad];
    }));
    const base=palette[Math.floor(random()*palette.length)];
    for(let j=0;j<rings.length-1;j++)for(let n0=0;n0<n;n0++){
      const m=(n0+1)%n,row=rings[j],next=rings[j+1],tint=random()*.12-.055;
      tri(row[n0],next[n0],row[m],base,tint);
      tri(row[m],next[n0],next[m],j===1&&n0%5===0?0x494153:base,tint+.025*(random()-.5));
    }
    const cap=rings[rings.length-1],avg=cap.reduce((a,p)=>a.map((v,i)=>v+p[i]/cap.length),[0,0,0]);avg[1]+=.09;
    for(let j=0;j<n;j++)tri(avg,cap[(j+1)%n],cap[j],0x514b63,(random()-.5)*.15);
  }
  function pillar(x,z,rx,rz,h){
    const bottom=spec.level-4.4,dx=(random()-.5)*rx*.37,dz=(random()-.5)*rz*.28;
    mass(x,z,rx,rz,[[bottom,1.15],[spec.level-.12,1.05],[spec.level+.46,.84],[h-.53,.74,dx,dz],[h,.63,dx+.11,dz]],.16);
  }
  function tooth(x,z,r,bottom,span,down=false){
    const d=down?-1:1,dx=(random()-.5)*r,tipZ=(random()-.5)*r*.70;
    mass(x,z,r,r*(.77+.25*random()),[[bottom,1],[bottom+d*span*.27,.73],[bottom+d*span*.68,.32,dx*.5,tipZ*.5],[bottom+d*span,.045,dx,tipZ]],.13);
  }
  // Broad, overlapping shear faces at three distances shut out the horizon. The
  // broken foreground edges retain the open black silhouettes between waterfalls.
  for(const [z,step,rx,h] of [[-22.8,3.45,3.55,10.4],[-16.15,2.87,2.56,5.55]]){
    for(let x=-27;x<=27;x+=step){
      const top=h+(random()-.4)*3.45;
      pillar(x+(random()-.5)*.94,z+random()*1.34,rx*(.78+random()*.41),2+random()*1.10,top);
    }
  }
  // Fountain lips flare out from rock shoulders. Only the front face carries liquid.
  for(const [x,z,h,w,lean] of spec.falls){
    mass(x,z-.98,w*.78,1.12,[[spec.level-1,1.06],[h-.85,.99],[h-.11,.87],[h+.05,.76]],-.17);
    for(const side of [-1,1]){
      pillar(x+side*w*.86,z-.57,w*(.62+random()*.19),1.00,h+.24+random()*.70);
      tooth(x+side*w*1.22,z+.14,w*.34,spec.level-.32,.72+random()*.85);
    }
  }
  for(const [x,z,h] of spec.ribs){
    const s=Math.sign(x);
    pillar(x,z,2.02,1.52,h);
    for(let i=0;i<4;i++){
      const xx=x+s*(.72+i*.39),zz=z+1.37+i*.54;
      pillar(xx,zz,.72+random()*.43,1.04+random()*.27,h-i*.86+random()*.34);
    }
  }
  if(stage.key==="yard"){
    // A fractured natural arch is still carrying one end of the loading crane.
    for(let i=0;i<8;i++){
      const u=i/7,cy=2.28+2.38*Math.sin(Math.PI*u);
      mass(-12.75+u*8.6,-10.56+.69*Math.sin(Math.PI*u),1.02+random()*.26,1.12,[[cy-.56,1],[cy+.60,1.12],[cy+.98,.66]],.12);
    }
    pillar(-4.70,-10.90,1.56,1.35,3.04);
  }else if(stage.key==="pumps"){
    // Black basalt fins push through the split channels beneath the exchanger.
    for(let i=0;i<6;i++){
      const x=-10.1+i*.91,z=3.17+i*.44;
      mass(x,z,.45+random()*.20,.57,[[spec.level-.42,1.22],[spec.level+.25,1],[spec.level+.53+i*.082,.49,.35,-.16]],.34);
    }
  }else if(stage.key==="furnace"){
    // Ruptured lip of the caldera. Each tooth sits outside the circular turntable.
    for(const [x,z,h] of [[-10.21,-4.90,2.16],[-8.35,-8.30,3.12],[-7.02,-9.65,2.02],[8.95,-8.80,2.75],[10.3,-4.87,1.61]]){
      tooth(x,z,.62+random()*.35,spec.level-.25,h+1.4);
    }
  }else if(stage.key==="vault"){
    // The blast gates nest between two natural flanks split by the central lava fault.
    for(const side of [-1,1]){
      for(let j=0;j<3;j++){
        const x=side*(10.05+j*.70),z=-10.90-j*.46,h=2.70+j*.86;
        mass(x,z,.74+j*.20,1.03,[[spec.level-.85,1.1],[.73,.94],[h*.73,.65,-side*.42,.02],[h,.10,-side*.68,.09]],.20);
      }
    }
  }else{
    // Opposed, inward-curving horns of basalt form a stone crown around the winding house.
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const x=side*(4.5+i*1.35),z=-12.4-i*.31,h=4.92+i*.28;
      mass(x,z,.78+i*.16,1.08,[[spec.level-.86,1.24],[.79,1.02],[h*.62,.69,-side*.25],[h*.87,.36,-side*.83],[h,.028,-side*1.39]],.10);
    }
  }
  // Lower calving shelves and spires frame the banks, never the player's walking surface.
  for(const s of [-1,1]){
    for(const [z,baseX,r,h] of [[-6.7,15.1,2.08,3.95],[-2.4,15.00,1.63,1.70],[2.3,14.46,1.45,.48],[7.85,14.2,2.0,.35],[10.9,10.6,1.40,-.42]]){
      pillar(s*(baseX+random()*.88),z+(random()-.5)*.83,r,.97+r*.49,h+random()*.82);
    }
    for(let i=0;i<12;i++){
      const x=s*(12.95+random()*4),z=-10.7+random()*19.6,r=.28+random()*.69;
      tooth(x,z,r,spec.level-.36, .62+random()*2.05);
    }
    // Stone ceiling and pendant speleothems; the longest points read even at small sizes.
    const roofZ=-10.75+s*.45;
    mass(s*13.6,roofZ,3.28,1.65,[[4.65,1.04],[5.43,1.25],[8.8,1.04]],.04);
    for(let j=0;j<7;j++){
      const x=s*(11.60+j*.47),z=roofZ+(random()-.52)*1.6;
      tooth(x,z,.40+random()*.58,5.46,.88+random()*2.77,true);
    }
  }
  // A distant overhang runs across the back of the chamber, with deep gaps
  // between its high hanging teeth and the freight architecture below.
  for(let i=0;i<8;i++){
    const x=-12.6+i*3.68,z=-14.05-random();
    mass(x,z,2.45,1.53,[[6.85+random(),1],[8.83,1.16]],.03);
    tooth(x+.44,z+.54,.58+random()*.42,7.53,1.26+random()*2.26,true);
  }
  // Slag islands break the cutouts into a main current and smaller branches.
  const islands={
    yard:[[-11.5,-4.2,.61],[-7.9,-6.7,.43],[8.9,5.9,.77],[6.8,7.2,.47],[-9.8,8.8,.81]],
    pumps:[[-8.1,2.1,.48],[-6.9,5.0,.78],[7.9,-2.1,.42],[12.8,6.9,.68],[-11.7,-9.5,.77]],
    furnace:[[-7.5,6.1,.72],[8.0,6.6,.44],[-10.6,2.9,.49],[9.1,-5.6,.70],[-9.5,-5.0,.39]],
    vault:[[4.4,5.8,.60],[-4.9,6.5,.62],[-8.5,4.3,.48],[.9,.01,.24],[-12.6,1.6,.59]],
    throne:[[-4.7,6.95,.63],[5.05,6.09,.49],[8.9,4.3,.44],[-11.5,3.15,.53],[11.5,-4.07,.61]],
  }[stage.key];
  for(const [x,z,r] of islands){
    mass(x,z,r,r*1.42,[[spec.level-.41,1.34],[spec.level+.16,.99],[spec.level+.31,.64]],-.18);
    tooth(x+r*.78,z-.16,r*.35,spec.level-.14,r*.82);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const basalt=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.97,metalness:.035,side:THREE.DoubleSide});
  basalt.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vRockPoint;")
      .replace("#include <begin_vertex>","#include <begin_vertex>\nvRockPoint=position;");
    shader.fragmentShader=shader.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vRockPoint;\n"+noise)
      .replace("#include <color_fragment>",`#include <color_fragment>
        vec2 cut=vec2(vRockPoint.x+vRockPoint.z*.62,vRockPoint.y);
        float fault=n2(cut*1.17+.54*n2(cut*3.7));float speck=n2(cut*12.2);
        float band=abs(sin(cut.y*8.3+cut.x*.69+fault*3.06));
        float crack=(1.-smoothstep(.043,.19,band))*smoothstep(.24,.66,fault);
        diffuseColor.rgb*=.73+.28*fault+.24*speck-.35*crack;
        diffuseColor.rgb+=vec3(.014,.018,.038)*smoothstep(.42,.74,speck)*(.62+fault);
        diffuseColor.rgb+=vec3(.029,.012,.008)*(1.-smoothstep(.08,.29,abs(band-.35)))*smoothstep(.55,.76,fault);`);
  };
  const rock=new THREE.Mesh(geo,basalt);
  rock.name="CalderaBasalt";group.add(rock);
}
export function addLavaCavern(THREE,group,stage){
  const spec=basins[stage.key],clock={value:0},mask={value:false};
  const mat=new THREE.ShaderMaterial({uniforms:{uTime:clock,uMask:mask,basin:{value:riverMask(THREE,spec)},origin:{value:stage.wave*2.23}},vertexShader:vertex,fragmentShader:magma});
  const river=new THREE.Mesh(new THREE.PlaneGeometry(WORLD,WORLD),mat);
  river.name="LavaRiver";river.rotation.x=-Math.PI/2;river.position.y=spec.level;group.add(river);
  mat.addEventListener("dispose",()=>mat.uniforms.basin.value.dispose());
  makeFalls(THREE,group,spec,clock,mask);basaltMass(THREE,group,stage,spec);
  return seconds=>{clock.value=seconds;};
}

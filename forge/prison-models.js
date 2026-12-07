import {ease, prisonFrames} from './prison-cells.js';
import {reunion} from './rescue-story.js';

const TAU=2*Math.PI;
const costumes={
  apprentice:{shirt:0x547a86,bib:0x986752,highlight:0xe8bc87,skin:0xb67655,hair:0x372b31,hat:0xb45e3f,gesture:'wave'},
  miner:{shirt:0x815137,bib:0x454f55,highlight:0xeea360,skin:0xb97e54,hair:0x46312c,hat:0xb76e3d,gesture:'grip'},
  mechanic:{shirt:0x3e8788,bib:0x414f5a,highlight:0xd0c591,skin:0xc68f70,hair:0x372f34,hat:0x803e4a,gesture:'reach'},
  driller:{shirt:0x696981,bib:0x514957,highlight:0xcaac84,skin:0x966b52,hair:0x373137,hat:0x817455,gesture:'rest'},
  rigger:{shirt:0x975747,bib:0x424954,highlight:0xd7a66d,skin:0xa46e51,hair:0x3e3436,hat:0x576b61,gesture:'signal'},
  welder:{shirt:0x5a6386,bib:0x89674f,highlight:0xe2b77e,skin:0xd9a483,hair:0x77665b,hat:0x4c5b6d,gesture:'brace'},
  father:{shirt:0x546d85,bib:0x3e5061,highlight:0xffcc60,skin:0xc89875,hair:0x99a09b,gesture:'father'},
};
const iron=0x414f52, edge=0x81928e, recess=0x202831, boot=0x3b3232, brass=0xb18b62;
const kits=new WeakMap();
function studio(T){
  if(kits.has(T))return kits.get(T);
  const box=new T.BoxGeometry(1,1,1), ball=new T.SphereGeometry(1,14,10),
    cyl=new T.CylinderGeometry(1,1,1,10), taper=new T.CylinderGeometry(.86,1,1,12),
    wedge=new T.Shape(),dt=Math.PI/7,ri=1.40,ro=1.87;
  const joint=.019;
  wedge.moveTo(ri*Math.cos(joint),ri*Math.sin(joint));wedge.lineTo(ro*Math.cos(joint),ro*Math.sin(joint));
  wedge.lineTo(ro*Math.cos(dt-joint),ro*Math.sin(dt-joint));
  wedge.lineTo(ri*Math.cos(dt-joint),ri*Math.sin(dt-joint));wedge.closePath();
  const voussoir=new T.ExtrudeGeometry(wedge,{depth:.72,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.025});
  const colors=new Map(),up=new T.Vector3(0,1,0),vec=new T.Vector3();
  function material(color,emission=false){
    const key=color+(emission?0x1000000:0);
    if(!colors.has(key))colors.set(key,new T.MeshStandardMaterial({color,roughness:.78,metalness:0,
      emissive:emission?color:0x000000,emissiveIntensity:emission?.66:0}));
    return colors.get(key);
  }
  function node(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
  function mesh(parent,geo,color,x,y,z,sx,sy,sz,lit=false){
    const o=new T.Mesh(geo,material(color,lit));o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;
  }
  function block(p,c,x,y,z,w,h,d,lit=false){return mesh(p,box,c,x,y,z,w,h,d,lit);}
  function oval(p,c,x,y,z,w,h,d,lit=false){return mesh(p,ball,c,x,y,z,w,h,d,lit);}
  function tube(p,c,x,y,z,r,h,d=r,lit=false){return mesh(p,cyl,c,x,y,z,r,h,d,lit);}
  function line(o,a,b,r,depth=r){vec.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    o.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    o.scale.set(r,Math.max(.001,vec.length()),depth);o.quaternion.setFromUnitVectors(up,vec.normalize());return o;}
  function stick(p,c,a,b,r,d=r){return line(mesh(p,taper,c,0,0,0,1,1,1),a,b,r,d);}
  const kit={node,mesh,block,oval,tube,stick,line,taper,arch:voussoir};kits.set(T,kit);return kit;
}

// Faces +Z. A separate rig can be framed by the field guide without any of the cell scenery.
export function createPrisoner(T,kind='miner'){
  const style=costumes[kind]??costumes.miner,k=studio(T), root=new T.Group();
  const {node,block,oval,tube,stick,mesh,line,taper}=k;
  const father=kind==='father',rest=style.gesture==='rest';
  const body=node(root), head=node(body,0,1.82,.02), belt=0x4e3a30, seam=0xbb9b75;
  root.name='prisoner-'+kind;
  const shirt=style.shirt,skin=style.skin,hair=style.hair,trousers=style.bib;
  // Torso, work bib, braces, rolled cuffs and a few worn tools carried by each trade.
  mesh(body,taper,shirt,0,1.20,0,.31,.62,.195).rotation.z=Math.PI;
  oval(body,trousers,0,.87,-.012,.276,.192,.174);
  oval(body,shirt,0,1.45,-.015,.36,.18,.197);
  block(body,trousers,0,1.18,.164,.38,.47,.045);
  for(const side of [-1,1]){
    stick(body,trousers,[side*.152,1.35,.184],[side*.215,1.56,.095],.041,.023);
    block(body,brass,side*.176,1.43,.179,.082,.051,.027);
  }
  block(body,belt,0,.955,.045,.546,.076,.321);block(body,brass,0,.958,.220,.104,.064,.027);
  block(body,0x393e45,.056,1.20,.196,.245,.125,.025);block(body,seam,.056,1.265,.214,.245,.014,.012);
  for(let i=0;i<2;i++) {block(body,i?0x87938b:0xc1a67d,-.215+i*.038,1.22,.192,.029,.135-i*.035,.023);}
  block(body,belt,-.263,.903,.048,.121,.177,.165);
  // Facial planes and eye sockets remain readable in the inclined battle camera.
  tube(body,skin,0,1.59,.013,.110,.185,.11);
  oval(head,skin,0,.015,0,.236,.277,.215);oval(head,skin,0,-.096,.060,.197,.18,.173);
  for(const side of [-1,1]){
    oval(head,skin,side*.215,.007,.005,.052,.077,.057);
    oval(head,0x62453b,side*.09,.054,.183,.072,.046,.027);
    oval(head,0xe6c9aa,side*.089,.052,.204,.052,.025,.014);
    oval(head,0x292b32,side*.086,.056,.218,.019,.024,.011);
    const brow=oval(head,hair,side*.095,.099,.172,.080,.025,.033);brow.rotation.z=side*.13;
    oval(head,skin,side*.123,-.036,.143,.084,.059,.054);
    oval(head,father?0xdcb38c:0xce9872,side*.128,-.022,.184,.042,.018,.014);
  }
  oval(head,skin,0,-.006,.209,.048,.072,.056);
  oval(head,0x764f43,0,-.115,.207,.073,.019,.015);
  oval(head,hair,0,.194,-.036,.231,.139,.211);
  for(const side of [-1,1])oval(head,hair,side*.201,.073,-.061,.043,.135,.096);
  if(father){
    for(let i=0;i<6;i++){
      const curl=oval(head,i%2?0xb9b9a7:hair,-.17+i*.064,.202+.045*Math.sin(i*.66),.094,.074,.080,.100);
      curl.rotation.z=-.44;
    }
    for(const side of [-1,1]){const whisker=oval(head,0x9b9a8c,side*.047,-.075,.215,.061,.023,.023);whisker.rotation.z=side*.17;}
    oval(body,style.highlight,0,1.555,.015,.237,.091,.18);
    const tail=block(body,0xf0b948,.118,1.35,.218,.139,.36,.050);tail.rotation.z=-.18;
    block(body,0xa77334,.145,1.213,.248,.103,.022,.012);
    block(body,0xffdc79,-.067,1.51,.187,.215,.084,.056).rotation.z=-.17;
  }else if(kind==='welder'){
    oval(head,style.hat,0,.197,-.031,.234,.132,.210);
    tube(head,0x3d393b,0,.170,0,.241,.053,.207);
    block(head,0x9c7957,0,.175,.195,.356,.105,.068);
    for(const side of [-1,1])block(head,0x517380,side*.085,.178,.232,.125,.069,.024);
    block(body,0xbf986c,0,1.19,.208,.29,.026,.019);
  }else if(kind==='mechanic'){
    oval(head,style.hat,0,.195,-.018,.240,.119,.208);tube(head,style.hat,0,.137,.002,.239,.07,.203);
    oval(head,hair,.15,-.076,-.15,.105,.143,.095);oval(head,style.hat,.198,.103,-.122,.08,.06,.078);
    block(body,style.highlight,-.205,1.31,.168,.047,.15,.028);
  }else{
    oval(head,style.hat,0,.195,-.015,.258,.132,.230);
    oval(head,style.hat,0,.140,.051,.276,.041,.267);
    oval(head,0x6e6657,0,.183,.207,.078,.070,.035);
    oval(head,0xf4db9a,0,.186,.234,.045,.042,.016,true);
    if(kind==='miner')oval(head,hair,0,-.14,.086,.159,.074,.138);
    if(kind==='rigger'){
      stick(body,0xba9270,[-.20,1.52,.138],[.22,.998,.187],.044,.021);
      block(body,brass,.036,1.22,.202,.098,.066,.030).rotation.z=.57;
    }
  }
  const legs=[];
  for(const side of [-1,1]){
    const leg=node(body,side*.149,.83,0);legs.push(leg);
    stick(leg,trousers,[0,0,0],[side*.03,-.37,.035],.142,.139);
    oval(leg,0x5d514b,side*.03,-.37,.053,.108,.103,.119);
    stick(leg,trousers,[side*.03,-.38,.02],[side*.04,-.69,-.014],.10,.094);
    oval(leg,boot,side*.048,-.725,.057,.123,.113,.20);
    block(leg,0x25282c,side*.047,-.807,.057,.223,.045,.307);
    block(leg,brass,side*.045,-.690,.14,.12,.029,.028);
  }
  const arms=[];
  for(const side of [-1,1]){
    const upper=mesh(body,taper,shirt,0,0,0,1,1,1),lower=mesh(body,taper,skin,0,0,0,1,1,1),cuff=mesh(body,taper,style.highlight,0,0,0,1,1,1);
    const elbow=oval(body,shirt,0,0,0,.115,.119,.109),hand=node(body);
    oval(hand,skin,0,0,.014,.08,.084,.064);
    for(let i=0;i<4;i++)oval(hand,i===0?0xd8ac85:skin,(i-1.5)*.031,.037,.054,.022,.049-i*.002,.032);
    oval(hand,skin,side*.064,-.012,.036,.034,.061,.036);
    arms.push({side,upper,lower,cuff,elbow,hand});
  }
  function update(time=0,pose='idle',opening=0){
    const t=TAU*time/prisonFrames.period, wave=Math.sin(t), phase=style.gesture;
    const free=pose==='free', walking=pose==='walk';
    body.position.y=(rest?-.19:0)+(walking?.024*Math.abs(Math.sin(2.5*t)):.014*wave);
    body.rotation.x=rest?.12:free?-.014:.020;
    head.rotation.x=(rest?-.10:-.23)+.045*Math.sin(t+.7);head.rotation.y=(father?-.18:.03)+.12*Math.sin(t+.4);
    legs.forEach((leg,i)=>{leg.rotation.x=walking?(i?1:-1)*.42*Math.sin(2.5*t):rest?-.16:0;});
    for(const a of arms){
      const side=a.side,shoulder=[side*.299,1.476,0];
      let x=side*.282,y=1.48+side*.105,z=.606;
      if(phase==='rest'){x=side*.29;y=1.37+side*.08;z=.60;}
      if(phase==='brace'){y=1.53+side*.21;z=.605;}
      if(phase==='signal' && side<0){x=-.47-.07*wave;y=1.84+.13*wave;z=.62;}
      if((phase==='wave'&&side===1)||(phase==='reach'&&side===-1)){
        x=side*(.48+.075*wave);y=1.53+.23*Math.sin(t+.3);z=.68+.19*(.5+.5*wave);
      }
      if(father&&side===1){x=.46+.04*wave;y=1.40+.16*wave;z=.70;}
      if(opening>0){y-=opening*.13;z-=opening*.15;}
      if(free||walking){
        x=side*(free?.47:.34);y=walking?1.01+(side*.06*Math.sin(2.5*t)):side<0?1.07:1.76+.115*wave;
        z=walking?.1+side*.23*Math.sin(2.5*t):side<0?.10:.30;
        if(father&&free){x=side*(side<0?.25:.20);y=side<0?1.26:1.48;z=side<0?.66:.54;}
      }
      const dx=x-shoulder[0],dy=y-shoulder[1],dz=z-shoulder[2],length=Math.hypot(dx,dy,dz)||1;
      // Bow the elbow outward and down while keeping fingers at the front rail.
      const bow=Math.sqrt(Math.max(.003,.403**2-(length/2)**2));
      let ox=side*.70,oy=-.76,oz=-.25;const dot=(ox*dx+oy*dy+oz*dz)/(length*length);
      ox-=dot*dx;oy-=dot*dy;oz-=dot*dz;const norm=Math.hypot(ox,oy,oz)||1;
      const mid=[(shoulder[0]+x)/2+ox*bow/norm,(shoulder[1]+y)/2+oy*bow/norm,(shoulder[2]+z)/2+oz*bow/norm];
      const wrist=[x,y,z],roll=mid.map((v,i)=>v+(wrist[i]-v)*.24);
      line(a.upper,shoulder,mid,.134,.128);line(a.lower,mid,wrist,.09,.083);line(a.cuff,mid,roll,.116,.109);
      a.elbow.position.set(...mid);a.hand.position.set(x,y,z);a.hand.rotation.x=free?-.35:0;
    }
  }
  update();return {group:root,update};
}

export function createPrisonCell(T,cell){
  const k=studio(T),{block,oval,tube,mesh,stick,node}=k,root=new T.Group(),
    stone=[0x56605f,0x606668,0x494e53,0x686a66,0x50595d,0x636c69,0x465058];
  root.name='cell-'+cell.key;
  const floor=node(root);
  block(floor,0x414b4b,0,-.19,-.22,3.88,.38,2.65);
  block(floor,0x605d53,0,.008,-.14,3.88,.060,2.39);
  for(let i=0;i<9;i++)block(floor,i%3?0x525856:0x71706a,-1.67+i*.418,.047,-.18,.014,.012,2.30);
  for(const side of [-1,1]){
    block(floor,iron,side*1.66,-1.08,-.24,.30,1.85,.64);
    block(floor,0x5d6260,side*1.66,-1.78,-.24,.44,.13,.78);
    block(floor,0x585f5e,side*1.66,-.52,-.04,.22,.84,1.95);
    stick(floor,edge,[side*1.61,-1.19,-.98],[side*1.61,-.19,.75],.084);
    block(floor,0x4b504e,side*1.65,.10,.91,.53,.14,.32);
  }
  const ramp=node(floor),front=cell.key==='father'?2.36:1.02;
  block(ramp,0x3e4748,0,-.085,(front+.44)/2,1.52,.16,front-.44);
  for(let z=.50;z<front;z+=.20)block(ramp,0x6b6d63,0,.006,z,1.44,.027,.048);
  for(const side of [-1,1]){
    const x=side*.77;
    for(const z of [.71,front-.09])tube(ramp,iron,x,.31,z,.032,.64);
    stick(ramp,brass,[x,.64,.68],[x,.64,front],.028);
  }
  // A deep shadow behind the people and individually keyed stone voussoirs around the opening.
  block(root,0x232832,0,.80,-1.20,3.31,1.65,.20);
  oval(root,0x252b33,0,1.51,-1.20,1.53,1.40,.101);
  for(let j=0;j<6;j++){
    const y=.30+j*.35,w=y>1.68?2*Math.sqrt(Math.max(0,1.43**2-(y-1.52)**2)):2.92;
    block(root,0x424747,0,y,-1.078,w,.017,.035);
  }
  block(root,0x5d5b4d,-.65,.44,-.85,1.22,.13,.48);block(root,0x82765d,-.79,.54,-.91,.42,.086,.35);
  for(const side of [-1,1]){
    const xx=side*1.63;
    block(root,0x343d41,xx,.80,-.40,.64,1.61,1.66);
    for(let j=0;j<4;j++){
      const h=.375,cy=.24+j*.381;
      block(root,stone[(j+(side>0?2:4))%stone.length],xx,cy,-.35,.56+(j%2)*.071,h,1.58-(j%2)*.12);
      block(root,j%2?0x82887f:0x747d79,xx,cy+h*.45,.421,.49,.026,.034);
    }
    block(root,0x737c75,xx,1.54,cell.key==='father' && side<0?-.54:-.29,.73,.16,1.70);
    block(root,iron,xx,.33,.477,.58,.097,.06);
    for(const bolt of [-.17,.17])oval(root,brass,xx+bolt,.33,.525,.032,.032,.018);
  }
  for(let i=0;i<7;i++){
    const shard=mesh(root,k.arch,stone[(i*3+1)%stone.length],0,1.56,-.38+(i%3)*.022,1,1,1);
    shard.rotation.z=i*Math.PI/7;
    const a=(i+.21)*Math.PI/7,b=(i+.37)*Math.PI/7,r=1.72;
    stick(root,0x7c8580,[r*Math.cos(a),1.56+r*Math.sin(a),.405],[(r-.042)*Math.cos(b),1.56+(r-.042)*Math.sin(b),.405],.012);
  }
  block(root,0x84857a,0,3.233,.022,.31,.38,.79);
  block(root,0x3c4549,0,3.27,.456,.172,.181,.068);
  // Lenses and their iron cages sit beside the face, with an unobstructed opening at eye height.
  for(const side of [-1,1]){
    const x=side*1.634;
    block(root,iron,x,1.91,.44,.21,.47,.21);
    stick(root,brass,[x,2.04,.4],[x,2.04,.72],.042);
    tube(root,iron,x,1.80,.67,.143,.077);
    mesh(root,k.taper,0x9ae4f0,x,1.96,.67,.085,.235,.090,true);
    for(const dx of [-.105,.105])tube(root,0x586973,x+dx,1.97,.67,.015,.32);
    tube(root,edge,x,2.115,.67,.143,.062);
  }
  const gates=[];
  for(const side of [-1,1]){
    const door=node(root,side*1.37,0,.478);gates.push(door);
    const outward=-side;
    for(const x of [.035,.53,1.09]){
      const barX=outward*x;
      const height=x<.10?2.07:x<.7?2.45:2.73;
      const radius=x<.10?.048:.035;
      tube(door,iron,barX,.10+height*.5,0,radius,height);
      tube(door,0x778885,barX-.010,.10+height*.5,.027,.009,height);
      tube(door,brass,barX,.87,.005,radius*1.31,.078);
      tube(door,edge,barX,height+.09,0,radius*1.38,.062);
    }
    block(door,iron,outward*.68,.53,-.015,1.36,.096,.078);
    block(door,edge,outward*.68,.558,.024,1.36,.019,.024);
    block(door,iron,outward*.66,2.37,-.012,1.27,.087,.059);
    block(door,brass,outward*1.19,1.04,.031,.21,.19,.065);
    for(const y of [.48,1.50]){tube(door,brass,0,y,0,.077,.20);tube(door,edge,0,y+.035,0,.08,.035);}
  }
  const people=cell.crew.map((kind,i)=>{
    const rig=createPrisoner(T,kind), x=cell.crew.length===1?0:(i?-.56:.56);
    const scale=kind==='father'?1.14:cell.crew.length===1?1.12:1.05;
    rig.group.position.set(x,.03,-.153);rig.group.scale.setScalar(scale);root.add(rig.group);
    return {...rig,x,kind};
  });
  function update(time=0,escape=-1){
    const opened=ease((escape-.15)/1.15),step=ease((escape-1)/1.6),father=cell.key==='father';
    gates[0].rotation.y=-opened*1.40;gates[1].rotation.y=opened*1.40;
    if(father){ramp.scale.z=.22+.78*opened;ramp.position.z=.44*(1-ramp.scale.z);}
    for(let i=0;i<people.length;i++){
      const p=people[i],side=p.x<0?-1:1;
      p.group.position.x=p.x+step*(father?reunion.father.x-cell.x:side*.09);
      p.group.position.z=-.153+step*(father?reunion.father.z-cell.z+.153:.96);
      p.group.rotation.y=father?-step*.82:step*side*.30;
      const pose=step===0?'idle':step>.96?'free':'walk';
      p.update(time+(i?1.39:0),pose,opened);
    }
  }
  update(cell.phase);return {group:root,update};
}

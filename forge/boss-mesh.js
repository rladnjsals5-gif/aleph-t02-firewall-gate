// Faceted volcanic rock. Each plate has its own raised ridge and bevel above an unbroken molten surface.
const libraries = new WeakMap();

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

function triangles(T) {
  const positions=[], colors=[];
  return {
    face(a,b,c,tone) {
      positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
      for(let i=0;i<3;i++) colors.push(tone.r,tone.g,tone.b);
    },
    finish() {
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      geo.computeVertexNormals(); geo.userData.actorCapacity=48;
      return geo;
    }
  };
}

function rockGeometry(T,radii,sides,seed) {
  const random=seeded(seed), shell=triangles(T), melt=triangles(T);
  const rings=[], cracks=new Map();
  const palette=[0x292b35,0x3d404c,0x50515d,0x484953,0x30323c,0x5b5156,0x414450];
  const key=(a,b)=>Math.min(a.tag,b.tag)*100+Math.max(a.tag,b.tag);
  const ash=()=>new T.Color(palette[Math.floor(random()*palette.length)]);
  for(let k=0;k<radii.length;k++) {
    const y=-1+2*k/(radii.length-1), row=[];
    for(let j=0;j<sides;j++){
      const phase=(j+.28*(k%2)+(random()-.5)*.44)*Math.PI*2/sides;
      const radius=radii[k]*(.90+.15*random());
      const height=k===0||k===radii.length-1?y:y+(random()-.5)*.21;
      const v=new T.Vector3(radius*Math.cos(phase),height,radius*Math.sin(phase));
      v.tag=k*sides+j;row.push(v);
    }
    rings.push(row);
  }
  // Join a few irregular paths across plates. Most facet boundaries have cooled into solid obsidian.
  const wrap=j=>(j+sides)%sides;
  const mark=(a,b,width)=>cracks.set(key(a,b),{width,heat:random(),pinch:.22+.58*random()});
  const vein=(column,start,end,direction)=>{
    let j=wrap(column);
    for(let k=start;k<end;k++){
      const a=rings[k][j], b=rings[k+1][j];
      const width=.080+random()*.19;
      mark(a,b,width);
      if(k<end-1 && (k===start||random()<.62)){
        const d=wrap(j+(random()<.22?-direction:direction));
        mark(b,rings[k+1][d],width*(.62+random()*.67));
        if(random()<.44)mark(rings[k][j],rings[k][wrap(j-direction)],width*.44);
        j=d;
      }
    }
  };
  vein(1+(seed%3),seed%2,rings.length-1,-1);
  vein(Math.floor(sides*.72),1,rings.length-(seed%2?2:1),1);
  function tile(corners) {
    const center=new T.Vector3();
    for(const v of corners)center.add(v);
    center.divideScalar(corners.length);
    const outward=new T.Vector3(center.x,center.y*.28,center.z).normalize();
    const tone=ash(), ridge=center.clone().lerp(corners[0],.12+.30*random()).addScaledVector(outward,.035+random()*.064);
    for(let i=0;i<corners.length;i++){
      const a=corners[i],b=corners[(i+1)%corners.length];
      const line=Number.isFinite(a.tag)&&Number.isFinite(b.tag)?cracks.get(key(a,b)):null;
      const reversed=a.tag>b.tag,steps=line?4:1;
      const cut=line?[.22,.65,line.pinch,1,.28]:[0,0];
      const shade=tone.clone().multiplyScalar(.91+.18*random());
      const crust=line?tone.clone().lerp(new T.Color(0x56271e),.55):tone.clone().multiplyScalar(.87);
      const points=[];
      for(let n=0;n<=steps;n++){
        const t=n/steps, k=reversed?steps-n:n, incision=line?line.width*cut[k]:0;
        const edge=a.clone().lerp(b,t);
        const lip=edge.clone().lerp(center,incision).addScaledVector(outward,.002+incision*.047);
        const rim=edge.clone().lerp(center,incision+(line?.068:.024)).addScaledVector(outward,line?.029:.016);
        points.push({edge,lip,rim});
      }
      for(let n=0;n<steps;n++){
        const l=points[n],r=points[n+1], k=reversed?steps-1-n:n;
        shell.face(l.rim,r.rim,ridge,shade);
        shell.face(l.lip,r.lip,r.rim,crust);shell.face(l.lip,r.rim,l.rim,crust);
        if(line){
          const heat=line.heat+(.28*(1-Math.abs(k-1.8)/2));
          const orange=new T.Color(heat>.95?0xffb14e:heat>.65?0xfa671d:heat>.43?0xd14012:0x8d2c17);
          const red=orange.clone().multiplyScalar(.62);
          melt.face(l.edge,r.edge,r.lip,orange);melt.face(l.edge,r.lip,l.lip,red);
        }
      }
    }
  }
  for(let k=0;k<rings.length-1;k++){
    for(let j=0;j<sides;j++){
      const n=(j+1)%sides;
      const a=rings[k][j],b=rings[k+1][j],c=rings[k+1][n],d=rings[k][n];
      if(random()<.37){tile([a,b,c]);tile([a,c,d]);}
      else tile([a,b,c,d]);
    }
  }
  for(let j=0;j<sides;j++){
    const n=(j+1)%sides;
    tile([new T.Vector3(0,-1.03,0),rings[0][j],rings[0][n]]);
    const top=rings.at(-1);tile([new T.Vector3(0,1.04,0),top[n],top[j]]);
  }
  return {shell:shell.finish(),melt:melt.finish()};
}

// A rough, concave-looking thermal pattern remains legible inside the dark ribs even while the core is exposed.
function furnaceGeometry(T) {
  const geo=new T.IcosahedronGeometry(1,2),points=geo.getAttribute('position'), colors=[];
  const random=seeded(79),center=new T.Vector3(),p=new T.Vector3();
  for(let i=0;i<points.count;i+=3){
    center.set(0,0,0);
    for(let k=0;k<3;k++)center.add(p.fromBufferAttribute(points,i+k));
    center.divideScalar(3);
    const {x,y,z}=center;
    const seam=Math.min(Math.abs(x+.13*Math.sin(7*y)+.16*y),Math.abs(x-.38*Math.sin(3*y+.35))+.09);
    const heat=.07+Math.max(0,1-seam*1.86)*(Math.max(z,0)*.63+.30)+random()*.21-.09*Math.abs(y);
    const tone=new T.Color(heat>.96?0xffde8d:heat>.83?0xffaa39:heat>.69?0xe75d1a:heat>.52?0xa53212:heat>.36?0x70251a:heat>.19?0x462026:0x292029);
    for(let k=0;k<3;k++)colors.push(tone.r,tone.g,tone.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));return geo;
}

// A taper follows the whole curve with one continuous cross section. Uneven facets and glowing inlays remain visible at arena distance.
function hornGeometry(T,knots,side,seed) {
  const random=seeded(seed),stone=triangles(T),inlay=triangles(T),sides=9,rows=[];
  const centers=knots.map(k=>new T.Vector3(k[0]*side,k[1],k[2]));
  const tracks=[0x282633,0x45404c,0x5a4545,0x37343f,0x494451];
  for(let k=0;k<knots.length;k++) {
    const tangent=centers[Math.min(k+1,centers.length-1)].clone().sub(centers[Math.max(k-1,0)]).normalize();
    const axis=new T.Vector3().crossVectors(tangent,new T.Vector3(0,0,1)).normalize();
    const other=new T.Vector3().crossVectors(axis,tangent).normalize(),row=[];
    for(let j=0;j<sides;j++){
      const theta=j*Math.PI*2/sides + .10*Math.sin(k*.78), radius=knots[k][3]*(j%3===1?1.07:.98);
      row.push(centers[k].clone().addScaledVector(axis,radius*Math.cos(theta))
        .addScaledVector(other,radius*.83*Math.sin(theta)));
    }
    rows.push(row);
  }
  for(let k=0;k<rows.length-1;k++)for(let j=0;j<sides;j++){
    const n=(j+1)%sides,a=rows[k][j],b=rows[k+1][j],c=rows[k+1][n],d=rows[k][n];
    const tone=new T.Color(tracks[(j+Math.floor(random()*2))%tracks.length]);
    if(k===rows.length-2)tone.lerp(new T.Color(0xb37d64),.51);
    const bevel=tone.clone().multiplyScalar(1.26);
    stone.face(a,b,c,tone);stone.face(a,c,d,bevel);
    if((j===2 || j===6) && k<rows.length-2){
      const width=k===rows.length-3?.07:.14;
      const e=a.clone().lerp(d,.12),f=b.clone().lerp(c,.16);
      const g=b.clone().lerp(c,.16+width),h=a.clone().lerp(d,.12+width);
      for(const [pt,center] of [[e,centers[k]],[h,centers[k]],[f,centers[k+1]],[g,centers[k+1]]]){
        pt.addScaledVector(pt.clone().sub(center),.012);
      }
      const ember=new T.Color(k%3===1?0xffa334:0xf16a20);
      inlay.face(e,f,g,ember);inlay.face(e,g,h,ember);
    }
  }
  return {shell:stone.finish(),melt:inlay.finish()};
}

const shapes = {
  chest:[[.48,.81,1,.95,.88,.46],9,9], shoulder:[[.42,.79,1,.93,.66,.20],8,17],
  arm:[[.36,.71,1,.93,.68,.40],7,33], shin:[[.51,.59,.78,1,.77,.48],7,40],
  skull:[[.40,.82,1,.93,.72,.31],8,18], shard:[[.21,.62,1,.85,.43,.08],6,51],
};
const antlers={
  broad:[[.32,.18,-.02,.16],[.53,.11,-.09,.22],[.79,-.012,-.16,.18],[1.03,-.05,-.20,.156],[1.27,.055,-.20,.126],[1.43,.26,-.15,.075],[1.46,.47,-.07,.035],[1.39,.62,.04,.006]],
  tine:[[.92,-.03,-.17,.103],[1.045,.12,-.20,.087],[1.06,.27,-.17,.055],[1.01,.42,-.11,.006]],
  crown:[[.28,.16,-.04,.17],[.46,.27,-.13,.215],[.68,.34,-.21,.18],[.91,.46,-.23,.151],[1.09,.66,-.20,.117],[1.17,.89,-.14,.080],[1.15,1.10,-.04,.044],[1.06,1.32,.09,.006]],
  crownTine:[[.69,.33,-.19,.116],[.77,.52,-.21,.103],[.76,.70,-.18,.071],[.67,.89,-.10,.039],[.67,1.05,-.03,.006]],
  diadem:[[.23,.24,-.13,.105],[.33,.49,-.15,.116],[.33,.68,-.09,.087],[.23,.86,.01,.052],[.15,1.05,.09,.006]]
};

export function bossMeshKit(T) {
  if(libraries.has(T))return libraries.get(T);
  const rock=Object.fromEntries(Object.entries(shapes).map(([key,args])=>[key,rockGeometry(T,...args)]));
  const horns={};
  for(const [key,spec] of Object.entries(antlers))for(const side of [-1,1])horns[key+side]=hornGeometry(T,spec,side,29);
  const material=(color,metalness,roughness,emission=0,intensity=0)=>
    new T.MeshStandardMaterial({color,metalness,roughness,emissive:emission,emissiveIntensity:intensity});
  const stone=material(0xffffff,.40,.60);stone.vertexColors=true;
  const magma=material(0xffffff,.14,.83,0xa92b08,.34);magma.vertexColors=true;
  const mat={
    stone,magma,iron:material(0x383b48,.66,.52),edge:material(0x74737c,.60,.39),
    char:material(0x1f2029,.25,.86),bronze:material(0xa66e46,.60,.53),gold:material(0xd89455,.55,.44),
    bone:material(0xbdb2a1,.30,.52),joint:material(0x4e3339,.27,.78),cinder:material(0xaa3e17,.22,.70,0xf33e09,.46),
    lava:material(0xffa22d,.18,.58,0xff5c0e,.85),eye:material(0xffdda0,.20,.40,0xff830f,1.70),
    frost:material(0x85fff0,.21,.47,0x32dbd2,1.6)
  };
  const geo={furnace:furnaceGeometry(T),plate:new T.DodecahedronGeometry(1),box:new T.BoxGeometry(),ball:new T.SphereGeometry(1,12,9),
    pin:new T.CylinderGeometry(1,1,1,7),spike:new T.ConeGeometry(1,1,6),link:new T.TorusGeometry(1,.235,6,14)};
  geo.link.userData.actorCapacity=48;
  const pivot=(parent,x=0,y=0,z=0)=>{
    const result=new T.Group();result.position.set(x,y,z);parent.add(result);return result;
  };
  const mesh=(parent,geometry,surface,at=[0,0,0],scale=[1,1,1],angles)=>{
    const part=new T.Mesh(geometry,surface);part.position.set(...at);part.scale.set(...scale);
    if(angles)part.rotation.set(...angles);parent.add(part);return part;
  };
  const part=(parent,key,name,at,size,angles)=>mesh(parent,geo[key],typeof name==='string'?mat[name]:name,at,size,angles);
  const carved=(parent,key,at,size,angles)=>{
    const {shell,melt}=rock[key],group=pivot(parent,...at);
    group.scale.set(...size);if(angles)group.rotation.set(...angles);
    mesh(group,melt,magma);mesh(group,shell,stone);
    return group;
  };
  const horn=(parent,key,side)=>{
    const h=horns[key+side];mesh(parent,h.shell,stone);mesh(parent,h.melt,magma);
  };
  const up=new T.Vector3(0,1,0);
  function ridge(parent,a,b,radius,name,shape='pin'){
    const axis=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),v=axis.length();
    const center=a.map((n,i)=>(n+b[i])*.5);
    const bit=part(parent,shape,name,center,[radius,v,radius]);bit.quaternion.setFromUnitVectors(up,axis.normalize());return bit;
  }
  function chain(parent,start,mid,end,count,thickness=.073){
    const joint=pivot(parent,...start),origin=new T.Vector3(...start);
    const curve=new T.QuadraticBezierCurve3(new T.Vector3(),new T.Vector3(...mid).sub(origin),new T.Vector3(...end).sub(origin));
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,link=part(joint,'link',i%2?'edge':'bronze',curve.getPoint(t).toArray(),[thickness,thickness*1.65,thickness]);
      link.quaternion.setFromUnitVectors(up,curve.getTangent(t));link.rotateY(i%2?1.21:.16);
    }
    return joint;
  }
  const kit={pivot,part,carved,horn,ridge,chain,mat,material};
  libraries.set(T,kit);return kit;
}

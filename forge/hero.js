import { createRivetHair } from "./rivet-hair.js";

/* Rivet faces +Z with +Y up. Her anatomical right is the rig's −X side. */
export function createHero(THREE) {
  const { Group, Mesh, MeshStandardMaterial, SphereGeometry, BoxGeometry,
    CylinderGeometry, LatheGeometry, TubeGeometry, CatmullRomCurve3,
    BufferGeometry, Float32BufferAttribute, DataTexture, RepeatWrapping, SRGBColorSpace, LinearFilter, TorusGeometry, Color, Shape, ShapeGeometry, Vector2, Vector3 } = THREE;
  const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const mat = (color, metalness = 0, roughness = .65, emissive = 0) =>
    new MeshStandardMaterial({ color, metalness, roughness, emissive,
      emissiveIntensity: emissive ? .52 : 0 });
  const cloth = mat(0xc7a77c);
  const cream = mat(0xdabf97);
  const leather = mat(0x453735);
  const navy = mat(0x242239);
  const mulberry = mat(0x543252);
  const silk = mat(0x38354d,0,.52);
  const darkLeather = mat(0x27212b);
  const slate = mat(0x38344f);
  const seam = mat(0xab8b62);
  const copper = mat(0xcd744a, .43, .32);
  const bronze = mat(0xdbaa54, .64, .36);
  const iron = mat(0x383c42, .58, .48);
  const steel = mat(0x657781, .66, .35);
  const black = mat(0x171922, .21);
  const skin = mat(0xd79972, 0, .68);
  const blush = mat(0xa55a47);
  const lip = mat(0xa25749,0,.47);
  const faceMaterial = new MeshStandardMaterial({vertexColors:true,roughness:.66});
  const skinMid = new Color(0xd79773);
  const skinRose = new Color(0xa95850);
  const skinShadow = new Color(0x794439);
  const skinGlow = new Color(0xe9af88);
  const soot = mat(0x715046);
  const liner = mat(0x261922);
  const ivory = mat(0xf6dbb6);
  const iris = mat(0x744828);
  const teal = mat(0x37a5a8, .14, .4, 0x117b89);
  const energy = mat(0x67d8c7, .26, .38, 0x2f9f94);
  const amber = mat(0xffad47, .24, .38, 0xb35c15);
  const browInk = mat(0x171c34, .03, .65);
  let textureSeed = 317;
  function materialGrain(oil, threads) {
    const size = 64;
    const pixels = new Uint8Array(size*size*4);
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      textureSeed = (Math.imul(textureSeed,1664525)+1013904223)>>>0;
      const speckle = (textureSeed>>>24)/255;
      const stain = Math.max(0,Math.sin(x*.25+y*.16)*Math.cos(y*.34-x*.11)-.36);
      const shade = 247 - speckle*17 - stain*oil - (x%2===y%2 ? threads : 0);
      const p = 4*(x+y*size);
      pixels.set([shade,shade*.98,shade*.95,255],p);
    }
    const texture = new DataTexture(pixels,size,size);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.magFilter = texture.minFilter = LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
  cloth.map = cream.map = materialGrain(115,13);
  navy.map = slate.map = materialGrain(60,16);
  copper.map = materialGrain(75,2);
  const sphere = new SphereGeometry(1, 16, 12);
  const cube = new BoxGeometry(1, 1, 1);
  const axle = new CylinderGeometry(1, 1, 1, 12);
  const up = v(0, 1, 0);
  const group = new Group();
  group.name = "Rivet";
  const rig = node(group);
  const torso = node(rig, 0, .94, 0);
  const waist = node(rig, 0, .89, 0);
  rig.scale.set(.84,1.065,.92);
  function node(parent, x = 0, y = 0, z = 0) {
    const n = new Group();
    n.position.set(x, y, z);
    parent.add(n);
    return n;
  }
  function model(parent, geo, material, x, y, z, sx = 1, sy = 1, sz = 1) {
    const mesh = new Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function ball(parent, material, x, y, z, sx, sy, sz) {
    return model(parent, sphere, material, x, y, z, sx, sy, sz);
  }
  function box(parent, material, x, y, z, sx, sy, sz) {
    return model(parent, cube, material, x, y, z, sx, sy, sz);
  }
  function rod(parent, material, a, b, rx, rz = rx) {
    const mesh = model(parent, axle, material, 0, 0, 0);
    placeRod(mesh, a, b, rx, rz);
    return mesh;
  }
  function placeRod(mesh, a, b, rx, rz = rx) {
    const d = b.clone().sub(a);
    mesh.position.copy(a).addScaledVector(d, .5);
    mesh.quaternion.setFromUnitVectors(up, d.clone().normalize());
    mesh.scale.set(rx, d.length(), rz);
  }
  function line(parent, material, coordinates, radius) {
    const path = new CatmullRomCurve3(coordinates.map(([x, y, z]) => v(x, y, z)));
    model(parent, new TubeGeometry(path, Math.max(6, coordinates.length * 4), radius, 6, false),
      material, 0, 0, 0);
  }
  function decal(parent, material, outline, depth) {
    const shape = new Shape();
    shape.moveTo(...outline[0]);
    for (const point of outline.slice(1)) shape.lineTo(...point);
    shape.closePath();
    return model(parent, new ShapeGeometry(shape), material, 0, 0, depth);
  }
  function profile(parent, material, points, zScale) {
    return model(parent, new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 24),
      material, 0, 0, 0, 1, 1, zScale);
  }
  function band(parent, material, x, y, z, rad, depth, segments = 12) {
    const barrel = model(parent, new CylinderGeometry(rad, rad, depth, segments),
      material, x, y, z);
    barrel.rotation.x = Math.PI / 2;
    return barrel;
  }

  profile(torso, skin, [[0,0],[.132,0],[.116,.076],[.117,.149],[.147,.243],
    [.159,.380],[.155,.447],[.090,.529],[0,.545]], .77);
  profile(torso, silk, [[0,.229],[.154,.229],[.154,.255],[.166,.293],[.166,.348],
    [.151,.393],[.119,.429],[0,.464]], .88);
  for (const side of [-1,1]) {
    const bodice = ball(torso,silk,side*.071,.323,.097,.102,.091,.092);
    bodice.rotation.z=side*.16;
    line(torso,slate,[[side*.144,.370,.111],[side*.093,.399,.152],
      [side*.036,.381,.158],[side*.009,.341,.157]],.005);
    line(torso,darkLeather,[[side*.107,.397,.14],[side*.126,.483,.09],[side*.132,.505,.020],
      [side*.112,.453,-.094],[side*.054,.302,-.129]],.015);
    line(torso,bronze,[[side*.050,.253,.139],[side*.100,.267,.132],[side*.140,.292,.096]],.0039);
  }
  // The short jacket panel wraps from the pauldron around the ribs.
  const jacketRows = [[.245,.162,.143],[.292,.180,.153],[.355,.201,.170],
    [.425,.221,.164],[.484,.193,.136],[.523,.139,.103]];
  {
    const side = 1;
    const positions = [], uv = [], indices = [];
    const columns = 14;
    for (const [row,[y,width,depth]] of jacketRows.entries()) {
      for(let i=0;i<=columns;i++){
        const t = i/columns;
        const angle = .62 + t*2.00;
        const fold = (Math.sin(t*23+row*.8)+Math.cos(t*15-row*.7))*.006;
        positions.push(side*Math.sin(angle)*(width+fold),y+(t-.5)*.026,Math.cos(angle)*(depth+fold));
        uv.push(t,row/(jacketRows.length-1));
        if (row && i) {
          const d=row*(columns+1)+i, c=d-1, b=d-columns-1, a=b-1;
          indices.push(a,c,b,b,c,d);
        }
      }
    }
    const panel = new BufferGeometry();
    panel.setAttribute("position",new Float32BufferAttribute(positions,3));
    panel.setAttribute("uv",new Float32BufferAttribute(uv,2));
    panel.setIndex(indices);
    panel.computeVertexNormals();
    model(torso,panel,cloth,0,0,0);
    const collar=node(torso,side*.105,.523,.112);
    collar.rotation.y=side*.40;
    decal(collar,cream,[[-side*.050,-.056],[-side*.056,.042],[side*.047,.086],
      [side*.058,.038],[side*.041,-.054]],.012);
    line(collar,seam,[[-side*.043,-.039,.013],[-side*.052,.034,.013],[side*.045,.077,.013]],.004);
    line(torso,cream,jacketRows.map(([y,width,depth])=>[side*Math.sin(.62)*width,y-.013,Math.cos(.62)*depth]),.006);
  }
  line(torso,leather,[[-.13,.486,-.065],[-.071,.395,-.133],[.003,.341,-.145],
    [.086,.281,-.118],[.112,.245,-.084]],.024);
  line(torso,leather,[[.136,.490,-.070],[.087,.396,-.129],[.002,.341,-.151],
    [-.085,.285,-.124],[-.125,.243,-.085]],.018);
  const backClasp = box(torso,bronze,0,.342,-.155,.057,.052,.018);
  backClasp.rotation.z=.76;
  box(torso,darkLeather,0,.342,-.170,.039,.034,.014).rotation.z=.76;
  for (const x of [-.067,-.033,0,.033,.067]) {
    const cartridge = rod(waist,bronze,v(x,.016,-.148),v(x,.085,-.150),.012);
    cartridge.rotation.z=-.15;
    band(waist,iron,x,.060,-.161,.008,.014);
  }
  rod(torso, leather, v(0, .51, 0), v(0, .58, 0), .093);
  rod(torso, copper, v(0, .535, 0), v(0, .565, 0), .103);
  rod(torso, skin, v(0, .55, 0), v(0, .66, 0), .065);
  for (const side of [-1, 1]) {
    const lapel = box(torso, leather, side * .103, .455, .135, .045, .165, .017);
    lapel.rotation.z = side * .39;
    line(torso, seam, [[side*.091,.464,.146], [side*.075,.393,.164], [side*.064,.340,.175]], .006);
    line(torso, seam, [[side*.170,.123,.080], [side*.155,.229,.135], [side*.191,.342,.096]], .006);
    const pocket = box(torso, seam, side*.103, .220, .14, .087, .028, .028);
    pocket.rotation.z = side*.22;
    const welt = box(torso, leather, side*.103, .223, .158, .070, .009, .010);
    welt.rotation.z = side*.22;
    line(torso, cream, [[side*.058,.507,.112], [side*.105,.472,.147], [side*.078,.419,.155]], .006);
  }
  const strap = box(torso, leather, .062, .372, .176, .031, .256, .024);
  strap.rotation.z = -.41;
  const clasp = box(torso, bronze, .021, .279, .194, .083, .055, .017);
  clasp.rotation.z = -.41;
  box(torso, black, .021, .279, .205, .061, .035, .014).rotation.z = -.41;
  ball(torso,bronze,.003,.100,.103,.005,.005,.004);
  ball(torso, navy, -.138,.392,.148,.033,.039,.01);
  ball(torso, teal, -.138,.392,.158,.021,.026,.01);
  ball(waist, navy, 0,0,-.015,.177,.130,.146);
  ball(waist, leather, 0,.05,-.009,.190,.044,.151);
  box(waist, bronze, 0,.052,.145,.078,.057,.024).name = "BeltBuckle";
  box(waist, black, 0,.052,.160,.052,.028,.010);
  const hipPad = ball(waist, darkLeather, -.180,-.087,.046,.050,.107,.070);
  hipPad.name = "RightHipPad";
  box(waist, leather, -.179,.000,.045,.033,.124,.044).rotation.z = -.22;
  ball(waist, bronze, -.206,.018,.041,.010,.012,.012);
  for (const side of [-1,1]) {
    const beltPouch = node(waist, side*.165,0,-.034);
    box(beltPouch, leather, 0,0,0,.080,.123,.104);
    box(beltPouch, seam, 0,.045,.002,.084,.035,.106);
    box(beltPouch, bronze, 0,.022,.059,.031,.034,.009);
  }
  const head = node(torso, 0, .690, .012);
  head.scale.set(.94,1.04,.97);
  const faceProfile = [
    [0,-.142],[.028,-.139],[.055,-.127],[.082,-.104],[.103,-.081],
    [.124,-.052],[.137,-.008],[.132,.035],[.130,.077],[.124,.115],
    [.105,.147],[.071,.169],[0,.178],
  ];
  const rows = faceProfile.flatMap(([radius,y],i) => {
    if (i===faceProfile.length-1) return [new Vector2(radius,y)];
    const [nextRadius,nextY] = faceProfile[i+1];
    return [0,1,2,3].map(step => new Vector2(mix(radius,nextRadius,step/4),mix(y,nextY,step/4)));
  });
  function facialRelief(x,y) {
    const jaw = Math.exp(-(((y+.117)/.037)**2)-((x/.099)**2))*.025;
    const cheek = Math.exp(-(((y+.002)/.044)**2)-(((Math.abs(x)-.089)/.035)**2))*.016;
    const bridge = Math.exp(-((x/.020)**2)-(((y-.012)/.046)**2))*.022;
    const tip = Math.exp(-((x/.022)**2)-(((y+.023)/.017)**2))*.030;
    const wing = Math.exp(-(((Math.abs(x)-.018)/.010)**2)-(((y+.029)/.011)**2))*.012;
    const lips = Math.exp(-((x/.055)**2)-(((y+.066)/.024)**2))*.013;
    const socket = Math.exp(-(((Math.abs(x)-.057)/.031)**2)-(((y-.032)/.023)**2))*.009;
    return {depth:jaw+cheek+bridge+tip+wing+lips-socket,cheek,bridge,tip,socket};
  }
  // Cosmetics share the sculpted face surface, including its depth at the outer corners.
  function skinDepth(x,y) {
    let i=1;
    while(i<faceProfile.length-1 && faceProfile[i][1]<y) i++;
    const [r0,y0]=faceProfile[i-1], [r1,y1]=faceProfile[i];
    const radius=mix(r0,r1,clamp((y-y0)/(y1-y0),0,1));
    const z=Math.sqrt(Math.max(0,radius*radius-x*x));
    return .86*z+(z/.13)*facialRelief(x,y).depth;
  }
  const faceSegments=96;
  const face = new LatheGeometry(rows, faceSegments);
  const vertices = face.getAttribute("position");
  const tones = [];
  for (let i=0; i<vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const front = Math.max(0,z/.13);
    const relief=facialRelief(x,y);
    vertices.setZ(i,z*.86+front*relief.depth);
    const pigment = skinMid.clone().lerp(skinShadow,clamp((.30-front)*.62+Math.max(0,-y-.086)*1.8,0,.45));
    pigment.lerp(skinRose,Math.min(.47,front*(relief.cheek*16+relief.socket*10)));
    pigment.lerp(skinGlow,Math.min(.28,front*(relief.bridge+relief.tip)*5));
    tones.push(pigment.r,pigment.g,pigment.b);
  }
  face.setAttribute("color",new Float32BufferAttribute(tones,3));
  face.computeVertexNormals();
  // The duplicated ends of the lathe meet down the centre of the face.
  const normals=face.getAttribute("normal");
  for(let row=0;row<rows.length;row++){
    const last=faceSegments*rows.length+row;
    const smooth=v().fromBufferAttribute(normals,row).add(v().fromBufferAttribute(normals,last)).normalize();
    normals.setXYZ(row,smooth.x,smooth.y,smooth.z);
    normals.setXYZ(last,smooth.x,smooth.y,smooth.z);
  }
  model(head,face,faceMaterial,0,0,0).name="RivetFace";
  function featureStrip(parent, material, facing, point, columns=24) {
    const positions=[], indices=[], across=4;
    for(let i=0;i<=columns;i++) {
      for(let j=0;j<=across;j++) {
        positions.push(...point(i/columns,j/across));
        if(!i || !j) continue;
        const d=i*(across+1)+j,c=d-1,b=d-(across+1),a=b-1;
        if(facing>0) indices.push(a,c,b,c,d,b);
        else indices.push(a,b,c,c,b,d);
      }
    }
    const geometry=new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(positions,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh=model(parent,geometry,material,0,0,0);
    mesh.castShadow=false;
    return mesh;
  }
  for (const side of [-1,1]) {
    const x=side*.014,y=-.034;
    const nostril=ball(head,blush,x,y,skinDepth(x,y)+.0005,.0043,.0016,.0011);
    nostril.rotation.z=side*.34;
  }
  const eyes = [];
  const lowerLid=mat(0x945f54);
  const eyeFold=mat(0xb67d65);
  for (const side of [-1,1]) {
    const ear = ball(head, skin, side*.134,-.003,-.002,.030,.044,.024);
    ear.rotation.z = -side*.24;
    ball(head, blush, side*.147,-.006,.011,.011,.025,.012);
    const cx=side*.055, cy=.032, half=.032;
    const eye = node(head,cx,cy,skinDepth(cx,cy));
    eye.scale.set(1,.83,1);
    eyes.push(eye);
    const arch=u=>Math.pow(Math.max(0,1-u*u),.77);
    const top=u=>.0022*u+.0127*arch(u);
    const bottom=u=>.0017*u-.0112*arch(u);
    function eyePoint(u,y,lift) {
      const x=cx+side*half*u, lo=bottom(u), hi=top(u);
      const v=clamp((y-lo)/Math.max(.0001,hi-lo),0,1);
      const bulge=.0062*Math.max(0,1-u*u)*4*v*(1-v);
      return [x-cx,y/.83,skinDepth(x,cy+y)-eye.position.z+.0015+bulge+lift];
    }
    function eyeBand(material,from,to,low,high,lift) {
      return featureStrip(eye,material,side,(t,s)=>{
        const u=mix(from,to,t);
        return eyePoint(u,mix(low(u),high(u),s),lift);
      });
    }
    eyeBand(ivory,-1,1,bottom,top,0);
    const gaze=-.045*side;
    function irisBand(material,halfWidth,halfHeight,lift) {
      const radius=u=>halfHeight*Math.sqrt(Math.max(0,1-((u-gaze)/halfWidth)**2));
      const clipped=(u,y)=>clamp(y,bottom(u)+.0004,top(u)-.0004);
      eyeBand(material,gaze-halfWidth,gaze+halfWidth,u=>clipped(u,.0037-radius(u)),
        u=>clipped(u,.0037+radius(u)),lift);
    }
    irisBand(liner,.474,.0158,.0004);
    irisBand(iris,.429,.0146,.0008);
    irisBand(liner,.226,.0068,.0013);
    const catchlight=eyePoint(gaze-.101*side,.0076,.0019);
    ball(eye,ivory,...catchlight,.00255,.0027,.0008).castShadow=false;
    eyeBand(lowerLid,-.85,.99,u=>bottom(u)-.0017*arch(u),bottom,.0009);
    eyeBand(liner,-1,1,u=>top(u)-.0019*arch(u),
      u=>top(u)+(.0025+.0019*(u+1)/2)*arch(u),.0014);
    eyeBand(eyeFold,-.74,.84,u=>top(u)+.0050,
      u=>top(u)+.0050+.0015*Math.sin(Math.PI*(u+.74)/1.58),.0005);
    featureStrip(head,browInk,side,(t,s)=>{
      const x=side*(.024+.072*t);
      const arc=Math.sin(t*Math.PI);
      const low=.043+.0095*arc+.015*t+(side>0?.001:0);
      const thickness=(.0061+.0033*arc)*(1-t**2);
      const y=low+s*thickness;
      return [x,y,skinDepth(x,y)+.0015+.0012*Math.sin(s*Math.PI)*arc];
    });
    for (const [x,y,r] of [[.072,-.011,.0021],[.082,-.015,.0025],
      [.091,-.013,.0018],[.078,-.021,.0015]]) {
      ball(head,soot,side*x,y,skinDepth(x,y)+.0004,r,r,.0010);
    }
  }
  for (let i=0; i<12; i++) {
    const angle = i*Math.PI/6;
    const next = angle+Math.PI/6;
    rod(head,bronze,v(.151+Math.cos(angle)*.009,-.046+Math.sin(angle)*.015,.012),
      v(.151+Math.cos(next)*.009,-.046+Math.sin(next)*.015,.012),.0028);
  }
  const grease=mat(0x87644f);
  for(const [x0,y0,length,width] of [[.091,-.020,.021,.0054],[.098,-.026,.016,.0031]]){
    featureStrip(head,grease,1,(t,s)=>{
      const x=x0+length*t, y=y0+.011*t+(s-.5)*width*Math.sin(Math.PI*t);
      return [x,y,skinDepth(x,y)+.0007];
    },12);
  }
  for(const [x,y] of [[-.050,.505],[.044,.487]]){
    band(torso,bronze,x,y,.146,.044,.025);
    band(torso,iron,x,y,.161,.034,.016);
    band(torso,mat(0x23414b,.24,.16),x,y,.174,.026,.013);
    band(torso,bronze,x,y,.178,.037,.006);
    band(torso,mat(0x263541,.30,.18),x,y,.182,.031,.006);
    ball(torso,cream,x-.008,y+.010,.186,.010,.003,.0015).rotation.z=.55;
  }
  const lipShade=mat(0x71443d), lowerLip=mat(0xbf7667);
  const lipLine=u=>-.067+.0008*u-.0025*u*u;
  const lipArch=u=>Math.max(0,1-u*u);
  function lipBand(material,from,to,low,high,volume,lift=0) {
    featureStrip(head,material,1,(t,s)=>{
      const u=mix(from,to,t), x=.003+.040*u, y=mix(low(u),high(u),s);
      return [x,y,skinDepth(x,y)+.00145+lift+volume*Math.sin(Math.PI*s)*lipArch(u)];
    },32);
  }
  const opening=u=>.0016*lipArch(u)*(1+.30*u);
  lipBand(lipShade,-1,1,u=>lipLine(u)-opening(u),lipLine,0);
  lipBand(lip,-1,1,lipLine,u=>lipLine(u)+lipArch(u)*(.0045+.0023*Math.exp(-(((Math.abs(u)-.27)/.17)**2))),.0016);
  lipBand(lowerLip,-1,1,u=>lipLine(u)-opening(u)-.0072*lipArch(u),
    u=>lipLine(u)-opening(u),.0017);
  const updateHair = createRivetHair(THREE,head,copper,bronze);
  const scarf = [];
  let hem = node(waist, .113,.045,-.118);
  for (let i=0; i<4; i++) {
    const segment = node(hem, 0,-.062,i === 0 ? 0 : -.007);
    const panel = ball(segment, i%2 ? seam : copper, 0,-.031,0,.045-i*.006,.05,.011);
    panel.rotation.z = -.10;
    scarf.push(segment);
    hem = segment;
  }

  const legs = [-1, 1].map((side) => {
    const hip = node(rig, side*.102,.872,.005);
    const knee = node(hip, 0,-.365,0);
    const shoe = node(knee, 0,-.335,0);
    const trouser = side>0 ? mulberry : navy;
    ball(hip, trouser, 0,-.149,-.006,.096,.226,.092);
    for(let i=0;i<3;i++){
      const y=-.125-i*.052;
      line(hip,side>0 ? slate : seam,[[side*.024,y,.086],[side*.053,y-.019,.079],
        [side*.072,y-.038,.063]],.0026);
    }
    rod(hip,leather,v(0,-.143,0),v(0,-.195,0),.096,.094);
    box(hip,bronze,side*.039,-.167,.090,.035,.043,.014);
    box(hip,leather,side*.039,-.167,.100,.020,.026,.012);
    ball(hip, slate, side*.047,-.195,.077,.052,.137,.024);
    line(hip, seam, [[side*.071,-.040,.055], [side*.084,-.155,.043], [side*.070,-.252,.052]], .004);
    ball(knee, side>0 ? mulberry : slate, 0,-.145,0,.069,.197,.069);
    ball(knee, leather, 0,-.010,.053,.073,.079,.050);
    ball(knee, copper, 0,-.016,.088,.056,.056,.019);
    box(knee, bronze, 0,-.018,.106,.046,.012,.008);
    ball(knee, leather, 0,-.267,.010,.069,.112,.069);
    ball(shoe, leather, 0,-.042,.004,.069,.119,.072);
    line(knee, seam, [[side*.061,-.135,.037],[side*.062,-.218,.038],[side*.048,-.311,.047]],.004);
    ball(shoe, black, 0,-.098,.028,.082,.068,.124);
    ball(shoe, leather, 0,-.077,.071,.078,.061,.093);
    box(shoe, steel, 0,-.143,.039,.137,.025,.192).name = side < 0 ? "RightSole" : "LeftSole";
    box(shoe, copper, 0,-.093,.145,.092,.026,.024);
    for (let i=0; i<4; i++) {
      const y=-.012-i*.021, z=.065+i*.018;
      for (const edge of [-1,1]) ball(shoe,iron,edge*.041,y,z,.010,.010,.007);
      line(shoe,slate,[[-.041,y,z+.005],[.004,y-.009,z+.010],[.041,y-.018,z+.009]],.004);
      line(shoe,slate,[[.041,y,z+.005],[.004,y-.009,z+.010],[-.041,y-.018,z+.009]],.004);
    }
    return { hip, knee, shoe, side };
  });

  const gun = node(rig);
  gun.name = "HipWeapon";
  // The right hand stays on the outside grip. The left crosses to the forward, inboard grip.
  const rearHook = v(-.071,.145,-.105);
  const miniFrontHook = v(.142,.151,.120);
  const cannonRearGrip = v(-.048,-.163,.103);
  const cannonFrontGrip = v(.139,-.177,.310);
  const muzzle = node(gun, 0,0,.640);
  const mini = stageMinigun();
  const cannon = stageCannon();
  const saddleInCarrier = cannon.root.position.clone().add(cannon.saddle.position);
  const miniTip = v(0,0,.637), cannonTip = v(0,0,.842);
  const miniAxis = miniTip.clone().sub(rearHook).normalize();
  const cannonAxis = cannonTip.clone().sub(cannonRearGrip).normalize();
  const handoffAxis = miniAxis.clone().add(cannonAxis).normalize();
  const neutral = new THREE.Quaternion();
  const miniHandoff = new THREE.Quaternion().setFromUnitVectors(miniAxis,handoffAxis);
  const cannonHandoff = new THREE.Quaternion().setFromUnitVectors(cannonAxis,handoffAxis);
  function grip(parent, hook, name) {
    const top = hook.clone().add(v(0,.058,0));
    const bottom = hook.clone().add(v(0,-.058,0));
    rod(parent, leather, bottom, top, .021).name = name;
    for (let i=0; i<5; i++) {
      const ridge = hook.clone().add(v(0,-.040+i*.020,0));
      rod(parent, black, ridge, ridge.clone().add(v(0,.004,0)), .023);
    }
    const foot = v(hook.x*.72,.065,hook.z);
    const brace = v(hook.x,.117,hook.z+.044);
    rod(parent, steel, foot, bottom, .018);
    rod(parent, bronze, top, brace, .015);
    rod(parent, steel, brace, foot.clone().add(v(0,0,.046)), .016);
    ball(parent, bronze, bottom.x,bottom.y,bottom.z,.025,.010,.025);
  }
  function stageMinigun() {
    const root = node(gun);
    root.name = "Minigun";
    box(root, navy, 0,.019,-.088,.175,.156,.192);
    band(root, steel, 0,0,-.025,.112,.098);
    band(root, teal, 0,0,.030,.114,.026);
    band(root, iron, 0,0,.087,.119,.079);
    band(root, copper, 0,0,.137,.118,.029);
    band(root, bronze, 0,0,.168,.101,.032);
    band(root, navy, .010,-.073,-.013,.109,.143);
    band(root, copper, .010,-.073,.062,.112,.027);
    band(root, leather, .010,-.073,.081,.083,.022);
    for (const side of [-1,1]) {
      const cheek = box(root, copper, side*.087,.027,-.115,.024,.118,.111);
      if (side > 0) cheek.name = "InboardReceiver";
      box(root, iron, side*.096,.019,-.030,.016,.074,.104);
      for (let i=0; i<3; i++) box(root, energy, side*.105,.020,-.060+i*.023,.008,.023,.008);
    }
    grip(root, rearHook, "RearGrip");
    grip(root, miniFrontHook, "FrontGrip");
    const rotor = node(root, 0, 0, .17);
    band(rotor, steel, 0,0,.365,.100,.041);
    band(rotor, copper, 0,0,.407,.100,.035);
    for (let i=0; i<4; i++) {
      const a = Math.PI*.5*i;
      const x = Math.cos(a)*.057, y = Math.sin(a)*.057;
      band(rotor, steel, x,y,.233,.024,.427,10);
      band(rotor, iron, x,y,.399,.029,.066,10);
      band(rotor, black, x,y,.448,.018,.004,10);
    }
    band(rotor, teal, 0,0,.433,.029,.024);
    return { root, rotor };
  }
  function stageCannon() {
    const root = node(gun);
    root.name = "Cannon";
    // Common palm pivot lets the weapon change while the trigger hand keeps its hold.
    root.position.subVectors(rearHook,cannonRearGrip);
    box(root, navy, 0,.023,-.088,.184,.168,.192);
    band(root, steel, 0,0,-.170,.086,.182,8);
    band(root, iron, 0,0,-.266,.099,.068,8);
    band(root, bronze, 0,0,-.300,.104,.025,8);
    band(root, navy, 0,0,-.319,.077,.020,8);
    box(root, steel, .071,-.072,-.070,.154,.042,.157);
    const saddle = box(root, darkLeather, .116,-.103,-.072,.113,.042,.171);
    saddle.name = "CannonShoulderSaddle";
    band(root, copper, 0,0,.035,.115,.118,8);
    band(root, iron, 0,0,.165,.157,.171,8);
    band(root, steel, 0,0,.334,.143,.180,8);
    band(root, bronze, 0,0,.361,.146,.020,8);
    const tube=node(root,0,0,.188);
    band(tube, copper, 0,0,.300,.150,.143,8);
    band(tube, iron, 0,0,.427,.155,.190,8);
    band(tube, bronze, 0,0,.548,.170,.074,8);
    band(tube, steel, 0,0,.589,.149,.038,8);
    band(tube, black, 0,0,.610,.130,.012,10);
    band(tube, energy, 0,0,.621,.100,.014,12);
    for(let tooth=0;tooth<8;tooth++){
      const vane=node(tube,0,0,.632);
      vane.rotation.z=tooth*Math.PI/4;
      box(vane,teal,0,.059,0,.018,.065,.014).rotation.z=.28;
    }
    band(tube, energy,0,0,.643,.031,.012).name = "CannonMuzzleLens";
    band(tube, black, 0,0,.628,.080,.004,10);
    for (let i=0; i<4; i++) {
      const a = Math.PI*.5*i;
      const fin = node(root);
      fin.rotation.z = a;
      box(fin, copper, 0,.142,.226,.078,.052,.208);
      box(fin, teal, 0,.175,.226,.032,.019,.145);
      box(fin, bronze, 0,.150,.382,.087,.035,.042);
    }
    line(root,bronze,[[-.104,.079,-.03],[-.17,.079,.038],[-.184,.023,.133],[-.174,-.026,.207]],.019);
    const underside = node(root);
    underside.rotation.z = Math.PI;
    grip(underside, v(-cannonRearGrip.x,-cannonRearGrip.y,cannonRearGrip.z), "RearGrip");
    grip(underside, v(-cannonFrontGrip.x,-cannonFrontGrip.y,cannonFrontGrip.z), "FrontGrip");
    return { root, saddle };
  }

  const arms = [-1, 1].map((side) => {
    const limb = side < 0 ? "Right" : "Left";
    const shoulder = v(side*.208,.434,.012);
    const pad = node(torso, shoulder.x,shoulder.y,shoulder.z);
    pad.name = limb+"Shoulder";
    pad.rotation.z = -side*.24;
    const shoulderCap = ball(pad, side > 0 ? copper : cloth, 0,0,0,side > 0 ? .111 : .090,.090,.102);
    if (side < 0) shoulderCap.name = "RightShoulderPad";
    if (side > 0) {
      for (let plate=0;plate<3;plate++){
        const lobe=ball(pad,copper,.027+plate*.018,.028-plate*.034,.006,
          .099-plate*.012,.063,.115-plate*.012);
        lobe.rotation.z=-.34;
        line(pad,bronze,[[.018+plate*.02,.055-plate*.035,.092],[.068+plate*.019,.040-plate*.035,.081],
          [.100+plate*.012,.006-plate*.035,.04]],.007);
      }
      ball(pad, bronze, .031,.008,.048,.040,.066,.021);
      box(pad, iron, .043,.011,.067,.019,.061,.012);
      for(const x of [-.049,.012,.061])ball(pad,bronze,x,.028,.088,.014,.014,.013);
    } else {
      ball(pad, cream, -.027,.006,.034,.049,.065,.043);
      box(pad, seam, -.054,.003,.073,.036,.024,.01);
    }
    if(side<0){
      const insignia=node(pad,-.047,-.039,.070);
      insignia.rotation.y=-.6;
      decal(insignia,teal,[[-.025,-.010],[.007,.018],[.000,.002],[.021,.006],
        [-.008,-.022],[-.003,-.007]],.008);
    }
    const upper = rod(torso, side>0 ? cloth : skin, v(), v(0,.1,0), .051);
    const lower = rod(torso, skin, v(), v(0,.1,0), .051);
    upper.name = limb+"UpperArm";
    lower.name = limb+"Forearm";
    const cuff = rod(torso, leather, v(), v(0,.1,0), .054);
    const elbowCap = ball(torso, cream, 0,0,0,.062,.060,.055);
    const hand = node(gun);
    hand.name = limb+"Hand";
    ball(hand, leather, side*.027,-.001,0,.022,.043,.031);
    ball(hand, black, side*.029,.015,-.017,.027,.031,.030);
    const fingers = [];
    for (let i=0; i<4; i++) {
      const finger = node(hand, side*.024,-.027+i*.016,.014);
      ball(finger, leather, -side*.009,0,.010,.017,.008,.009);
      ball(finger, leather, -side*.026,0,.011,.014,.007,.008);
      ball(finger, darkLeather, -side*.040,0,.003,.008,.007,.010);
      fingers.push(finger);
    }
    const thumb = node(hand, side*.012,.024,-.018);
    ball(thumb, leather, -side*.008,-.002,-.005,.019,.012,.011);
    ball(thumb, darkLeather, -side*.026,-.008,.001,.012,.009,.013);
    const wristSocket = v(side*.029,.035,-.024);
    return { side, shoulder, pad, upper, lower, cuff, elbowCap, hand, fingers, thumb, wristSocket };
  });
  const stored = { moving: 0, gait: 0, time: 0, recoil: 0, swapClock: 0,
    weapon: "mini", shown: "mini", barrelSpin: 0, ready: 0 };
  const upperLength = .318, foreLength = .291;
  const wrist = v(), axis = v(), pole = v(), elbow = v(), cuffStart = v();
  const gunToTorso = new THREE.Matrix4();
  const torsoToGun = new THREE.Matrix4(), offeredHand = v();
  const shoulderCrest = v(-.245,.517,.018);
  const cannonAt = v(), rotatedSaddle = v();
  const rotatedGrip = v(), miniFront = v(), cannonFront = v();
  const duration = .44;
  function ease(t) {
    return t*t*(3 - 2*t);
  }
  function update(p = {}, dt = 1/60, time) {
    const tick = clamp(dt || 0, 0, .05);
    const pose = stored;
    pose.time = Number.isFinite(time) ? time : pose.time + tick;
    const t = pose.time;
    const request = p.weapon === "cannon" ? "cannon" : "mini";
    const isSimPose = Number.isFinite(p.swapMax) && Number.isFinite(p.swapT);
    if (request !== pose.weapon && !isSimPose) {
      pose.weapon = request;
      pose.swapClock = duration;
    }
    const dying = Number.isFinite(p.hp) && p.hp <= 0;
    const running = p.moving && !dying ? 1 : 0;
    pose.moving = mix(pose.moving, running, Math.min(1, tick*12));
    pose.gait += tick*(6.8+pose.moving*6.5);
    pose.swapClock = Math.max(0,pose.swapClock-tick);
    const switchProgress = isSimPose ?
      1-clamp(p.swapT/Math.max(.01,p.swapMax),0,1) : 1-pose.swapClock/duration;
    if (isSimPose) {
      pose.shown = switchProgress > .45 && p.swapT > 0 ?
        (p.nextWeapon === "cannon" ? "cannon" : "mini") : request;
    } else if (switchProgress > .45) pose.shown = pose.weapon;
    const destination = isSimPose && p.swapT > 0 ? p.nextWeapon : request;
    const miniCarry = destination === "mini" ? ease(switchProgress) : 1-ease(switchProgress);
    const shoulderCarry = 1-miniCarry;
    const switching = Math.sin(switchProgress*Math.PI);
    const offhand = ease(clamp(Math.sin(switchProgress*Math.PI)*1.23-.16,0,1));
    const recoilTarget = Number.isFinite(p.recoil) ?
      clamp(p.recoil/(pose.shown === "cannon" ? 1 : .4),0,1) :
      clamp((p.fireT || 0)/(pose.shown === "cannon" ? .22 : .115),0,1);
    pose.recoil = mix(pose.recoil, recoilTarget, Math.min(1,tick*26));
    const kick = pose.recoil*(pose.shown === "cannon" ? 1 : .4);
    const gait = Math.sin(pose.gait)*pose.moving;
    const inhale = Math.sin(t*3.5)*.009;
    const dash = clamp((p.dashTime || p.dashing || p.dashT || 0)*5,0,1);
    const planted = shoulderCarry*(1-pose.moving)*(1-dash);
    rig.position.y = Math.abs(gait)*.029 + inhale*(1-planted) - .064*planted;
    rig.rotation.x = pose.moving*.045 + dash*.27;
    rig.rotation.z = dying ? 1.15 : gait*.031;
    torso.position.y = .94+inhale*.42*planted;
    torso.rotation.x = .018 + miniCarry*.035 + shoulderCarry*.075 + pose.moving*.12 - kick*.17;
    torso.rotation.y = -.29*miniCarry - .22*shoulderCarry + gait*.105 - switching*.18;
    torso.rotation.z = .080*miniCarry - .065*shoulderCarry - gait*.046 - switching*.08;
    waist.rotation.y = -gait*.104;
    head.rotation.y = .25*miniCarry + .19*shoulderCarry - gait*.060 + switching*.115;
    head.rotation.z = -.06*miniCarry - .105*shoulderCarry + gait*.034 - Math.sin(t*1.3)*.023;
    const blink = Math.pow(Math.max(0,Math.cos(t*1.35+1.9)), 160);
    for (const eye of eyes) eye.scale.y = .83*Math.max(.08,1-blink*.92);
    for (const leg of legs) {
      const step = gait * leg.side;
      leg.hip.rotation.z = leg.side*(.080+.046*miniCarry+.175*shoulderCarry+switching*(leg.side < 0 ? -.14 : .042));
      leg.hip.rotation.y = leg.side*.070*miniCarry;
      // Set the right foot back to take the load; the other leg leads.
      leg.hip.rotation.x = leg.side < 0
        ? .20+.075*shoulderCarry-.025*planted-.38*Math.min(0,step)-.18*Math.max(0,step)+dash*.13+switching*.23
        : -.055*miniCarry-.12*shoulderCarry-.28*planted-step*.55-pose.moving*.055-dash*.25;
      leg.knee.rotation.x = Math.max(0,step)*.88+.042+shoulderCarry*(.11+kick*.045*(1-planted))+(leg.side<0?-.062:.368)*planted;
      leg.shoe.rotation.x = -leg.hip.rotation.x*(.8+.2*planted)-leg.knee.rotation.x*(.86+.14*planted);
      leg.shoe.rotation.z = -leg.hip.rotation.z*planted;
    }
    updateHair(t,pose.moving,dash,kick,switching);
    for (const [i, segment] of scarf.entries()) {
      segment.rotation.x = -.32 - pose.moving*.24 - dash*.24 +
        Math.sin(t*8-i*.9)*(.052+pose.moving*.16);
      segment.rotation.z = Math.sin(t*6.7-i*.8)*.12 + switching*.20;
    }
    mini.root.visible = pose.shown !== "cannon";
    cannon.root.visible = !mini.root.visible;
    // Both barrels pass through the same direction around the trigger hand at the hand-off.
    const handoff = ease(Math.min(switchProgress/.45,(1-switchProgress)/.55));
    mini.root.quaternion.slerpQuaternions(neutral,miniHandoff,handoff);
    cannon.root.quaternion.slerpQuaternions(neutral,cannonHandoff,handoff);
    mini.root.position.copy(rearHook).sub(rotatedGrip.copy(rearHook).applyQuaternion(mini.root.quaternion));
    cannon.root.position.copy(rearHook).sub(rotatedGrip.copy(cannonRearGrip).applyQuaternion(cannon.root.quaternion));
    miniFront.copy(miniFrontHook).applyQuaternion(mini.root.quaternion).add(mini.root.position);
    cannonFront.copy(cannonFrontGrip).applyQuaternion(cannon.root.quaternion).add(cannon.root.position);
    const heavy = cannon.root.visible ? 1 : 0;
    const firing = recoilTarget > .04 || p.spin > .08 || p.fireT > .035;
    pose.ready = firing ? 1 : mix(pose.ready,0,Math.min(1,tick*5));
    torso.updateMatrix();
    gun.rotation.set(mix(-.070,.20,miniCarry)*(1-pose.ready)-rig.rotation.x+dash*mix(.075,.20,miniCarry)+switching*.16-kick*.025,
      mix(-.014,.038,miniCarry)*(1-pose.ready)-switching*.075,
      mix(-.035,.035,miniCarry)+gait*mix(.009,.022,miniCarry)+switching*.10);
    // Locate the saddle from the animated shoulder, then pivot the recoil around it.
    cannonAt.copy(shoulderCrest).applyMatrix4(torso.matrix)
      .sub(rotatedSaddle.copy(saddleInCarrier).applyQuaternion(gun.quaternion));
    gun.position.set(mix(cannonAt.x,-.306+gait*.007,miniCarry)-switching*.065,
      mix(cannonAt.y-kick*.008,.742-kick*.032+inhale*.28+Math.abs(gait)*.006,miniCarry)-switching*.018,
      mix(cannonAt.z-kick*.024,.150-kick*.048,miniCarry)+switching*.050);
    const activeGun = heavy ? cannon.root : mini.root;
    muzzle.quaternion.copy(activeGun.quaternion);
    muzzle.position.copy(heavy ? cannonTip : miniTip).applyQuaternion(activeGun.quaternion).add(activeGun.position);
    pose.barrelSpin = (pose.barrelSpin + tick*(recoilTarget*28+pose.recoil*14+(p.spin||0)*20)) % (2*Math.PI);
    mini.rotor.rotation.z = pose.barrelSpin;
    const reach = p.reunionReach || 0;
    gun.rotation.x += reach*.17;
    gun.updateMatrix();
    gunToTorso.copy(torso.matrix).invert().multiply(gun.matrix);
    if(reach){
      torsoToGun.copy(gunToTorso).invert();
      offeredHand.set(.37,.24,.47).applyMatrix4(torsoToGun);
    }
    for (const arm of arms) {
      const { side, shoulder, pad, upper, lower, cuff, elbowCap, hand, fingers, thumb, wristSocket } = arm;
      const support = side > 0;
      shoulder.z = .012+(support ? .028*miniCarry+.050*shoulderCarry : switching*.022);
      pad.position.copy(shoulder);
      if (support) {
        hand.position.lerpVectors(cannonFront,miniFront,miniCarry);
        hand.position.x += offhand*.099;
        hand.position.y += offhand*.091;
        hand.position.z -= offhand*.040;
        if(reach) hand.position.lerp(offeredHand,reach);
      } else hand.position.copy(rearHook);
      hand.rotation.z = support ? .14+.20*offhand : -.09-.05*switching;
      fingers.forEach((finger, i) => {
        finger.rotation.y = side*(support ? Math.max(offhand,reach) : switching*.09)*(.75-i*.12);
      });
      thumb.rotation.x = support ? -offhand*.59 : 0;
      hand.updateMatrix();
      wrist.copy(wristSocket).applyMatrix4(hand.matrix).applyMatrix4(gunToTorso);
      axis.subVectors(wrist,shoulder);
      const span = axis.length();
      axis.divideScalar(span);
      pole.set(side*(support ? .76 : .62),-.52,support ? -.18 : -.71);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const along = (upperLength**2-foreLength**2+span**2)/(2*span);
      const height = Math.sqrt(Math.max(0,upperLength**2-along**2));
      elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(pole,height);
      placeRod(upper,shoulder,elbow,side>0?.056:.048);
      placeRod(lower,elbow,wrist,.045);
      placeRod(cuff,cuffStart.copy(wrist).lerp(elbow,.34),wrist,.057);
      elbowCap.position.copy(elbow);
    }
  }
  update({}, 0, 0);
  return { group, update, muzzle };
}

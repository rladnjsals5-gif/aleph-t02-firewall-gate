/* Rivet's original procedural rig. Model space uses +Y up and +Z forward. */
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
  const hair = [mat(0x111b43, .08, .53), mat(0x1d315e, .08, .46),
    mat(0x30518a, .07, .42), mat(0x557ab1, .05, .40)];
  const hairFacet = new MeshStandardMaterial({ vertexColors: true, roughness: .43, metalness: .065 });
  const lockDark = new Color(0x101837);
  const lockLight = new Color(0x415f9e);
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
  function sweptLock(parent, guides, widths, thickness, shade) {
    const path = new CatmullRomCurve3(guides.map(([x, y, z]) => v(x, y, z)));
    const sides = 10, slices = 18;
    const positions = [], shades = [], indices = [];
    for(let i=0;i<=slices;i++) {
      const u = i/slices, center = path.getPointAt(u), tangent = path.getTangentAt(u);
      const across = v(-tangent.y, tangent.x, 0).normalize();
      const raised = tangent.clone().cross(across);
      const j = Math.min(widths.length-2, Math.floor(u*(widths.length-1)));
      const width = mix(widths[j],widths[j+1],u*(widths.length-1)-j);
      for(let s=0;s<sides;s++) {
        const angle = s*2*Math.PI/sides;
        const point = center.clone().addScaledVector(across, Math.cos(angle)*width)
          .addScaledVector(raised, Math.sin(angle)*width*thickness);
        positions.push(point.x, point.y, point.z);
        const sheen = clamp(.18 + shade + u*.25 + Math.max(0,Math.sin(angle))*.36 + Math.sin(angle*5+u*2)*.075,0,1);
        const color = lockDark.clone().lerp(lockLight,sheen);
        shades.push(color.r,color.g,color.b);
        if(i < slices) {
          const a = i*sides+s, b = i*sides+((s+1)%sides);
          indices.push(a,b,a+sides,b,b+sides,a+sides);
        }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(positions,3));
    geometry.setAttribute("color",new Float32BufferAttribute(shades,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    model(parent, geometry, hairFacet, 0, 0, 0);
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
  // The short right-side jacket panel wraps from the pauldron around the ribs.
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
  box(waist, bronze, 0,.052,.145,.078,.057,.024);
  box(waist, black, 0,.052,.160,.052,.028,.010);
  for (const side of [-1,1]) {
    const beltPouch = node(waist, side*.165,0,-.034);
    box(beltPouch, leather, 0,0,0,.080,.123,.104);
    box(beltPouch, seam, 0,.045,.002,.084,.035,.106);
    box(beltPouch, bronze, 0,.022,.059,.031,.034,.009);
  }
  const pigtails = [];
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
  const face = new LatheGeometry(rows, 96);
  const vertices = face.getAttribute("position");
  const tones = [];
  for (let i=0; i<vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const front = Math.max(0,z/.13);
    const jaw = Math.exp(-(((y+.119)/.034)**2))*.032;
    const cheekbone = Math.exp(-(((y+.003)/.043)**2)-(((Math.abs(x)-.093)/.034)**2))*.017;
    const bridge = Math.exp(-( (x/.016)**2 )-(((y-.013)/.039)**2))*.026;
    const tip = Math.exp(-( (x/.020)**2 )-(((y+.025)/.014)**2))*.043;
    const alae = Math.exp(-(((Math.abs(x)-.017)/.009)**2)-(((y+.029)/.010)**2))*.014;
    const lips = Math.exp(-( (x/.057)**2 )-(((y+.062)/.024)**2))*.013;
    const socket = Math.exp(-(((Math.abs(x)-.058)/.027)**2)-(((y-.029)/.020)**2))*.009;
    vertices.setZ(i,z*.86+front*(jaw+cheekbone+bridge+tip+alae+lips-socket));
    const pigment = skinMid.clone().lerp(skinShadow,clamp((.30-front)*.62+Math.max(0,-y-.086)*1.8,0,.45));
    pigment.lerp(skinRose,Math.min(.54,front*(cheekbone*20+socket*13)));
    pigment.lerp(skinGlow,Math.min(.32,front*(bridge+tip)*5));
    tones.push(pigment.r,pigment.g,pigment.b);
  }
  face.setAttribute("color",new Float32BufferAttribute(tones,3));
  face.computeVertexNormals();
  model(head,face,faceMaterial,0,0,0);
  for (const side of [-1,1]) {
    const nostril=ball(head,soot,side*.012,-.034,.133,.005,.0025,.0017);
    nostril.rotation.z=side*.34;
  }
  const eyes = [];
  for (const side of [-1,1]) {
    const ear = ball(head, skin, side*.134,-.003,-.002,.030,.044,.024);
    ear.rotation.z = -side*.24;
    ball(head, blush, side*.147,-.006,.011,.011,.025,.012);
    const eye = node(head, side*.055,.031,.116);
    eye.rotation.y = side*.44;
    eye.rotation.z = side*.035;
    eye.scale.set(1,.83,1);
    eyes.push(eye);
    const inner = -side*.029;
    const outer = side*.033;
    decal(eye, liner,[[inner,-.004],[inner*.69,.010],[inner*.24,.017],[outer*.29,.018],
      [outer*.71,.012],[outer,.005],[outer*1.10,.008],[outer*.76,-.008],
      [outer*.21,-.013],[inner*.41,-.012]],.006);
    decal(eye, ivory,[[inner*.89,-.004],[inner*.60,.006],[inner*.23,.013],[outer*.28,.013],
      [outer*.64,.009],[outer*.87,.003],[outer*.66,-.005],[outer*.18,-.009],
      [inner*.36,-.009]],.0067);
    ball(eye, iris, .001,.001,.0076,.0105,.0108,.0020);
    ball(eye, black, .002,.001,.0093,.0055,.0077,.0015);
    ball(eye, ivory, .005,.006,.0107,.0026,.0023,.001);
    ball(eye, ivory, -.003,-.003,.0107,.0011,.0011,.001);
    const brow = node(head, side*.060,.063+(side>0?.006:0),.113);
    brow.rotation.y = side*.38;
    brow.rotation.z = side*.12-.015;
    decal(brow,hair[0],[[inner,-.009],[inner*.75,.007],[outer*.57,.011],
      [outer,.003],[outer*.56,.002],[inner*.1,-.001]],.005);
    for (const [x,y,z,r] of [[.072,-.011,.108,.0023],[.082,-.015,.105,.0028],
      [.091,-.013,.100,.0020],[.078,-.021,.104,.0018]]) {
      ball(head,soot,side*x,y,z,r,r,.002);
    }
  }
  for (let i=0; i<12; i++) {
    const angle = i*Math.PI/6;
    const next = angle+Math.PI/6;
    rod(head,bronze,v(.151+Math.cos(angle)*.009,-.046+Math.sin(angle)*.015,.012),
      v(.151+Math.cos(next)*.009,-.046+Math.sin(next)*.015,.012),.0028);
  }
  const lipShade = mat(0x59312d);
  const cheek = node(head,.104,-.020,.082);
  cheek.rotation.y = .65;
  decal(cheek,soot,[[-.018,.008],[.005,.017],[.020,.012],[.013,.002],[.018,-.002],
    [.002,-.009],[-.012,-.009],[-.005,-.003]],.004);
  for(const [x,y] of [[-.050,.505],[.044,.487]]){
    band(torso,bronze,x,y,.146,.044,.025);
    band(torso,iron,x,y,.161,.034,.016);
    band(torso,mat(0x23414b,.24,.16),x,y,.174,.026,.013);
    band(torso,bronze,x,y,.178,.037,.006);
    band(torso,mat(0x263541,.30,.18),x,y,.182,.031,.006);
    ball(torso,cream,x-.008,y+.010,.186,.010,.003,.0015).rotation.z=.55;
  }
  const mouth = node(head,.004,-.065,.119);
  mouth.rotation.z = .23;
  decal(mouth,lip,[[-.040,.002],[-.018,.006],[-.004,.009],[.010,.006],[.025,.009],
    [.044,.017],[.025,.002],[.009,-.009],[-.011,-.010],[-.028,-.004]],.004);
  decal(mouth,lipShade,[[-.036,.001],[-.012,.003],[.009,.004],[.040,.013],[.026,.003],
    [.008,-.005],[-.015,-.005]],.005);
  decal(mouth,ivory,[[-.017,.002],[.010,.004],[.028,.009],[.021,.004],[.006,-.001],
    [-.008,-.002]],.006);
  decal(mouth,skin,[[.001,-.011],[.018,-.008],[.023,-.006],[.016,-.013]],.005);
  ball(head, hair[0], 0,.117,-.032,.144,.094,.119);
  sweptLock(head, [[.099,.130,-.064],[.081,.198,-.042],[.031,.224,-.003],[-.054,.207,.029],
    [-.131,.167,.041]], [.015,.052,.052,.031,.0018],.85,.10);
  sweptLock(head, [[.096,.139,-.032],[.070,.207,.011],[.013,.217,.069],[-.056,.187,.092],
    [-.133,.127,.060]], [.011,.038,.047,.027,.0017],.79,.05);
  sweptLock(head, [[.100,.137,.009],[.080,.176,.071],[.025,.183,.103],[-.043,.153,.112],
    [-.117,.085,.071]], [.013,.035,.044,.027,.0015],.68,.04);
  sweptLock(head, [[.106,.135,.035],[.086,.151,.089],[.033,.152,.117],[-.026,.131,.125],
    [-.066,.101,.114]], [.009,.026,.027,.016,.0013],.62,.00);
  sweptLock(head, [[-.087,.141,.009],[-.116,.124,.049],[-.137,.074,.056],
    [-.124,.012,.050]], [.026,.029,.021,.0016],.72,.12);
  sweptLock(head, [[.101,.152,-.008],[.138,.117,.037],[.141,.069,.029],
    [.131,.038,.020]], [.014,.035,.024,.0012],.78,-.10);
  sweptLock(head, [[.087,.183,.054],[.021,.184,.114],[-.047,.144,.137],
    [-.093,.080,.127],[-.101,.031,.103],[-.136,-.024,.072]],
    [.020,.045,.043,.033,.017,.0015],.64,.02);
  sweptLock(head, [[.073,.186,.042],[.001,.174,.094],[-.076,.117,.123],
    [-.123,.050,.108],[-.146,.002,.075]], [.023,.036,.039,.022,.0015],.65,-.08);
  // Loose strands break the silhouette of the long side-swept fringe.
  sweptLock(head,[[.063,.211,.048],[-.008,.242,.058],[-.110,.208,.075],[-.177,.147,.084],
    [-.205,.112,.081],[-.220,.126,.075]],[.012,.018,.018,.012,.006,.001],.55,.23);
  sweptLock(head,[[.05,.195,.091],[-.034,.182,.135],[-.099,.122,.139],[-.133,.059,.120],
    [-.168,.022,.103],[-.187,.049,.077]],[.019,.028,.033,.024,.012,.0015],.61,.12);
  sweptLock(head,[[.073,.162,.086],[.005,.161,.124],[-.058,.111,.145],[-.082,.044,.129],
    [-.111,-.013,.100],[-.136,-.035,.083]],[.016,.029,.024,.018,.009,.001],.53,.08);
  sweptLock(head,[[.097,.182,-.021],[.150,.147,.005],[.172,.097,.015],[.140,.043,.040]],
    [.013,.025,.023,.001],.67,-.07);
  // Fine accent locks catch the rim light without changing the single braid silhouette.
  sweptLock(head,[[.069,.195,.093],[.025,.207,.119],[-.055,.171,.147],
    [-.109,.106,.160],[-.144,.044,.127]], [.003,.008,.010,.006,.0007],.4,.31);
  sweptLock(head,[[.095,.184,.069],[.014,.192,.129],[-.029,.168,.159],
    [-.082,.095,.153],[-.109,.036,.133]], [.003,.008,.009,.006,.0006],.4,.29);
  sweptLock(head,[[-.065,.202,.072],[-.117,.177,.108],[-.163,.115,.114],[-.176,.063,.101]],
    [.004,.009,.006,.0007],.47,.24);
  let braidRoot = node(head, .108,.08,-.076);
  const braidChain = [];
  for (let i=0; i<10; i++) {
    const joint=node(braidRoot,i===0?0:.005,i===0?0:-.073,i<4?-.014:.006);
    const width=.054-i*.0031;
    for(let j=0;j<3;j++){
      const side = j===1 ? -1 : 1;
      const depth = (j-1)*width*.60;
      sweptLock(joint,[[side*width*.51,.012,depth],[-side*width*.12,-.025,depth+.014],
        [-side*width*.47,-.060,depth+.008],[side*width*.21,-.084,depth]],
      [width*.34,width*.78,width*.71,width*.29],.84,j*.075-.11);
    }
    if(i===5||i===8){
      rod(joint,copper,v(0,-.051,0),v(0,-.072,0),width*1.34);
      rod(joint,bronze,v(0,-.055,0),v(0,-.061,0),width*1.36);
    }
    if(i===9)sweptLock(joint,[[.007,-.052,0],[-.02,-.104,.012],[-.073,-.150,.025]],[.026,.027,.001],.78,.15);
    braidChain.push(joint);
    braidRoot=joint;
  }
  pigtails.push(braidChain);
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
    box(shoe, steel, 0,-.143,.039,.137,.025,.192);
    box(shoe, copper, 0,-.093,.145,.092,.026,.024);
    for (let i=0; i<4; i++) {
      const y=-.012-i*.021, z=.065+i*.018;
      for (const edge of [-1,1]) ball(shoe,iron,edge*.041,y,z,.010,.010,.007);
      line(shoe,slate,[[-.041,y,z+.005],[.004,y-.009,z+.010],[.041,y-.018,z+.009]],.004);
      line(shoe,slate,[[.041,y,z+.005],[.004,y-.009,z+.010],[-.041,y-.018,z+.009]],.004);
    }
    return { hip, knee, shoe, side };
  });

  const gun = node(torso, .016,.261,.331);
  const rearHook = v(.1,-.071,-.141);
  const frontHook = v(-.104,-.088,.179);
  const muzzle = node(gun, 0,0,.640);
  const mini = stageMinigun();
  const cannon = stageCannon();
  function grip(parent, hook, material) {
    rod(parent, material, hook.clone().add(v(0,.074,0)), hook.clone().add(v(0,-.058,0)), .027);
    for (let i=0; i<4; i++) rod(parent, black, hook.clone().add(v(0,-.039+i*.022,0)),
      hook.clone().add(v(0,-.035+i*.022,0)), .0298);
  }
  function stageMinigun() {
    const root = node(gun);
    box(root, navy, 0,.019,-.134,.175,.156,.250);
    band(root, steel, 0,0,-.025,.112,.098);
    band(root, teal, 0,0,.030,.114,.026);
    band(root, iron, 0,0,.087,.119,.079);
    band(root, copper, 0,0,.137,.118,.029);
    band(root, bronze, 0,0,.168,.101,.032);
    band(root, navy, .010,-.073,-.013,.109,.143);
    band(root, copper, .010,-.073,.062,.112,.027);
    band(root, leather, .010,-.073,.081,.083,.022);
    for (const side of [-1,1]) {
      box(root, copper, side*.087,.027,-.115,.024,.118,.111);
      box(root, iron, side*.096,.019,-.030,.016,.074,.104);
      for (let i=0; i<3; i++) box(root, energy, side*.105,.020,-.060+i*.023,.008,.023,.008);
    }
    grip(root, rearHook, leather);
    grip(root, frontHook, leather);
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
    box(root, navy, 0,.023,-.125,.184,.168,.238);
    band(root, copper, 0,0,.035,.115,.118,8);
    band(root, iron, 0,0,.165,.157,.171,8);
    band(root, copper, 0,0,.300,.150,.143,8);
    band(root, iron, 0,0,.427,.155,.190,8);
    band(root, bronze, 0,0,.548,.170,.074,8);
    band(root, steel, 0,0,.589,.149,.038,8);
    band(root, black, 0,0,.610,.130,.012,10);
    band(root, energy, 0,0,.621,.100,.014,12);
    for(let tooth=0;tooth<8;tooth++){
      const vane=node(root,0,0,.632);
      vane.rotation.z=tooth*Math.PI/4;
      box(vane,teal,0,.059,0,.018,.065,.014).rotation.z=.28;
    }
    band(root, energy,0,0,.643,.031,.012);
    band(root, black, 0,0,.628,.080,.004,10);
    for (let i=0; i<4; i++) {
      const a = Math.PI*.5*i;
      const fin = node(root);
      fin.rotation.z = a;
      box(fin, copper, 0,.142,.226,.078,.052,.208);
      box(fin, teal, 0,.175,.226,.032,.019,.145);
      box(fin, bronze, 0,.150,.382,.087,.035,.042);
    }
    line(root,bronze,[[.104,.079,-.03],[.17,.079,.038],[.184,.023,.133],[.174,-.026,.207]],.019);
    grip(root, rearHook, leather);
    grip(root, frontHook.clone().add(v(-.020,.010,.044)), leather);
    return { root };
  }

  const arms = [-1, 1].map((side) => {
    const shoulder = v(side*.208,.434,.012);
    const pad = node(torso, shoulder.x,shoulder.y,shoulder.z);
    pad.rotation.z = -side*.24;
    ball(pad, side > 0 ? copper : cloth, 0,0,0,side > 0 ? .111 : .090,.090,.102);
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
    const cuff = rod(torso, leather, v(), v(0,.1,0), .054);
    const elbowCap = ball(torso, cream, 0,0,0,.062,.060,.055);
    const hand = node(gun);
    ball(hand, leather, side*.017,-.005,0,.036,.046,.043);
    ball(hand, black, side*.023,.005,-.016,.028,.030,.039);
    const fingers = [];
    for (let i=0; i<4; i++) {
      const finger = node(hand, side*.023, -.025 + i*.014,.021);
      ball(finger, leather, -side*.009,0,.009,.018,.008,.013);
      ball(finger, navy, -side*.020,0,-.002,.010,.008,.013);
      fingers.push(finger);
    }
    const thumb = node(hand, -side*.004,.020,-.020);
    ball(thumb, leather, -side*.011,-.007,0,.014,.013,.020);
    return { side, shoulder, upper, lower, cuff, elbowCap, hand, fingers, thumb };
  });
  const stored = { moving: 0, gait: 0, time: 0, recoil: 0, swapClock: 0,
    weapon: "mini", shown: "mini", barrelSpin: 0 };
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
    rig.position.y = Math.abs(gait)*.029 + inhale;
    rig.rotation.x = pose.moving*.045 + dash*.27;
    rig.rotation.z = dying ? 1.15 : gait*.031;
    torso.rotation.x = .018 + pose.moving*.12 - kick*.17;
    torso.rotation.y = gait*.105 + switching*.29;
    torso.rotation.z = -gait*.046 + switching*.11;
    waist.rotation.y = -gait*.104;
    head.rotation.y = -gait*.060 - switching*.115;
    head.rotation.z = gait*.034 - Math.sin(t*1.3)*.023;
    const blink = Math.pow(Math.max(0,Math.cos(t*1.35+1.9)), 160);
    for (const eye of eyes) eye.scale.y = .83*Math.max(.08,1-blink*.92);
    for (const leg of legs) {
      const step = gait * leg.side;
      leg.hip.rotation.z = leg.side*(.080+switching*.042);
      leg.hip.rotation.x = -step*.55 - pose.moving*.055 - dash*.25;
      leg.knee.rotation.x = Math.max(0, step)*.88 + .042;
      leg.shoe.rotation.x = -leg.hip.rotation.x*.8-leg.knee.rotation.x*.86;
    }
    for (const [j, chain] of pigtails.entries()) {
      const side = j === 0 ? -1 : 1;
      for (const [i, joint] of chain.entries()) {
        joint.rotation.x = -.20 - pose.moving*(.14+i*.048) +
          Math.sin(t*5.4-i*.86+j*.4)*(.052+pose.moving*.082) + kick*.061 - dash*.19;
        joint.rotation.z = side*(i===0 ? .10 : -.006) +
          Math.sin(t*5.2-i*.72+j*.45)*(.048+pose.moving*.061) + switching*.11;
      }
    }
    for (const [i, segment] of scarf.entries()) {
      segment.rotation.x = -.32 - pose.moving*.24 - dash*.24 +
        Math.sin(t*8-i*.9)*(.052+pose.moving*.16);
      segment.rotation.z = Math.sin(t*6.7-i*.8)*.12 + switching*.20;
    }
    gun.position.set(.015 + switching*.060,.262-switching*.070 + inhale*.50,
      .331-kick*.078-switching*.050);
    gun.rotation.set(-.047-kick*.23+switching*.35, -.037+switching*.24,-gait*.055);
    mini.root.visible = pose.shown !== "cannon";
    cannon.root.visible = !mini.root.visible;
    muzzle.position.z = mini.root.visible ? .637 : .654;
    pose.barrelSpin = (pose.barrelSpin + tick*(recoilTarget*28+pose.recoil*14+(p.spin||0)*20)) % (2*Math.PI);
    mini.rotor.rotation.z = pose.barrelSpin;
    gun.updateMatrix();
    for (const arm of arms) {
      const { side, shoulder, upper, lower, cuff, elbowCap, hand, fingers, thumb } = arm;
      const palm = side > 0 ? rearHook.clone() : frontHook.clone();
      if (side < 0) {
        if (cannon.root.visible) palm.add(v(-.020,.010,.044));
        palm.add(v(-offhand*.092,offhand*.085,-offhand*.04));
      }
      hand.position.copy(palm);
      hand.rotation.z = side < 0 ? -.20*offhand : .07*switching;
      fingers.forEach((finger, i) => {
        finger.rotation.y = side*(side < 0 ? offhand : switching*.09)*(.75-i*.12);
      });
      thumb.rotation.x = side < 0 ? -offhand*.59 : 0;
      const target = palm.applyMatrix4(gun.matrix);
      const reach = target.clone().sub(shoulder);
      const segment = reach.clone().normalize();
      const pole = v(side*.725,-.75,-.1);
      pole.addScaledVector(segment,-pole.dot(segment)).normalize();
      const elbow = shoulder.clone().addScaledVector(segment,reach.length()*.49)
        .addScaledVector(pole,Math.sqrt(Math.max(.002,.267**2-(reach.length()*.49)**2)));
      const wrist = target.clone().lerp(elbow,.12);
      placeRod(upper,shoulder,elbow,side>0?.056:.048);
      placeRod(lower,elbow,wrist,.045);
      placeRod(cuff,wrist.clone().lerp(elbow,.34),wrist,.057);
      elbowCap.position.copy(elbow);
    }
  }
  update({}, 0, 0);
  return { group, update, muzzle };
}

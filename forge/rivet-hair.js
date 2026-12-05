// Rivet's swept temple and single plait are solid, lit volumes in head-local space.
export function createRivetHair(T, head, copper, brass) {
  const v = (x, y, z) => new T.Vector3(x, y, z);
  const pi = Math.PI;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const palette = [0x101830, 0x172b4a, 0x244b7a, 0x376ba9, 0x578ac2, 0x83b5d7, 0xb4d9e4]
    .map(hex => new T.Color(hex));
  const satin = new T.MeshStandardMaterial({ vertexColors: true, roughness: .47, metalness: .075 });
  const colors = new T.Color();
  function tint(batch, shade) {
    const s = clamp(shade, 0, 5.99);
    const i = Math.floor(s);
    colors.copy(palette[i]).lerp(palette[i + 1], s - i);
    batch.c.push(colors.r, colors.g, colors.b);
  }
  const batch = () => ({ p: [], c: [], faces: [] });
  const node = (parent, name, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    g.name = name;
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  };
  function mount(parent, data, label) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(data.p, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(data.c, 3));
    geo.setIndex(data.faces);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, satin);
    mesh.name = label;
    mesh.castShadow = true;
    parent.add(mesh);
  }
  function skullNormal(p) {
    return v(p.x / .147 ** 2, (p.y - .047) / .164 ** 2, (p.z + .011) / .138 ** 2).normalize();
  }

  // The ribbon frame follows the skull, including around the occiput. Each
  // lock is a closed lens with a curved face, a fine edge and a tapered tip.
  function ribbon(out, points, widths, { depth = .48, light = 1, normal = skullNormal,
    fiber = 0, steps = 21, sides = 16, taper = 0, brushed = 0 } = {}) {
    const curve = new T.CatmullRomCurve3(points.map(p => Array.isArray(p) ? v(...p) : p));
    const first = out.p.length / 3;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, q = curve.getPoint(u), forward = curve.getTangent(u);
      const outward = normal(q, u), wide = forward.clone().cross(outward).normalize();
      const high = wide.clone().cross(forward).normalize();
      const k = u * (widths.length - 1), j = Math.min(Math.floor(k), widths.length - 2);
      const w = widths[j] + (widths[j+1] - widths[j]) * (k-j);
      const gleam = .44 + .56 * Math.exp(-(((u - .32 - .045 * Math.sin(fiber)) / .24) ** 2));
      for (let s = 0; s < sides; s++) {
        const angle = 2 * pi * s / sides;
        const x = Math.cos(angle), y = Math.sin(angle);
        const front = Math.max(0, y), n = i*sides+s+first, next = i*sides+(s+1)%sides+first;
        const ridge = (1 - .20 * Math.abs(x+.2)) * (y < 0 ? .64 : 1);
        const pos = q.clone().addScaledVector(wide, x*w).addScaledVector(high, y*w*depth*ridge);
        out.p.push(pos.x, pos.y, pos.z);
        const narrow = Math.exp(-(((x+.32+.06*Math.sin(u*4+fiber))/.21)**2));
        const filaments = Math.cos(x*19+fiber+u*2);
        const streak = Math.exp(-(((x+.52+.08*Math.sin(u*3))/.105)**2))
          + .48*Math.exp(-(((x-.22-.09*Math.sin(u*3+fiber))/.11)**2));
        const value = .45 + light*.40 + front*.55 + light*gleam*front*(.79 + .92*narrow)
          + (.14*filaments + brushed*gleam*streak)*front - taper * Math.max(0,u-.74);
        tint(out, value);
        if (i < steps) out.faces.push(n, n+sides, next, next, n+sides, next+sides);
      }
    }
  }

  const crown = batch();
  const shell = node(head, 'Rivet • swept blue hair');
  const capRings = 22, capSides = 64;
  function shellPoint(a, p) {
    const sp = Math.sin(p);
    const quiff = Math.exp(-(((p-.72)/.57)**2)) * (.65+.35*Math.cos(a+.57));
    return v(.146*Math.sin(a)*sp, .044 + .158*Math.cos(p) + .012*quiff,
      -.012 + .133*Math.cos(a)*sp);
  }
  for (let row = 0; row <= capRings; row++) {
    for (let col = 0; col < capSides; col++) {
      const a = 2*pi*col/capSides, front = Math.cos(a);
      const sideburn = Math.exp(-(((front-.38)/.20)**2)) * .13;
      const boundary = 1.76 - front*.55 + sideburn;
      const p = shellPoint(a, .002 + (boundary-.002)*row/capRings);
      crown.p.push(p.x,p.y,p.z);
      tint(crown, 1.08 + .32*Math.cos(a+.4) + .42*Math.sin(row/capRings*pi));
      if (row < capRings) {
        const n = row*capSides+col, m = row*capSides+(col+1)%capSides;
        crown.faces.push(n, n+capSides, m, m, n+capSides, m+capSides);
      }
    }
  }

  // A continuous swept surface leaves the hairline intact. The change in fibre
  // direction on either side of the part persists through each camera angle.
  function comb(lane, u) {
    const bend = Math.sin(pi*u);
    const a = lane + (.73*bend+.13*u*u)*Math.cos(lane);
    const cs = Math.cos(a);
    const hairline = 1.27 + .10*Math.exp(-(((lane+.45)/.28)**2)) + .07*Math.exp(-(((lane+.14)/.23)**2)) - .085*Math.sin(1.7*lane);
    const t = hairline-(hairline+2.31)*u;
    const q = v(.147*Math.sin(a), .044+.167*cs*Math.cos(t), -.012+.139*cs*Math.sin(t));
    const crest = Math.exp(-(((u-.23)/.20)**2)-(((lane+.30)/.91)**2));
    q.y += .018*crest;
    q.z += .008*crest;
    const nape = clamp((u-.69)/.31,0,1);
    const gather = (nape*nape*(3-2*nape))*.60;
    const side = Math.sin(lane), backX = .057 + side*.089;
    q.x += (backX-q.x)*gather;
    q.y += (-.070 + .040*(side-.4)**2 - q.y)*gather;
    q.z += (-.140 + .061*(side+.25)**2 - q.z)*gather;
    return q;
  }
  const cols=120, rows=53, combBase=crown.p.length/3;
  for (let j=0;j<=rows;j++) {
    const u=j/rows;
    for(let k=0;k<=cols;k++) {
      const lane=(k/cols-.5)*3.10;
      const p=comb(lane,u), normal=skullNormal(p);
      const bank = lane+.17;
      const part = Math.exp(-((bank/(.043+u*.052))**2))*Math.max(0,1-u/.54);
      const broad = .5+.5*Math.cos(lane*13.8+1.4*Math.sin(lane*2.1-u*3.6)+u*2);
      const fibre = .5+.5*Math.cos(lane*48+1.8*Math.sin(lane*2.8-u*4)+u*3);
      const breakUp = .7+.3*Math.cos(lane*3.2+u*5.8);
      const sheen = Math.exp(-(((u-.215-.08*Math.sin(lane*2.3))/.18)**2));
      p.addScaledVector(normal,.0028+.0033*broad+.0014*fibre-.0039*part);
      crown.p.push(p.x,p.y,p.z);
      const rootTint = Math.exp(-((u/.047)**2));
      const combMark = Math.exp(-((Math.sin(lane*21.5+.90*Math.sin(lane*2.4-u*3.8)+u*1.15)/.36)**2));
      tint(crown,1.36+.47*broad+.19*fibre + sheen*(1.05+.67*fibre+.59*combMark)*breakUp
        - .58*part-.26*rootTint+.13*Math.cos(lane*2+.8));
      if (k<cols&&j<rows) {
        const n=combBase+j*(cols+1)+k;
        crown.faces.push(n,n+1,n+cols+1, n+1,n+cols+2,n+cols+1);
      }
    }
  }
  // Chief folds slide obliquely into neighbouring banks. Their wide, low
  // profiles submerge at both ends, leaving a directional silhouette at scale.
  for (const [lane,drift,start,end,width,light] of [
    [-.14,.34,.016,.57,.024,1.92],[.31,.40,.011,.67,.021,1.55],
    [.81,.23,.055,.72,.016,1.34],[-.64,-.18,.11,.67,.023,1.61]]) {
    const arc=[];
    for(let i=0;i<=10;i++) {
      const q=i/10, u=start+(end-start)*q;
      const point=comb(lane+drift*Math.sin(q*pi),u);
      point.addScaledVector(skullNormal(point),.0019+.0054*Math.sin(pi*q));
      arc.push(point);
    }
    ribbon(crown,arc,[.0006,width*.54,width,width*.77,width*.42,.0005],
      {light,depth:.17,fiber:lane,steps:24,sides:30,brushed:.40});
  }
  ribbon(crown,[[.010,.118,.121],[.008,.104,.126],[.011,.094,.130],
    [.019,.084,.130],[.021,.074,.125]], [.0006,.0048,.004,.0024,.0004],
    {light:1.32,depth:.38,fiber:.24});
  ribbon(crown,[[.114,.106,.066],[.126,.078,.061],[.137,.049,.048],
    [.137,.028,.039],[.132,.019,.040]], [.001,.008,.006,.003,.0006],
    {light:1.41,depth:.42,fiber:1.7});
  // Temple sweeps expose the right brow and ear; both lead into the same plait.
  for (const side of [-1,1]) {
    for (let i=0;i<3;i++) {
      const h=i*.019;
      ribbon(crown,[[side*.099,.124-h*.55,.069+h*.3],[side*.137,.123-h,.028],
        [side*.143,.107-h,-.040],[side*.115,.074-h,-.105],[side*.075,.049-h,-.128]],
      [.002,.012,.015,.011,.001],{light:1.13+i*.13,depth:.36,fiber:i});
    }
  }
  for (const [s,x,z] of [[-1,-.109,-.085],[1,.117,-.068]]) {
    ribbon(crown,[[x,.075,z],[x+s*.007,.035,z-.009],[x+s*.005,-.009,z-.016],
      [x*.88,-.043,z-.025],[x*.82,-.057,z-.040]], [.003,.011,.013,.007,.0006],
    {light:1.27,depth:.41,fiber:s});
  }
  mount(shell,crown,'Combed crown and exposed temple');

  const pivot = v(-.006,.194,.019);
  const forelock = node(shell,'Side-part fringe',pivot.x,pivot.y,pivot.z);
  const fringe = batch();
  function bang(guides,widths,light,depth,fiber) {
    const pts = guides.map(p => (Array.isArray(p) ? v(...p) : p.clone()).sub(pivot));
    ribbon(fringe,pts,widths,{light,depth,fiber,steps:32,sides:44,taper:1.1,brushed:1.14,
      normal: p => skullNormal(p.clone().add(pivot))});
  }
  function root(lane,progress,offset=0) {
    const point=comb(lane,progress);
    return point.addScaledVector(skullNormal(point),offset);
  }
  // Each long section begins buried behind the part and flows over the crown
  // before falling alongside the cheek. There is no separate fringe hairline.
  bang([root(-.46,.42,-.006),root(-.49,.33,.001),root(-.50,.24,.003),
    [-.037,.169,.112],[-.069,.131,.128],[-.108,.084,.128],
    [-.129,.038,.111],[-.137,-.003,.095]],
    [.001,.008,.018,.030,.032,.025,.014,.001],1.16,.38,.2);
  bang([root(-.63,.49,-.005),root(-.62,.38,.002),root(-.62,.30,.006),
    root(-.68,.23,.007),[-.080,.175,.105],[-.112,.141,.121],[-.133,.089,.120],
    [-.144,.024,.096],[-.134,-.038,.083],[-.155,-.093,.088]],
    [.001,.006,.014,.024,.032,.035,.032,.025,.014,.0005],1.68,.51,.2);
  bang([root(-.39,.44,-.007),root(-.40,.35,.002),root(-.42,.28,.005),
    root(-.47,.21,.006),[-.036,.171,.119],[-.080,.132,.140],[-.107,.082,.141],
    [-.121,.026,.130],[-.122,-.026,.113],[-.145,-.078,.094]],
    [.001,.005,.011,.015,.021,.024,.022,.016,.008,.0005],1.90,.48,.8);
  bang([root(-.90,.45,-.003),root(-.94,.32,.007),root(-.99,.24,.009),
    [-.110,.163,.096],[-.145,.112,.090],[-.159,.055,.080],[-.151,.010,.075],[-.164,-.018,.071]],
    [.001,.006,.012,.021,.020,.015,.007,.0005],1.43,.44,1.7);
  bang([root(-.24,.34),root(-.32,.23,.004),[-.020,.168,.119],[-.055,.136,.143],
    [-.080,.108,.149],[-.100,.084,.147]], [.001,.005,.009,.008,.005,.0004],1.96,.39,2.5);
  bang([[-.111,.135,.118],[-.144,.092,.108],[-.158,.048,.101],
    [-.165,.006,.097],[-.158,-.030,.106],[-.148,-.048,.115]],
    [.001,.004,.006,.004,.002,.0004],1.62,.42,.9);
  mount(forelock,fringe,'Swept cheek lock');

  const joints = [];
  const plaitOrigin = node(shell,'Plait at the nape',.074,.030,-.122);
  const front = () => v(0,0,1);
  function ferrule(parent,y,r,h,metal) {
    const part = new T.Mesh(new T.CylinderGeometry(r*.96,r,h,20),metal);
    part.name='Braid cuff';
    part.position.y=y;
    part.castShadow=true;
    parent.add(part);
  }
  const count=9, step=.067;
  const diameterAt = t => .044*(1-.59*t);
  let previous=plaitOrigin;
  for (let i=0;i<count;i++) {
    const joint=node(previous,'Braided link '+(i+1),0,i===0?0:-step,0);
    const bundle=batch();
    // Three interlaced figure-eight paths cross in alternating depth instead
    // of rotating around the centre in three parallel helices.
    for (let s=0;s<3;s++) {
      const pts=[], widths=[];
      for (let j=0;j<=8;j++) {
        const f=j/8, diam=diameterAt((i+f)/count);
        const phase=(i+f)*2.03+s*pi*2/3;
        pts.push([Math.sin(phase)*diam*.51,-f*step,Math.sin(phase*2)*diam*.33]);
        widths.push(diam*.58);
      }
      ribbon(bundle,pts,widths,{light:1.13+.27*s,depth:.85,normal:front,steps:12,sides:12,fiber:s});
    }
    if(i===0) {
      ferrule(joint,-.009,.048,.030,copper);
      ferrule(joint,-.019,.048,.007,brass);
    }
    if(i===count-1) {
      ferrule(joint,-.058,.022,.025,copper);
      ferrule(joint,-.062,.0225,.006,brass);
      for(let k=0;k<3;k++) {
        const x=(k-1)*.010;
        ribbon(bundle,[[x,-.064,0],[x*.8,-.091,.001],[x*1.3+.004,-.126,-.004],
          [x*1.6+.017,-.157+k*.008,-.007]], [.008,.011,.007,.0005],
        {normal:front,light:1.42+.15*k,depth:.55,steps:15,sides:12,fiber:k});
      }
    }
    mount(joint,bundle,'Interwoven lengths');
    joints.push(joint);
    previous=joint;
  }

  return (time,moving,dash,kick,swap) => {
    forelock.rotation.x = -.024*moving-.039*dash+kick*.018 + Math.sin(time*3.1)*(.011+.016*moving);
    forelock.rotation.z = -.018*swap + Math.sin(time*2.6+.6)*(.009+.018*moving);
    for (const [i,joint] of joints.entries()) {
      // Place the length behind the shoulder before gravity takes over; last
      // links lag the torso instead of lifting the entire braid sideways.
      const baseX = [1.02,-.19,-.21,-.21,-.14,-.09,-.065,-.04,-.025][i];
      const baseZ = [.37,-.04,-.085,-.09,-.075,-.04,-.02,-.015,0][i];
      const lag = i/(count-1);
      joint.rotation.x = baseX + (.06+.055*lag)*moving + (.07+.055*lag)*dash
        + Math.sin(time*(3.3+moving)-i*.56) * (.012+.037*moving)*(.5+.5*lag) - .025*kick;
      joint.rotation.z = baseZ + Math.sin(time*(2.9+moving)-i*.58)*(.022+.043*moving)
        + (.025+.015*lag)*swap;
    }
  };
}

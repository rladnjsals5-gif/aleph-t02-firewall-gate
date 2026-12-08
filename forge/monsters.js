import {createBossRig,poseBoss} from './boss-rig.js';
const libraries = new WeakMap();
const TAU = Math.PI * 2;

function getLibrary(THREE) {
  if (libraries.has(THREE)) return libraries.get(THREE);
  const geometries = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(1, 12, 8),
    plate: new THREE.DodecahedronGeometry(1, 0),
    cone: new THREE.ConeGeometry(1, 1, 5),
    cylinder: new THREE.CylinderGeometry(1, 1, 1, 8),
    torus: new THREE.TorusGeometry(1, 0.09, 5, 16),
  };
  const surfaces = {
    hide: [0x45223c, 0.10, 0.77],
    darkHide: [0x23182c, 0.18, 0.88],
    ridge: [0x824057, 0.25, 0.62],
    bone: [0xe7b79c, 0.15, 0.65],
    steel: [0x496174, 0.64, 0.44],
    steelEdge: [0x8aa7a8, 0.57, 0.46],
    darkMetal: [0x293244, 0.49, 0.61],
    brass: [0xb7844e, 0.54, 0.50],
    redPlate: [0x7d413c, 0.54, 0.53],
    slag: [0x3a2731, 0.30, 0.83],
    basalt: [0x342537, .24, .62],
    magmaShell: [0xd45d21, .31, .53],
    emberEdge: [0xffb83d, .39, .47],
    rust: [0x995843, 0.46, 0.58],
  };
  const materials = Object.fromEntries(Object.entries(surfaces).map(([key, [color, metalness, roughness]]) =>
    [key, new THREE.MeshStandardMaterial({color, metalness, roughness})],
  ));
  materials.houndGlow = new THREE.MeshStandardMaterial({
    color: 0xff957d, emissive: 0xff4b39, emissiveIntensity: 2.1, roughness: 0.53,
  });
  materials.guardGlow = new THREE.MeshStandardMaterial({
    color: 0x9ef3ff, emissive: 0x38a8ec, emissiveIntensity: 2.4, roughness: 0.54,
  });
  materials.lava = new THREE.MeshStandardMaterial({color:0xffb14a, emissive:0xff5416, emissiveIntensity:1.15});
  const kit = {geometries, materials};
  libraries.set(THREE, kit);
  return kit;
}

function makeBuilder(THREE) {
  const {geometries, materials} = getLibrary(THREE);
  function pivot(parent, x = 0, y = 0, z = 0) {
    const result = new THREE.Group();
    result.position.set(x, y, z);
    parent.add(result);
    return result;
  }
  function part(parent, geometry, material, pos, size, tilt = null) {
    const mesh = new THREE.Mesh(geometries[geometry],
      typeof material === "string" ? materials[material] : material);
    mesh.position.set(...pos);
    mesh.scale.set(...size);
    if (tilt) mesh.rotation.set(...tilt);
    parent.add(mesh);
    return mesh;
  }
  return {pivot, part};
}

function houndRig(group, {pivot, part}) {
  const body = pivot(group, 0, 0.65, 0);
  part(body, "plate", "hide", [0, 0.05, 0.02], [0.39, 0.33, 0.78]);
  part(body, "sphere", "darkHide", [0, -0.13, 0.05], [0.27, 0.22, 0.64]);
  part(body, "plate", "ridge", [0, 0.19, 0.32], [0.37, 0.23, 0.37]);
  for (let i = 0; i < 4; i++) {
    part(body, "cone", "bone", [0, 0.36 - i * 0.022, 0.24 - i * 0.22],
      [0.057, 0.17 - i * 0.020, 0.075], [-0.40, 0, 0]);
  }
  const head = pivot(body, 0, 0.03, 0.68);
  part(head, "plate", "hide", [0, -0.015, 0.13], [0.25, 0.24, 0.28]);
  part(head, "plate", "darkHide", [0, -0.09, 0.32], [0.20, 0.12, 0.24]);
  const jaw = pivot(head, 0, -0.12, 0.17);
  part(jaw, "box", "ridge", [0, -0.035, 0.15], [0.31, 0.09, 0.35]);
  for (const side of [-1, 1]) {
    part(head, "cone", "ridge", [side * 0.17, 0.15, 0.029],
      [0.090, 0.28, 0.095], [-0.34, 0, -side * 0.28]);
    part(head, "sphere", "houndGlow", [side * 0.16, 0.015, 0.294], [0.072, 0.028, 0.047]);
    part(head, "cone", "bone", [side * 0.115, -0.17, 0.325],
      [0.035, 0.125, 0.036], [Math.PI, 0, 0]);
  }
  const tail = pivot(body, 0, 0, -0.57);
  part(tail, "cone", "ridge", [0, 0.12, -0.28], [0.09, 0.66, 0.115], [-1.13, 0, 0]);
  const legs = [];
  for (const front of [true, false]) {
    for (const side of [-1, 1]) {
      const hip = pivot(body, side * (front ? 0.30 : 0.28), -0.05, front ? 0.37 : -0.40);
      part(hip, "plate", front ? "ridge" : "hide", [0, -0.15, 0],
        [front ? 0.15 : 0.21, 0.24, 0.19]);
      const ankle = pivot(hip, 0, -0.29, front ? 0 : -0.07);
      part(ankle, "box", "darkHide", [0, -0.14, 0.041], [0.115, 0.29, 0.12]);
      part(ankle, "box", "hide", [0, -0.226, 0.11], [0.18, 0.105, 0.25]);
      part(ankle, "cone", "bone", [0, -0.22, 0.237], [0.034, 0.093, 0.032],
        [Math.PI * 0.5, 0, 0]);
      legs.push({hip, ankle, front, side});
    }
  }
  return {body, head, jaw, tail, legs};
}

function guardRig(group, {pivot, part}) {
  const body = pivot(group, 0, 1.15, 0);
  part(body, "plate", "darkMetal", [0, -0.02, 0], [0.54, 0.52, 0.37]);
  part(body, "box", "steel", [0, 0.06, 0.23], [0.91, 0.63, 0.29], [-0.12, 0, 0]);
  part(body, "box", "brass", [0, -0.31, 0.07], [0.68, 0.11, 0.57]);
  const head = pivot(body, 0, 0.59, 0);
  part(head, "plate", "steel", [0, 0, 0], [0.27, 0.28, 0.28]);
  part(head, "box", "darkMetal", [0, -0.025, 0.209], [0.42, 0.15, 0.11]);
  part(head, "box", "guardGlow", [0, -0.014, 0.272], [0.32, 0.055, 0.039]);
  part(head, "cone", "brass", [0, 0.25, -0.019], [0.12, 0.22, 0.14], [-0.35, 0, 0]);
  const arms = [];
  const legs = [];
  for (const side of [-1, 1]) {
    const shoulder = pivot(body, side * 0.47, 0.31, 0);
    part(shoulder, "plate", "steelEdge", [side * 0.068, -0.05, 0.012], [0.29, 0.23, 0.27]);
    part(shoulder, "box", "darkMetal", [side * 0.035, -0.30, 0], [0.26, 0.36, 0.27]);
    const fore = pivot(shoulder, side * 0.03, -0.47, 0);
    part(fore, "plate", "steel", [0, -0.14, 0.009], [0.19, 0.22, 0.19]);
    part(fore, "box", "brass", [0, -0.28, 0.029], [0.18, 0.15, 0.19]);
    arms.push({shoulder, fore, side});
    if (side < 0) {
      part(fore, "plate", "darkMetal", [-0.053, -0.30, 0.21], [0.48, 0.58, 0.14]);
      part(fore, "plate", "steel", [-0.052, -0.28, 0.28], [0.405, 0.49, 0.105]);
      part(fore, "sphere", "brass", [-0.05, -0.26, 0.375], [0.105, 0.105, 0.042]);
      for (const x of [-0.29, 0.18]) part(fore, "box", "steelEdge",
        [x, -0.30, 0.328], [0.075, 0.48, 0.074], [0, 0, x * 0.39]);
    } else {
      part(fore, "cylinder", "darkMetal", [0.017, -0.42, 0.10], [0.061, 0.60, 0.061], [0.56, 0, 0]);
      part(fore, "plate", "rust", [0.017, -0.68, 0.27], [0.24, 0.19, 0.19], [0.31, 0, 0]);
    }
    const hip = pivot(body, side * 0.24, -0.36, 0);
    part(hip, "box", "steel", [0, -0.21, 0.02], [0.29, 0.40, 0.34]);
    const ankle = pivot(hip, 0, -0.36, 0);
    part(ankle, "plate", "darkMetal", [0, -0.10, 0.06], [0.18, 0.23, 0.19]);
    part(ankle, "box", "steel", [0, -0.34, 0.14], [0.30, 0.16, 0.50]);
    legs.push({hip, ankle, side});
  }
  return {body, head, arms, legs};
}

// The jailer's runner has a low mantis stance and a divided obsidian claw on each wrist.
function impRig(group,{pivot,part}) {
  const body=pivot(group,0,.96,0), head=pivot(body,0,.41,.25);
  part(body,"plate","basalt",[0,-.04,0],[.53,.46,.38]);
  part(body,"plate","lava",[0,.10,.07],[.49,.29,.36]);
  part(body,"plate","magmaShell",[0,-.22,.13],[.35,.32,.28]);
  for(const side of [-1,1]){
    part(body,"plate","magmaShell",[side*.23,.18,.19],[.31,.25,.28],[0,0,side*.25]);
    for(let j=0;j<3;j++)part(body,"plate","basalt",[side*(.22-j*.025),-.04-j*.12,.28],[.18,.09,.10],[0,0,side*.35]);
    part(head,"cone","emberEdge",[side*.20,.20,-.04],[.095,.43,.095],[-.68,0,-side*.55]);
    part(head,"cone","basalt",[side*.27,.35,-.15],[.053,.22,.061],[-.81,0,-side*.52]);
    part(head,"plate","lava",[side*.14,.04,.215],[.090,.028,.068],[0,0,side*.25]);
    part(head,"plate","emberEdge",[side*.125,.10,.18],[.17,.082,.11],[0,0,side*.31]);
    part(head,"cone","emberEdge",[side*.12,-.115,.255],[.044,.17,.05],[2.86,0,0]);
  }
  part(head,"plate","magmaShell",[0,.01,0],[.27,.25,.26]);
  part(head,"plate","basalt",[0,-.12,.15],[.20,.10,.15]);
  for(let j=0;j<4;j++)part(body,"cone",j===0?"emberEdge":"basalt",[0,.42-j*.095,-.10-j*.12],[.10,.32-j*.035,.11],[-.72,0,0]);
  const arms=[],legs=[];
  for(const side of [-1,1]){
    const shoulder=pivot(body,side*.46,.18,.01),fore=pivot(shoulder,side*.13,-.39,.03);
    part(shoulder,"plate","basalt",[side*.06,-.10,0],[.31,.31,.32]);
    part(shoulder,"plate","emberEdge",[side*.10,.01,-.015],[.32,.16,.30],[0,0,side*.33]);
    part(shoulder,"cone","magmaShell",[side*.23,.09,-.08],[.115,.45,.13],[-.42,0,-side*.70]);
    part(fore,"plate","lava",[0,-.17,.09],[.19,.33,.25]);
    part(fore,"plate","magmaShell",[side*.054,-.19,.025],[.22,.335,.24],[-.28,0,side*.08]);
    for(let j=0;j<3;j++){
      const x=(j-1)*.112;
      part(fore,"cone","basalt",[x,-.46,.24+Math.abs(j-1)*.02],[.067,.34,.095],[2.41,0,x]);
      part(fore,"cone","emberEdge",[x,-.55,.36],[.036,.19,.050],[1.65,0,x]);
    }
    arms.push({shoulder,fore,side});
    const hip=pivot(body,side*.265,-.25,-.07),ankle=pivot(hip,0,-.37,.09);
    part(hip,"plate","magmaShell",[0,-.17,.035],[.23,.25,.23]);
    part(ankle,"plate","basalt",[0,-.13,-.05],[.145,.24,.16],[-.35,0,0]);
    part(ankle,"plate","magmaShell",[0,-.27,.075],[.17,.10,.27]);
    for(const x of [-.08,.08])part(ankle,"cone","emberEdge",[x,-.28,.25],[.045,.20,.05],[1.66,0,0]);
    legs.push({hip,ankle,side});
  }
  return {body,head,arms,legs};
}

function poseImp(rig,p) {
  const {body,head,arms,legs}=rig;
  body.position.y=.98+p.breathing+.075*Math.abs(Math.sin(p.stride))*p.motion-.22*p.anticipation+.60*p.leap;
  body.rotation.x=.18+.34*p.anticipation-.27*p.strike;
  head.rotation.x=-body.rotation.x*.66;
  for(const {shoulder,fore,side} of arms){
    shoulder.rotation.z=side*(.31+.67*p.anticipation-.29*p.strike);
    shoulder.rotation.x=-.27+side*.45*Math.sin(p.stride)*p.motion-1.18*p.strike;
    fore.rotation.x=-.38-.66*p.anticipation+.43*p.strike;
  }
  for(const {hip,ankle,side} of legs){
    hip.rotation.x=side*.67*Math.sin(p.stride)*p.motion-.42*p.anticipation+.37*p.strike;
    ankle.rotation.x=.28+.46*p.anticipation;
  }
}

function desiredPose(enemy, kind, time, stride, age, impact) {
  const hound = kind === "hound";
  const boss = kind === "boss";
  const windup = enemy.phase === "windup";
  const attack = enemy.phase === "attack";
  const recovering = enemy.phase === "recover";
  const progress = enemy.phaseTime > 0
    ? Math.max(0, Math.min(1, 1 - enemy.t / enemy.phaseTime))
    : 1 - Math.exp(-age * 11);
  const anticipation = windup ? progress * progress * (3 - 2 * progress) : 0;
  const strike = attack ? Math.sin(progress * Math.PI * 0.78) : 0;
  const recover = recovering ? Math.exp(-age * 4) : 0;
  const motion = enemy.phase === "chase" && enemy.moving !== false ? 1 : 0;
  const breathing = Math.sin(time * (hound ? 7 : 4)) * (boss ? 0.021 : 0.014);
  const hurt = Math.sin(impact * Math.PI) * impact + Math.min(0.25, enemy.recoil || 0);
  const type = enemy.plan?.type;
  return {boss, anticipation, strike, recover, motion, breathing, hurt, stride,
    leap: (hound || kind === "imp") && attack ? Math.sin(progress * Math.PI) : 0,
    slam: boss && (type === "slam" || type === "ring"), charge: boss && type === "charge",
    summon: boss && type === "summon", sweep: type === "sweep"};
}

function poseHound(rig, pose, time) {
  const {body, head, jaw, tail, legs} = rig;
  const {anticipation, strike, recover, motion, breathing, hurt, stride, leap} = pose;
  body.position.y = 0.65 + breathing + Math.abs(Math.sin(stride)) * 0.085 * motion
    - anticipation * 0.22 + leap * 0.36 - recover * 0.10;
  body.rotation.x = anticipation * 0.29 - strike * 0.17 + hurt * 0.22;
  body.rotation.z = Math.sin(stride) * motion * 0.057 - hurt * 0.14;
  head.rotation.x = -anticipation * 0.32 - strike * 0.08 + hurt * 0.28;
  head.rotation.y = Math.sin(time * 4) * 0.08 * (1 - anticipation);
  jaw.rotation.x = anticipation * 0.37 + strike * 0.55;
  tail.rotation.y = Math.sin(stride * 0.68 + 0.7) * (0.15 + motion * 0.45);
  tail.rotation.x = -anticipation * 0.2 + recover * 0.2;
  for (const {hip, ankle, front, side} of legs) {
    const step = Math.sin(stride + (front === (side > 0) ? 0 : Math.PI));
    hip.rotation.x = motion * step * 0.58 + anticipation * (front ? -0.31 : 0.50)
      + strike * (front ? -0.78 : 0.44) + recover * (front ? 0.27 : 0.12);
    ankle.rotation.x = Math.max(0, -step) * 0.54 * motion + anticipation * 0.27;
  }
}

function poseGuard(rig, pose, time) {
  const {body, head, arms, legs} = rig;
  const {anticipation, strike, recover, motion, breathing, hurt, stride} = pose;
  body.position.y = 1.15 + breathing + Math.abs(Math.sin(stride))*.070*motion - anticipation*.063 - recover*.088;
  body.rotation.x = -.22*anticipation + strike*.26 + recover*.15 - hurt*.21;
  body.rotation.z = Math.sin(stride) * motion * 0.050 - hurt * 0.10;
  body.rotation.y = -anticipation * 0.29 + strike * 0.28;
  head.rotation.x = -body.rotation.x * 0.68 + recover * 0.14;
  head.rotation.y = -body.rotation.y * 0.60 + Math.sin(time * 3) * 0.040;
  for (const {shoulder, fore, side} of arms) {
    const swings = Math.sin(stride + (side > 0 ? Math.PI : 0)) * motion;
    if (side > 0) {
      shoulder.rotation.x = .22*swings - anticipation*1.26 - strike*.98 - recover*.34;
      shoulder.rotation.z = side*(.15 + anticipation*.58);
      fore.rotation.x = -.22 - anticipation*.72 + strike*.19;
    } else {
      shoulder.rotation.x = -0.32 + 0.19 * swings - anticipation * 0.40 - strike * 0.31;
      shoulder.rotation.z = side * (0.13 + anticipation * 0.09);
      fore.rotation.x = -0.40 - anticipation * 0.35;
    }
  }
  for (const {hip, ankle, side} of legs) {
    const step = Math.sin(stride + (side > 0 ? 0 : Math.PI)) * motion;
    hip.rotation.x = 0.37 * step - anticipation * 0.09 + strike * (side > 0 ? 0.14 : -0.19);
    ankle.rotation.x = Math.max(0, -step) * 0.41 + recover * 0.30 + anticipation * 0.08;
  }
}

export function createMonster(THREE, kind, throne = false) {
  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);
  const builder = makeBuilder(THREE);
  const rig = kind === "hound" ? houndRig(model, builder)
    : kind === "boss" ? createBossRig(THREE,model,throne)
      : kind === "imp" ? impRig(model,builder) : guardRig(model, builder);
  let lastPhase;
  let age = 0;
  let stride = 0;
  let lastHealth = Infinity;
  let impact = 0;
  let fall = 0;

  function update(enemy, dt, time) {
    const step = Math.min(0.10, Math.max(0, dt || 0));
    if (lastPhase !== enemy.phase) {
      age = 0;
      lastPhase = enemy.phase;
    } else age += step;
    if (lastHealth !== Infinity && enemy.hp < lastHealth) impact = 1;
    lastHealth = enemy.hp ?? lastHealth;
    impact = Math.max(0, impact - step * 4.5);
    stride = (stride + step * (kind === "hound" ? 16 : kind === "imp" ? 13 : kind === "guard" ? 8 : 6)) % TAU;
    const pose = desiredPose(enemy, kind, time || 0, stride, age, impact);
    if (kind === "hound") poseHound(rig, pose, time || 0);
    else if (kind === "imp") poseImp(rig,pose);
    else if (kind === "boss") {
      const exposure=enemy.exposure===undefined && enemy.phase==="recover" && enemy.plan?.type==="slam" ? "core" : enemy.exposure;
      poseBoss(rig,pose,time||0,(enemy.hp??1)/Math.max(1,enemy.maxHp||1),exposure);
    } else poseGuard(rig,pose,time||0);

    const dead = enemy.phase === "dead" || enemy.hp === 0;
    fall += ((dead ? 1 : 0) - fall) * Math.min(1, step * 8);
    model.rotation.z = fall * 1.38;
    model.position.y = -fall * (kind === "boss" ? 0.80 : 0.40);
    model.visible = fall < 0.995;
  }

  function dispose() {
    rig.glow?.dispose();
    rig.eyes?.dispose();
  }

  return {group, update, dispose};
}

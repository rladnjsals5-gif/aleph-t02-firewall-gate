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

function bossRig(THREE, group, {pivot, part}, throne = false) {
  const body = pivot(group, 0, 1.52, 0);
  const glow = new THREE.MeshStandardMaterial({
    color: 0xffb745, emissive: 0xff580a, emissiveIntensity: 2.8, roughness: 0.52,
  });
  part(body, "plate", "slag", [0, 0.07, -0.02], [0.98, 1.04, 0.70]);
  part(body, "plate", "redPlate", [0, 0.45, 0.19], [1.08, 0.73, 0.65]);
  part(body, "plate", "darkMetal", [0, -0.49, 0.03], [0.66, 0.39, 0.61]);
  const core = part(body, "sphere", glow, [0, 0.32, 0.68], [0.28, 0.32, 0.19]);
  part(body, "torus", "brass", [0, 0.32, 0.79], [0.41, 0.39, 0.32]);
  const ribs = [];
  const vents = [];
  for (const side of [-1, 1]) {
    const rib = pivot(body, side * 0.32, 0.30, 0.66);
    part(rib, "plate", "darkMetal", [0.105 * side, 0.03, 0.077], [0.25, 0.43, 0.22],
      [0, -side * 0.35, side * 0.32]);
    part(rib, "box", "rust", [0.10 * side, 0, 0.22], [0.12, 0.46, 0.10],
      [0, 0, side * 0.43]);
    ribs.push({rib, side});
    const vent=pivot(body,side*.77,.12,-.18);
    part(vent,"plate","darkMetal",[0,0,0],[.28,.38,.51]);
    const louver=part(vent,"box","redPlate",[side*.10,0,-.06],[.12,.29,.49]);
    const marks=pivot(vent,side*.17,0,0);
    for(const z of [-.15,0,.15]){
      part(marks,"box","guardGlow",[0,0,z],[.06,.14,.058],[side*.32,0,0]);
    }
    vents.push({louver,marks,side});
    for (let j = 0; j < 2; j++) part(body, "cylinder", "darkMetal",
      [side * (0.40 + j * 0.29), 0.77 + j * 0.15, -0.48],
      [0.17, 0.72 - j * 0.12, 0.17], [-0.34, 0, -side * 0.18]);
  }
  const head = pivot(body, 0, 1.04, 0.14);
  part(head, "plate", "slag", [0, 0.05, 0], [0.55, 0.47, 0.43]);
  part(head, "box", "redPlate", [0, -0.15, 0.31], [0.63, 0.27, 0.31]);
  for (const side of [-1, 1]) {
    part(head, "box", glow, [side * 0.21, 0.02, 0.38], [0.24, 0.065, 0.061],
      [0, 0, side * 0.26]);
    part(head, "cone", "rust", [side * 0.43, 0.30, -0.04], [0.20, 0.93, 0.19],
      [-0.52, 0, -side * 0.50]);
  }
  if(throne){
    part(head,"box","brass",[0,.34,.10],[.90,.16,.54]);
    for(const i of [-1,0,1]){
      part(head,"cone","brass",[i*.26,.58,.12],[.20,i===0?.62:.42,.20]);
    }
    part(head,"sphere","guardGlow",[0,.41,.41],[.13,.17,.08]);
  }
  const arms = [];
  const legs = [];
  for (const side of [-1, 1]) {
    const shoulder = pivot(body, side * 0.92, 0.65, 0);
    const heavy = side > 0;
    part(shoulder, "plate", heavy ? "redPlate" : "rust", [side * 0.15, -0.11, 0],
      [heavy ? 0.63 : 0.49, 0.41, 0.52]);
    part(shoulder, "cone", "darkMetal", [side * 0.40, 0.22, -0.02], [0.19, 0.66, 0.23],
      [-0.31, 0, -side * 0.55]);
    part(shoulder, "box", "slag", [side * 0.12, -0.41, 0.046], [0.51, 0.47, 0.50]);
    const fore = pivot(shoulder, side * 0.14, -0.61, 0.02);
    part(fore, "plate", heavy ? "redPlate" : "darkMetal", [0, -0.29, 0.06],
      [heavy ? 0.52 : 0.39, 0.45, 0.38]);
    part(fore, "box", "brass", [0, -0.44, 0.08], [heavy ? 0.74 : 0.54, 0.20, 0.58]);
    for (const prong of [-1, 0, 1]) {
      part(fore, "cone", "darkMetal", [prong * 0.19, -0.59, 0.17],
        [0.088, 0.29, 0.112], [Math.PI + 0.33, 0, -prong * 0.12]);
    }
    arms.push({shoulder, fore, side});
    const hip = pivot(body, side * 0.43, -0.42, -0.04);
    part(hip, "plate", "slag", [0, -0.29, 0.04], [0.38, 0.44, 0.35]);
    const ankle = pivot(hip, 0, -0.57, 0);
    part(ankle, "plate", "redPlate", [0, -0.19, 0.11], [0.29, 0.35, 0.34]);
    part(ankle, "box", "darkMetal", [0, -0.43, 0.24], [0.57, 0.19, 0.70]);
    legs.push({hip, ankle, side});
  }
  return {body, head, arms, legs, core, glow, ribs, vents};
}

function desiredPose(enemy, time, stride, age, impact) {
  const hound = enemy.kind === "hound";
  const boss = enemy.kind === "boss";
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
    leap: hound && attack ? Math.sin(progress * Math.PI) : 0,
    slam: boss && type === "slam", charge: boss && type === "charge",
    summon: boss && type === "summon"};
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

function poseBiped(rig, pose, time, hpFraction, exposure) {
  const {body, head, arms, legs} = rig;
  const {boss, anticipation, strike, recover, motion, breathing, hurt, stride, slam, charge, summon} = pose;
  const overhand = slam || summon;
  const size = boss ? 1.55 : 1;
  body.position.y = (boss ? 1.52 : 1.15) + breathing
    + Math.abs(Math.sin(stride)) * 0.070 * motion * size
    - (anticipation * (charge ? 0.15 : 0.063) + recover * 0.088) * size;
  body.rotation.x = (charge ? 0.28 : overhand ? -0.14 : -0.22) * anticipation
    + strike * (slam ? 0.34 : summon ? -0.11 : charge ? 0.47 : 0.26)
    + recover * 0.15 - hurt * 0.21;
  body.rotation.z = Math.sin(stride) * motion * 0.050 - hurt * 0.10;
  body.rotation.y = -anticipation * 0.29 + strike * 0.28;
  head.rotation.x = -body.rotation.x * 0.68 + recover * 0.14;
  head.rotation.y = -body.rotation.y * 0.60 + Math.sin(time * 3) * 0.040;
  for (const {shoulder, fore, side} of arms) {
    const swings = Math.sin(stride + (side > 0 ? Math.PI : 0)) * motion;
    if (charge) {
      shoulder.rotation.x = -0.24 - anticipation * 0.62 - strike * 0.97;
      shoulder.rotation.z = side * (0.20 + anticipation * 0.20);
      fore.rotation.x = -0.18 - anticipation * 0.20;
    } else if (side > 0 || overhand) {
      shoulder.rotation.x = 0.22 * swings - anticipation * (slam ? 2.21 : summon ? 0.94 : 1.26)
        - strike * (slam ? 0.81 : summon ? 0.58 : 0.98) - recover * 0.34;
      shoulder.rotation.z = side * (0.15 + anticipation * (summon ? 0.88 : boss ? 0.42 : 0.58));
      fore.rotation.x = -0.22 - anticipation * 0.72 + strike * 0.19;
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
  if (boss) {
    const enraged = hpFraction <= 0.5;
    const coreOpen=exposure==="core";
    const flankOpen=exposure==="flank";
    rig.core.scale.set(coreOpen?.39:.25,coreOpen?.43:.29,.19);
    rig.glow.color.setHex(coreOpen?0xffdf92:enraged?0xff7751:0xffa342);
    rig.glow.emissive.setHex(enraged?0xff301c:0xff680b);
    rig.glow.emissiveIntensity=(coreOpen?3.2:.88)+anticipation*.57;
    if(coreOpen){
      body.rotation.x-=.18;
      for(const arm of arms)arm.shoulder.rotation.z+=arm.side*.30;
    }else if(flankOpen){
      body.rotation.z+=.13;
    }
    for(const {rib,side} of rig.ribs){
      rib.rotation.y=side*(coreOpen?1.0:.16);
      rib.position.x=side*(coreOpen?.51:.32);
    }
    for(const {louver,marks,side} of rig.vents){
      louver.rotation.z=side*(flankOpen?-.52:0);
      marks.visible=flankOpen;
    }
  }
}

export function createMonster(THREE, kind, throne = false) {
  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);
  const builder = makeBuilder(THREE);
  const rig = kind === "hound" ? houndRig(model, builder)
    : kind === "boss" ? bossRig(THREE, model, builder, throne)
      : guardRig(model, builder);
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
    stride = (stride + step * (kind === "hound" ? 16 : kind === "guard" ? 8 : 6)) % TAU;
    const pose = desiredPose(enemy, time || 0, stride, age, impact);
    if (kind === "hound") poseHound(rig, pose, time || 0);
    else {
      // Workshop animation samples do not include a live vulnerability field.
      const exposure=enemy.exposure===undefined
        ?(enemy.phase==="recover"&&enemy.plan?.type!=="charge"?"core":null)
        :enemy.exposure;
      poseBiped(rig,pose,time||0,(enemy.hp??1)/Math.max(1,enemy.maxHp||1),exposure);
    }

    const dead = enemy.phase === "dead" || enemy.hp === 0;
    fall += ((dead ? 1 : 0) - fall) * Math.min(1, step * 8);
    model.rotation.z = fall * 1.38;
    model.position.y = -fall * (kind === "boss" ? 0.80 : 0.40);
    model.visible = fall < 0.995;
  }

  function dispose() {
    rig.glow?.dispose();
  }

  return {group, update, dispose};
}

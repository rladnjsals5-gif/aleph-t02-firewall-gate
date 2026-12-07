import assert from "node:assert/strict";
import * as THREE from "../vendor/three.module.min.js";
import { createHero } from "../hero.js";
import { heroSwapRow, heroSwapRows } from "../hero-sprites.js";
import { lightMuzzles } from "../assets/light-muzzles.js";

const step = 1 / 60;
const swapDuration = .52;
const hero = createHero(THREE);
const point = () => new THREE.Vector3();

function required(parent, name) {
  const part = parent.getObjectByName(name);
  assert(part, `Missing rig part: ${name}`);
  return part;
}

const buckle = required(hero.group, "BeltBuckle");
const hipPad = required(hero.group, "RightHipPad");
const receiver = required(hero.group, "InboardReceiver");
receiver.geometry.computeBoundingBox();
const shoulderPad = required(hero.group, "RightShoulderPad");
const saddle = required(hero.group, "CannonShoulderSaddle");
saddle.geometry.computeBoundingBox();
const face = required(hero.group, "RivetFace");
face.geometry.computeBoundingBox();
const cannon = required(hero.group, "Cannon");
const lens = required(cannon, "CannonMuzzleLens");
const inverse = new THREE.Matrix4();
const relative = new THREE.Matrix4();
cannon.updateWorldMatrix(true,true);
inverse.copy(cannon.matrixWorld).invert();
const cannonParts = [];
cannon.traverse(part => {
  if (!part.isMesh) return;
  part.geometry.computeBoundingBox();
  cannonParts.push(part.geometry.boundingBox.clone().applyMatrix4(relative.multiplyMatrices(inverse,part.matrixWorld)));
});
const soles = ["LeftSole", "RightSole"].map(name => required(hero.group, name));
const carrier = required(hero.group, "HipWeapon");
const rearHand = required(carrier, "RightHand");
const frontHand = required(carrier, "LeftHand");
const weapons = ["Minigun", "Cannon"].map(name => {
  const body = required(carrier, name);
  return {
    body,
    rear: required(body, "RearGrip"),
    front: required(body, "FrontGrip"),
  };
});
const arms = ["Left", "Right"].map(side => ({
  shoulder: required(hero.group, side + "Shoulder"),
  upper: required(hero.group, side + "UpperArm"),
  lower: required(hero.group, side + "Forearm"),
  hand: required(hero.group, side + "Hand"),
}));
// Measuring in each limb's parent space excludes the body's presentation scale.
const restLengths = new Map(arms.flatMap(({upper, lower}) =>
  [upper, lower].map(segment => [segment, segment.scale.y])));

function gripDistance(hand, grip) {
  // Use the ends of the physical cylinder, including any translation, tilt and scale.
  if (!grip.geometry.boundingBox) grip.geometry.computeBoundingBox();
  const bounds = grip.geometry.boundingBox;
  const axis = new THREE.Line3(
    grip.localToWorld(new THREE.Vector3(0, bounds.min.y, 0)),
    grip.localToWorld(new THREE.Vector3(0, bounds.max.y, 0)),
  );
  const palm = hand.getWorldPosition(point());
  return palm.distanceTo(axis.closestPointToPoint(palm, true, point()));
}

const stats = {
  frames: 0,
  smallestBarrelClearance: Infinity,
  smallestGripClearance: Infinity,
  smallestGroundClearance: Infinity,
  largestRearGripError: 0,
  largestHeldFrontGripError: 0,
  largestWristGap: 0,
  largestArmLengthDrift: 0,
  smallestRightOffset: Infinity,
  smallestFiringAlignment: Infinity,
  lowestShoulderedMuzzleAboveShoulder: Infinity,
  largestTriggerHandStep: 0,
  largestMuzzleStep: 0,
};
const bounds = new THREE.Box3();

function touchesPad(surface, pad) {
  const contact = surface.worldToLocal(pad.getWorldPosition(point()));
  surface.geometry.boundingBox.clampPoint(contact,contact);
  return pad.worldToLocal(surface.localToWorld(contact)).length() <= 1;
}

function sample(label, pose, allowFrontRelease = false) {
  hero.group.rotation.y = Math.sin(stats.frames * .023) * Math.PI;
  hero.update(pose, step, step * stats.frames++);
  hero.group.updateMatrixWorld(true);
  const visible = weapons.filter(weapon => weapon.body.visible);
  assert.equal(visible.length, 1, `${label}: exactly one gun must be visible`);
  const [gun] = visible;
  if (!pose.swapT || pose.swapT > .9 * pose.swapMax || pose.swapT < .1 * pose.swapMax) {
    const expected = pose.swapT > 0 && pose.swapT < .1 * pose.swapMax ? pose.nextWeapon : pose.weapon;
    assert.equal(gun.body.name, expected === "mini" ? "Minigun" : "Cannon", `${label}: wrong gun on screen`);
  }
  const beltY = buckle.getWorldPosition(point()).y;
  const floorY = Math.min(...soles.map(sole => bounds.setFromObject(sole, true).min.y));
  const beltHeight = beltY - floorY;
  const gunBounds = bounds.setFromObject(gun.body, true);
  const barrelClearance = beltY - Math.max(
    carrier.getWorldPosition(point()).y,
    hero.muzzle.getWorldPosition(point()).y,
    gunBounds.getCenter(point()).y,
  );
  const groundClearance = gunBounds.min.y - floorY;
  const gripClearance = beltY - Math.max(
    gun.rear.getWorldPosition(point()).y,
    gun.front.getWorldPosition(point()).y,
  );
  const rearError = gripDistance(rearHand, gun.rear);
  const frontError = gripDistance(frontHand, gun.front);

  if (gun.body === cannon) {
    inverse.copy(cannon.matrixWorld).invert();
    const faceBounds = bounds.copy(face.geometry.boundingBox).applyMatrix4(relative.multiplyMatrices(inverse,face.matrixWorld));
    assert(cannonParts.every(part=>!part.intersectsBox(faceBounds)),`${label}: cannon entered Rivet's face`);
    assert(hero.muzzle.getWorldPosition(point()).distanceTo(lens.getWorldPosition(point())) < .018,`${label}: flash left muzzle`);
  }
  if (gun.body.name === "Minigun" && !pose.swapT) {
    const localBelt = hero.group.worldToLocal(buckle.getWorldPosition(point()));
    const localGun = hero.group.worldToLocal(carrier.getWorldPosition(point()));
    const rightOffset = localBelt.x - localGun.x;
    assert(rightOffset > .19 * beltHeight, `${label}: minigun left the right hip`);
    stats.smallestRightOffset = Math.min(stats.smallestRightOffset, rightOffset);
    assert(touchesPad(receiver,hipPad), `${label}: receiver lost hip contact`);
    assert(barrelClearance > .015 * beltHeight, `${label}: minigun rose to belt height`);
    assert(gripClearance > 0, `${label}: minigun grips rose to belt height`);
    stats.smallestBarrelClearance = Math.min(stats.smallestBarrelClearance,barrelClearance);
    stats.smallestGripClearance = Math.min(stats.smallestGripClearance,gripClearance);
  } else if (gun.body === cannon && !pose.swapT) {
    const shoulder = shoulderPad.getWorldPosition(point());
    const muzzleRaise = hero.muzzle.getWorldPosition(point()).y - shoulder.y;
    assert(muzzleRaise > .085*beltHeight, `${label}: cannon dropped below the shoulder`);
    assert(touchesPad(saddle,shoulderPad), `${label}: cannon saddle lost shoulder contact`);
    const front = cannon.worldToLocal(frontHand.getWorldPosition(point()));
    const rear = cannon.worldToLocal(rearHand.getWorldPosition(point()));
    assert(front.z > rear.z+.15 && Math.max(front.y,rear.y) < -.1, `${label}: palms must support the cannon from below`);
    stats.lowestShoulderedMuzzleAboveShoulder = Math.min(stats.lowestShoulderedMuzzleAboveShoulder,muzzleRaise);
  }
  if (pose.recoil && !pose.swapT && !pose.dashT) {
    const alignment = hero.muzzle.getWorldDirection(point()).dot(hero.group.getWorldDirection(point()));
    assert(alignment > .998, `${label}: muzzle pointed away from aim`);
    stats.smallestFiringAlignment = Math.min(stats.smallestFiringAlignment, alignment);
  }

  assert(groundClearance > .04 * beltHeight, `${label}: visible gun reached the feet (${groundClearance})`);
  assert(rearError < .02 * beltHeight, `${label}: rear palm left the grip (${rearError})`);
  if (!allowFrontRelease) {
    assert(frontError < .02 * beltHeight, `${label}: supporting palm left the grip (${frontError})`);
    stats.largestHeldFrontGripError = Math.max(stats.largestHeldFrontGripError, frontError);
  }
  for (const arm of arms) {
    // placeRod() aligns each cylinder's Y axis from the proximal to the distal joint.
    const shoulder = arm.upper.localToWorld(new THREE.Vector3(0, -.5, 0));
    const elbow = arm.upper.localToWorld(new THREE.Vector3(0, .5, 0));
    const elbowStart = arm.lower.localToWorld(new THREE.Vector3(0, -.5, 0));
    const wrist = arm.lower.localToWorld(new THREE.Vector3(0, .5, 0));
    const wristGap = bounds.setFromObject(arm.hand, true).distanceToPoint(wrist);
    assert(shoulder.distanceTo(arm.shoulder.getWorldPosition(point())) < 1e-5, `${label}: detached shoulder`);
    assert(elbow.distanceTo(elbowStart) < 1e-5, `${label}: detached elbow`);
    assert(wristGap < .012 * beltHeight, `${label}: gap between forearm and glove (${wristGap})`);
    stats.largestWristGap = Math.max(stats.largestWristGap, wristGap);
    for (const segment of [arm.upper, arm.lower]) {
      const drift = Math.abs(segment.scale.y / restLengths.get(segment) - 1);
      assert(drift < .02, `${label}: ${segment.name} stretched by ${(100 * drift).toFixed(1)}%`);
      stats.largestArmLengthDrift = Math.max(stats.largestArmLengthDrift, drift);
    }
  }
  stats.smallestGroundClearance = Math.min(stats.smallestGroundClearance, groundClearance);
  stats.largestRearGripError = Math.max(stats.largestRearGripError, rearError);
  return frontError;
}

for (const weapon of ["mini", "cannon"]) {
  const held = {hp: 120, weapon, nextWeapon: weapon, swapMax: swapDuration, swapT: 0};
  for (const [action, moving, recoil, frames] of [
    ["idle", false, 0, 90],
    ["stationary recoil", false, 1, 24],
    ["walk", true, 0, 120],
    ["moving recoil", true, 1, 30],
  ]) {
    for (let frame = 0; frame < frames; frame++) {
      sample(`${weapon}, ${action}, frame ${frame}`, {...held, moving, recoil});
    }
  }
  for (let frame = 0; frame * step < .24; frame++) {
    sample(`${weapon}, dash, frame ${frame}`, {...held, moving: true, dashT: .24 - frame * step});
  }
  const next = weapon === "mini" ? "cannon" : "mini";
  let largestRelease = 0;
  let lastPalm, lastTip;
  for (let frame = 0; frame * step < swapDuration; frame++) {
    const progress = frame * step / swapDuration;
    const error = sample(`${weapon} to ${next}, frame ${frame}`,
      {...held, moving: true, nextWeapon: next, swapT: swapDuration - frame * step},
      progress > .06 && progress < .94);
    largestRelease = Math.max(largestRelease, error);
    const palm = hero.group.worldToLocal(rearHand.getWorldPosition(point()));
    const tip = hero.group.worldToLocal(hero.muzzle.getWorldPosition(point()));
    if (lastPalm) {
      const distance = lastPalm.distanceTo(palm);
      assert(distance < .085, `${weapon} to ${next}: discontinuous trigger hand`);
      stats.largestTriggerHandStep = Math.max(stats.largestTriggerHandStep,distance);
      const tipMotion = lastTip.distanceTo(tip);
      assert(tipMotion < .09, `${weapon} to ${next}: barrel tip jumped during hand-off`);
      stats.largestMuzzleStep = Math.max(stats.largestMuzzleStep,tipMotion);
    }
    lastPalm = palm; lastTip = tip;
  }
  assert(largestRelease > .035, `${weapon} to ${next}: the supporting hand never released`);
  sample(`${next}, grip recovered`, {...held, weapon: next, nextWeapon: next, moving: true});
}

// Verify the sprite row shown in either direction has the muzzle baked from that same live pose.
for (const [weapon, rows] of Object.entries(heroSwapRows)) {
  const nextWeapon = weapon === "mini" ? "cannon" : "mini";
  for (let i=0;i<rows.length;i++) {
    const swapT = swapDuration*(1-i/(rows.length-1));
    assert.equal(heroSwapRow(weapon,swapT,swapDuration),rows[i]);
    const model = createHero(THREE);
    const state = {hp:120,weapon:swapT===0?nextWeapon:weapon,nextWeapon,swapMax:swapDuration,swapT};
    for(let frame=0;frame<12;frame++) model.update(state,1/30,frame/30);
    const baked = point().fromArray(lightMuzzles[rows[i]]);
    assert(baked.distanceTo(model.muzzle.getWorldPosition(point()))<.0001, `sprite row ${rows[i]} muzzle mismatch`);
  }
}

const braced = createHero(THREE);
const bracedFeet = ["RightSole","LeftSole"].map(name=>required(braced.group,name));
for (const recoil of [0,1,0]) {
  for(let frame=0;frame<30;frame++) {
    braced.update({weapon:"cannon",hp:120,swapT:0,swapMax:swapDuration,recoil},step,frame*step);
    braced.group.updateMatrixWorld(true);
    const [right,left] = bracedFeet.map(foot=>foot.getWorldPosition(point()));
    assert(left.x-right.x>.42 && left.z-right.z>.22,"shoulder cannon stance lost the staggered footing");
    for(const foot of bracedFeet) {
      const height = bounds.setFromObject(foot,true).min.y;
      assert(height>=0 && height<.015,"a planted boot lifted or passed through the floor during recoil");
    }
  }
}
console.log("Rivet hip and shoulder carry, rendered model units", stats);

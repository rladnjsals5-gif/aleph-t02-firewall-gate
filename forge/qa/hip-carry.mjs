import assert from "node:assert/strict";
import * as THREE from "../vendor/three.module.min.js";
import { createHero } from "../hero.js";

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
};
const bounds = new THREE.Box3();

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

  if (gun.body.name === "Minigun" && !pose.swapT) {
    const localBelt = hero.group.worldToLocal(buckle.getWorldPosition(point()));
    const localGun = hero.group.worldToLocal(carrier.getWorldPosition(point()));
    const rightOffset = localBelt.x - localGun.x;
    assert(rightOffset > .19 * beltHeight, `${label}: minigun left the right hip`);
    stats.smallestRightOffset = Math.min(stats.smallestRightOffset, rightOffset);
    // The closest point on the receiver must touch the ellipsoidal pad's unit sphere.
    const contact = receiver.worldToLocal(hipPad.getWorldPosition(point()));
    receiver.geometry.boundingBox.clampPoint(contact, contact);
    assert(hipPad.worldToLocal(receiver.localToWorld(contact)).length() <= 1, `${label}: receiver lost hip contact`);
  }
  if (pose.recoil && !pose.swapT && !pose.dashT) {
    const alignment = hero.muzzle.getWorldDirection(point()).dot(hero.group.getWorldDirection(point()));
    assert(alignment > .998, `${label}: muzzle pointed away from aim`);
    stats.smallestFiringAlignment = Math.min(stats.smallestFiringAlignment, alignment);
  }

  assert(barrelClearance > .015 * beltHeight, `${label}: barrel rose to belt height (${barrelClearance})`);
  assert(gripClearance > 0, `${label}: grip center rose to belt height (${gripClearance})`);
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
  stats.smallestBarrelClearance = Math.min(stats.smallestBarrelClearance, barrelClearance);
  stats.smallestGripClearance = Math.min(stats.smallestGripClearance, gripClearance);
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
  for (let frame = 0; frame * step < swapDuration; frame++) {
    const progress = frame * step / swapDuration;
    const error = sample(`${weapon} to ${next}, frame ${frame}`,
      {...held, moving: true, nextWeapon: next, swapT: swapDuration - frame * step},
      progress > .06 && progress < .94);
    largestRelease = Math.max(largestRelease, error);
  }
  assert(largestRelease > .035, `${weapon} to ${next}: the supporting hand never released`);
  sample(`${next}, grip recovered`, {...held, weapon: next, nextWeapon: next, moving: true});
}

console.log("Rivet hip carry, rendered model units", stats);

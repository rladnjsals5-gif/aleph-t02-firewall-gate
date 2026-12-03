import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import * as THREE from "../vendor/three.module.min.js";
import { createHero } from "../hero.js";
import { createMonster } from "../monsters.js";

const dt = 1 / 60;
const rivet = createHero(THREE);
const weaponGroup = rivet.muzzle.parent;
const hands = weaponGroup.children.filter(node => node.isGroup && node.children.length === 7);
const left = hands.find(node => node.position.x < 0);
const right = hands.find(node => node.position.x > 0);
const weaponModels = weaponGroup.children.filter(node => node.isGroup && node.children.length > 10);
assert(left && right && weaponModels.length === 2);
const settled = { hp: 120, weapon: "mini", nextWeapon: "mini", swapMax: .52, swapT: 0 };
rivet.update(settled, dt, 0);
const rearGrip = right.position.clone();
const first = left.position.clone();
const samples = [];
for (let frame = 0; frame <= 33; frame += 1) {
  const remain = Math.max(0, Math.round((.52 - frame * dt) * 10000) / 10000);
  const pose = { ...settled, weapon: remain === 0 ? "cannon" : "mini", nextWeapon: "cannon", swapT: remain };
  rivet.update(pose, dt, frame * dt);
  samples.push({
    frame,
    rearGripError: right.position.distanceTo(rearGrip),
    frontHandFromRest: left.position.distanceTo(first),
    frontFingerOpen: Math.abs(left.children[2].rotation.y),
    visibleModels: weaponModels.map(node => node.visible),
  });
}
const frontHand = left.position.clone();
assert(samples.every(sample => sample.rearGripError < 1e-6), "rear hand drift");
assert(samples.some(sample => sample.frontHandFromRest > .11), "front hand lift");
assert(Math.max(...samples.map(sample => sample.frontFingerOpen)) > .25, "finger opening");
assert(samples.every(sample => sample.visibleModels.filter(Boolean).length === 1));
assert.notDeepEqual(samples[0].visibleModels, samples.at(-1).visibleModels);
assert(samples.at(-1).frontFingerOpen < 1e-6, "front fingers settled");
rivet.update({ ...settled, recoil: 1, weapon: "cannon", nextWeapon: "cannon" }, dt, 2);
assert(left.position.distanceTo(frontHand) < 1e-6 && right.position.distanceTo(rearGrip) < 1e-6);
const value = group => {
  group.updateMatrixWorld(true);
  const result = [];
  group.traverse(node => result.push(...node.matrix.elements));
  return result;
};
const monsters = ["hound", "guard", "boss"].map(kind => {
  const model = createMonster(THREE, kind);
  const meshes = [];
  model.group.traverse(node => { if (node.isMesh) meshes.push(node); });
  assert(meshes.length > 15, kind);
  const size = new THREE.Box3().setFromObject(model.group).getSize(new THREE.Vector3()).toArray();
  assert(size.every(n => n > .6), kind + " uses nonplanar geometry");
  const types = { hound: "leap", guard: "sweep", boss: "slam" };
  const base = { hp: 100, maxHp: 100, recoil: 0, phase: "idle", t: .35, phaseTime: .4, moving: false };
  model.update(base, dt, 0);
  const idle = value(model.group);
  model.update({ ...base, phase: "windup", t: .08, plan: {type:types[kind]} }, dt, 0);
  const windup = value(model.group);
  model.update({ ...base, phase: "attack", t: .1, recoil: 1, hp: 80, plan: {type:types[kind]} }, dt, 0);
  const attack = value(model.group);
  const windupTransformsChanged = idle.reduce((count, part, index) => count + Number(Math.abs(part - windup[index]) > .01), 0);
  const attackTransformsChanged = attack.reduce((count, part, index) => count + Number(Math.abs(part - windup[index]) > .01), 0);
  assert(windupTransformsChanged > 10 && attackTransformsChanged > 10, kind);
  model.dispose();
  return { kind, meshCount: meshes.length, boundingSize: size, windupTransformsChanged, attackTransformsChanged };
});
const output = new URL("./results/", import.meta.url);
await mkdir(output, {recursive:true});
const result = {
  meaning: "실제 Three.js 생성 모델의 계층과 변환. 세계 좌표 손 접점, 손가락 관통 또는 사람이 인지하는 생동감은 별도 시각/플레이 검토 대상.",
  rearGripMaxWeaponLocalError: Math.max(...samples.map(sample => sample.rearGripError)),
  frontHandLargestWeaponLocalDisplacement: Math.max(...samples.map(sample => sample.frontHandFromRest)),
  frontFingerLargestOpeningRadians: Math.max(...samples.map(sample => sample.frontFingerOpen)),
  frontAndRearGripHoldOnRecoil: true,
  swapPoseSamples: samples,
  monsters,
};
await writeFile(new URL("model-checks.json", output), JSON.stringify(result, null, 2) + "\n");
console.log({ ...result, swapPoseSamples: samples.length });

// A render regression check for both enemy rigs and their independently baked weak-point frames.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../vendor/three.module.min.js';
import {createMonster} from '../monsters.js';
import {bossSheets,bossFrameCount,bossSpriteRow,bakedBossPose} from '../boss-frames.js';

const bounds={};
for(const [name,sheet] of Object.entries(bossSheets)){
  const king=name==='king',actor=createMonster(THREE,'boss',king);
  const state={kind:'boss',hp:100,maxHp:100,phase:'idle',moving:false};
  actor.update(state,1/60,0);
  const extent=new THREE.Box3().setFromObject(actor.group);
  bounds[name]=extent.getSize(new THREE.Vector3());
  assert(extent.min.y>-.2 && extent.min.y<.05,'feet rest on the arena floor');
  assert(actor.group.getObjectByName(king?'KingGauntlet':'FurnaceRam'),'unique arm silhouette');
  const core=actor.group.getObjectByName('FurnaceCore'),spark=actor.group.getObjectByName('ExposedEmber');
  const left=actor.group.getObjectByName('LeftVent'),right=actor.group.getObjectByName('RightVent');
  assert(core.material.vertexColors && !spark.visible && !left.visible && !right.visible);
  actor.update({...state,phase:'recover',exposure:'core',plan:{type:'slam'}},1/60,.5);
  assert(spark.visible && !left.visible && !right.visible,'slam exposes only the core');
  actor.update({...state,phase:'recover',exposure:'flank',plan:{type:'sweep'}},1/60,.7);
  assert(!spark.visible && left.visible && right.visible,'side armor opens only during a flank exposure');
  actor.update({...state,phase:'recover',exposure:null,plan:{type:'summon'}},1/60,.9);
  assert(!spark.visible && !left.visible && !right.visible,'ordinary recovery stays sealed');
  actor.dispose();

  const atlas=await readFile(new URL('../assets/light-'+sheet.file+'.webp',import.meta.url));
  assert.equal(atlas.toString('ascii',8,12),'WEBP');
  assert.equal(atlas.toString('ascii',12,16),'VP8X');
  assert.equal(atlas.readUIntLE(24,3)+1,sheet.cell*8);
  assert.equal(atlas.readUIntLE(27,3)+1,sheet.cell*bossFrameCount);
}
assert(bounds.king.y>bounds.boss.y*1.30 && bounds.boss.x>bounds.king.x,'first boss is broad, second is tall');
for(let row=0;row<bossFrameCount;row++){
  const sample=bakedBossPose(row);
  const state={phase:sample.phase,plan:{type:sample.type},exposure:sample.exposure};
  assert.equal(bossSpriteRow(state,Math.max(0,row-1)/8),row,'live and baked actions agree');
}
console.log('PASS · two distinct rigs, core/flank/closed exposure, atlas dimensions and all 16 live/baked pose rows');

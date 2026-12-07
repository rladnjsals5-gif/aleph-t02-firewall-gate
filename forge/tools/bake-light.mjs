// Rebuild a lightweight sprite sheet from the game's own animated 3D models.
// Use Node 22.12+ with sharp 0.35.5 installed locally or on NODE_PATH.
// From the repository root: node forge/tools/bake-light.mjs hero
// Accepted names: hero, hound, imp, guard, boss, king. Each command rebuilds one sheet.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { writeFile } from 'node:fs/promises';
import * as THREE from '../vendor/three.module.min.js';
import { createHero } from '../hero.js';
import { heroReunionRows, heroSpriteAnchor, heroSwapRows } from '../hero-sprites.js';
import { createMonster } from '../monsters.js';
import { bakedBossPose, bossFrameCount, bossSheets } from '../boss-frames.js';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const specs = {
  hero: {cell:112, span:2.85, anchor:.68, rows:1+Math.max(...Object.values(heroSwapRows).flat(),...heroReunionRows)},
  hound: {cell:96, span:3, anchor:.55, rows:8},
  imp: {cell:112,span:3.15,anchor:.64,rows:8},
  guard: {cell:112, span:3.35, anchor:.68, rows:8},
  boss: {...bossSheets.boss,rows:bossFrameCount},
  king: {...bossSheets.king,rows:bossFrameCount},
};
const directions = 8;
const position = new THREE.Vector3();
const normal = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();
const vertexColor = new THREE.Color();
const palette = new Map();

function materialSwatch(material) {
  const hex = material.color.getHex();
  const emission = material.emissive?.getHex() || 0;
  const power = material.emissiveIntensity || 0;
  const metal = material.metalness || 0;
  const key = [hex, emission, power, metal].join('/');
  if (!palette.has(key)) {
    const channels = n => [n >> 16 & 255, n >> 8 & 255, n & 255];
    palette.set(key, {base:channels(hex), glow:channels(emission), power, metal});
  }
  return palette.get(key);
}

function projectMesh(mesh, dimension, spec) {
  const attributes = mesh.geometry.attributes;
  const count = attributes.position.count;
  const vertices = new Float32Array(count * 6);
  const swatch = materialSwatch(mesh.material);
  const pixelsPerUnit = dimension / spec.span;
  normalMatrix.getNormalMatrix(mesh.matrixWorld);
  for (let i=0; i<count; i++) {
    const offset = 6*i;
    position.fromBufferAttribute(attributes.position,i).applyMatrix4(mesh.matrixWorld);
    vertices[offset] = dimension*.5 + position.x*pixelsPerUnit;
    vertices[offset+1] = dimension*spec.anchor + (position.z*.6-position.y*.8)*pixelsPerUnit;
    vertices[offset+2] = position.y*.6 + position.z*.8;

    normal.fromBufferAttribute(attributes.normal,i).applyNormalMatrix(normalMatrix);
    const {x,y,z} = normal;
    const key = Math.max(0,-x*.60+y*.68+z*.424);
    const rim = Math.max(0,x*.63+y*.55-z*.54);
    const far = Math.max(0,-z*.67+y*.69);
    const edge = (1-Math.max(0,y*.6+z*.8))**2.3;
    const floor = .86+.14*Math.min(1,Math.max(0,position.y));
    const diffuse = (.54+.52*key+.12*Math.max(0,y))*floor;
    const specular = Math.max(0,-x*.29+y*.70+z*.65)**22*(.18+swatch.metal*.58)*75;
    const warm = (Math.max(0,rim-.20)*.6+far*.10)*(.25+edge*.75);
    const cool = (Math.max(0,-x*.88+z*.35)*.25)*(.15+edge*.85);
    const tint = mesh.material.vertexColors && attributes.color
      ? vertexColor.fromBufferAttribute(attributes.color,i).convertLinearToSRGB()
      : null;
    const [r,g,b] = swatch.base;
    if(mesh.material.userData.furnace && tint){
      vertices[offset+3]=r*tint.r;vertices[offset+4]=g*tint.g;vertices[offset+5]=b*tint.b;
      continue;
    }
    const gain = .29*swatch.power;
    vertices[offset+3] = Math.min(255,r*(tint?.r??1)*(diffuse+.05*key)+53*warm+10*cool+specular+swatch.glow[0]*gain);
    vertices[offset+4] = Math.min(255,g*(tint?.g??1)*(diffuse+.02)+22*warm+25*cool+specular+swatch.glow[1]*gain);
    vertices[offset+5] = Math.min(255,b*(tint?.b??1)*(diffuse+.055)+10*warm+37*cool+specular+swatch.glow[2]*gain);
  }
  return vertices;
}

function paintTriangle(vertices, a, b, c, dimension, depth, pixels) {
  const ax=vertices[a], ay=vertices[a+1], bx=vertices[b], by=vertices[b+1], cx=vertices[c], cy=vertices[c+1];
  const area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
  if (Math.abs(area)<.012) return;

  const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5));
  const right=Math.min(dimension-1,Math.floor(Math.max(ax,bx,cx)-.5));
  const top=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5));
  const bottom=Math.min(dimension-1,Math.floor(Math.max(ay,by,cy)-.5));
  const inv=1/area, ux=(by-cy)*inv, uy=(cx-bx)*inv, vx=(cy-ay)*inv, vy=(ax-cx)*inv;
  for (let y=top; y<=bottom; y++) {
    let u=(left+.5-cx)*ux+(y+.5-cy)*uy, v=(left+.5-cx)*vx+(y+.5-cy)*vy;
    for (let x=left; x<=right; x++,u+=ux,v+=vx) {
      const w=1-u-v;
      if (u<0 || v<0 || w<0) continue;
      const z=u*vertices[a+2]+v*vertices[b+2]+w*vertices[c+2];
      const index=y*dimension+x;
      if (z<depth[index]) continue;
      depth[index]=z;
      const rgba=index*4;
      for (let channel=0; channel<3; channel++) {
        pixels[rgba+channel]=u*vertices[a+3+channel]+v*vertices[b+3+channel]+w*vertices[c+3+channel];
      }
      pixels[rgba+3]=255;
    }
  }
}

function rasterize(model, dimension, spec) {
  const count=dimension*dimension;
  const pixels=Buffer.alloc(count*4);
  const depth=new Float32Array(count).fill(-1e4);
  model.updateMatrixWorld(true);
  model.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    const vertices=projectMesh(mesh,dimension,spec);
    const index=mesh.geometry.index?.array;
    const vertexCount=index?.length ?? mesh.geometry.attributes.position.count;
    for (let k=0; k<vertexCount; k+=3) {
      const a=(index?index[k]:k)*6, b=(index?index[k+1]:k+1)*6, c=(index?index[k+2]:k+2)*6;
      paintTriangle(vertices,a,b,c,dimension,depth,pixels);
    }
  });
  // A 1/2 pixel blue-black rim keeps a small figure legible against the floor.
  for (let i=dimension+1; i<count-dimension-1; i++) {
    if (!pixels[i*4+3] && (depth[i-1]>-9999 || depth[i+1]>-9999 ||
        depth[i-dimension]>-9999 || depth[i+dimension]>-9999)) {
      pixels.writeUInt32BE(0x1728349e,i*4);
    }
  }
  return pixels;
}

function pose(kind,row) {
  const hero=kind==='hero';
  const boss=kind==='boss'||kind==='king';
  const rig=hero ? createHero(THREE) : createMonster(THREE,boss?'boss':kind,kind==='king');
  let state, frames;
  if (hero && row >= heroReunionRows[1]) {
    state={weapon:'mini',nextWeapon:'mini',swapT:0,swapMax:.52,hp:120,reunionReach:heroReunionRows.indexOf(row)/2};
    frames=12;
  } else if (hero) {
    const swapFrom=Object.keys(heroSwapRows).find(key=>heroSwapRows[key].slice(1,-1).includes(row));
    const weapon=swapFrom || (row>=8?'cannon':'mini'), action=swapFrom?7:row%8;
    const swap=heroSwapRows[weapon], progress=swapFrom?swap.indexOf(row)/(swap.length-1):1;
    state={weapon,hp:120,moving:action>0 && action<5,swapT:.52*(1-progress),swapMax:.52,
      nextWeapon:swapFrom?(weapon==='cannon'?'mini':'cannon'):weapon,
      spin:action===5?1:0,recoil:action===5?.65:0,dashT:action===6?.16:0};
    frames=12+(action>=1&&action<=4?(action-1)*3:0);
  } else {
    let phase=['idle','chase','chase','chase','chase','windup','attack','recover'][row];
    let type=(kind==='hound'||kind==='imp')?'leap':'sweep';
    let exposure=null;
    if(boss) ({phase,type,exposure}=bakedBossPose(row));
    state={id:1,kind:boss?'boss':kind,throne:kind==='king',phase,exposure,hp:500,maxHp:500,moving:phase==='chase',
      t:phase==='windup'?.19:phase==='attack'?.12:.35,phaseTime:phase==='attack'?.3:1,plan:{type}};
    frames=9+(row>0&&row<5?(row-1)*4:0);
  }
  for(let i=0;i<frames;i++) rig.update(state,1/30,i/30);
  return rig;
}

async function bake(kind) {
  if (!Object.hasOwn(specs,kind)) throw new Error('Select one rig: hero, hound, imp, guard, boss, king');
  const spec=specs[kind], {cell, rows}=spec, dimension=cell*2;
  const width=cell*directions, height=cell*rows;
  const atlas=Buffer.alloc(width*height*4);
  const muzzles=[];
  for(let row=0;row<rows;row++) {
    const rig=pose(kind,row);
    const frameSpec=kind==='hero' ? {...spec,anchor:heroSpriteAnchor(row)} : spec;
    if(kind==='hero'){
      muzzles.push(rig.muzzle.getWorldPosition(position).toArray().map(value=>Number(value.toFixed(4))));
    }
    for(let col=0;col<directions;col++) {
      rig.group.rotation.y=col*Math.PI/4;
      const samples=rasterize(rig.group,dimension,frameSpec);
      const sprite=await sharp(samples,{raw:{width:dimension,height:dimension,channels:4}})
        .resize(cell,cell,{kernel:'lanczos3'}).raw().toBuffer();
      for(let y=0;y<cell;y++){
        const offset=((row*cell+y)*width+col*cell)*4;
        sprite.copy(atlas,offset,y*cell*4,(y+1)*cell*4);
      }
    }
    rig.dispose?.();
  }
  const result=fileURLToPath(new URL('../assets/light-'+kind+'.webp',import.meta.url));
  const info=await sharp(atlas,{raw:{width,height,channels:4}})
    .webp({quality:76,alphaQuality:87,effort:5}).toFile(result);
  if(kind==='hero'){
    const rows=muzzles.map(point=>'  '+JSON.stringify(point)).join(',\n');
    await writeFile(new URL('../assets/light-muzzles.js',import.meta.url),
      '// Muzzle XYZ for each hero sprite row, generated by tools/bake-light.mjs.\n'+
      'export const lightMuzzles = [\n'+rows+'\n];\n');
  }
  console.log(kind, info.width+' × '+info.height, info.size+' bytes');
}
await bake(process.argv[2]);

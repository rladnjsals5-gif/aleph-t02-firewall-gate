// World-space X/Z, in metres. The same rings make the visible deck and its collision edges.
const crucible = Array.from({length:32}, (_, i) => {
  const angle = 2 * Math.PI * i / 32;
  return [7.9 * Math.cos(angle), 7.9 * Math.sin(angle)];
});

const layouts = [
  {
    outline:[[-11.8,-1.6],[-7.2,-1.6],[-7.2,-5.5],[-4.8,-7.8],[8.8,-7.8],[11.7,-5.2],[11.7,.5],[7.6,.5],[7.6,3.5],[4,3.5],[4,7.8],[-8.4,7.8],[-11.8,4.4]],
    holes:[], entry:{x:-3,z:5.5}, exit:{x:6.3,z:-5.9},
  },
  {
    outline:[[-11.85,-7.6],[4.1,-7.6],[6,-5.7],[6,-3.05],[2.9,-3.05],[2.9,-1.15],[9.55,-1.15],[11.7,1],[11.7,6.1],[9.95,7.85],[-4.2,7.85],[-5.75,6.35],[-5.75,3],[-3,3],[-3,1.25],[-9.7,1.25],[-11.85,-.9]],
    holes:[], entry:{x:6.65,z:5.6}, exit:{x:-5.5,z:-5.8},
  },
  {
    outline:crucible, holes:[], entry:{x:0,z:5.95}, exit:{x:0,z:-6.1},
  },
  {
    outline:[[-4,-7.9],[4,-7.9],[4,-6.25],[8,-6.25],[11.65,-3.3],[11.65,-.6],[8.2,1.25],[6.35,3.4],[3,4.6],[3,7.8],[-3,7.8],[-3,4.6],[-7.35,3.55],[-8.5,1.8],[-11.75,.35],[-11.75,-3.4],[-8.1,-6.25],[-4,-6.25]],
    holes:[[[-2.25,-3.03],[1.5,-3.1],[3.25,-1.65],[3.05,.5],[1.05,2.05],[-1.2,2.05],[-3.1,.47],[-3.15,-1.7]]],
    entry:{x:0,z:5.95}, exit:{x:1.5,z:-6.3},
  },
  {
    outline:[[-4.1,-10.4],[4.1,-10.4],[6.4,-9.05],[8.7,-8.75],[12.05,-7.1],[14.55,-4.65],[15.1,-2.75],[15.1,.35],[13.5,2.48],[11.65,3.62],[10.95,5.18],[8.35,6.92],[5.18,7.18],[4.35,9.27],[2.7,10.0],[-2.7,10.0],[-4.35,9.27],[-5.18,7.18],[-8.35,6.92],[-10.95,5.18],[-11.65,3.62],[-13.5,2.48],[-15.1,.35],[-15.1,-2.75],[-14.55,-4.65],[-12.05,-7.1],[-8.7,-8.75],[-6.4,-9.05]],
    holes:[], entry:{x:0,z:7.85}, exit:{x:0,z:-8.4},
  },
];

export function arenaLayout(wave) {
  return layouts[wave - 1] || layouts[0];
}

const epsilon = 1e-8;
const contactTolerance = 1e-6;
const geometryCache = new WeakMap();

function geometry(layout) {
  if (geometryCache.has(layout)) return geometryCache.get(layout);
  const edges = [], corners = [];
  for (const [index, ring] of [layout.outline, ...layout.holes].entries()) {
    const twiceArea = ring.reduce((sum, [x,z], i) => {
      const [nextX,nextZ] = ring[(i + 1) % ring.length];
      return sum + x * nextZ - z * nextX;
    }, 0);
    // Keep traversable floor on the left side of every directed edge, including holes.
    const vertices = (twiceArea > 0) === (index === 0) ? ring : [...ring].reverse();
    const sides = vertices.map(([x,z], i) => {
      const [bx,bz] = vertices[(i + 1) % vertices.length];
      const len = Math.hypot(bx-x, bz-z), ux = (bx-x)/len, uz = (bz-z)/len;
      return {x,z,bx,bz,len,ux,uz,nx:-uz,nz:ux,
        minX:Math.min(x,bx), maxX:Math.max(x,bx), minZ:Math.min(z,bz), maxZ:Math.max(z,bz)};
    });
    edges.push(...sides);
    sides.forEach((edge, i) => {
      const prev = sides[(i + sides.length - 1) % sides.length];
      const scale = 1 + edge.nx * prev.nx + edge.nz * prev.nz;
      corners.push({x:edge.x,z:edge.z, mx:(edge.nx + prev.nx)/scale, mz:(edge.nz + prev.nz)/scale,
        reflex:prev.ux * edge.uz - prev.uz * edge.ux < -epsilon});
    });
  }
  const data = {edges, corners, routes:new Map()};
  geometryCache.set(layout, data);
  return data;
}

export function isInArena(layout, p, radius = 0) {
  let inside = false;
  for (const e of geometry(layout).edges) {
    if ((e.z > p.z) !== (e.bz > p.z) && p.x < e.x + (p.z - e.z) * (e.bx - e.x) / (e.bz - e.z)) inside = !inside;
    if (p.x < e.minX-radius-epsilon || p.x > e.maxX+radius+epsilon ||
        p.z < e.minZ-radius-epsilon || p.z > e.maxZ+radius+epsilon) continue;
    const dx = p.x-e.x, dz = p.z-e.z;
    const t = Math.max(0, Math.min(e.len, dx*e.ux + dz*e.uz));
    const gap2 = (dx-t*e.ux)**2 + (dz-t*e.uz)**2;
    if (radius === 0 && gap2 <= epsilon**2) return true;
    if (gap2 < radius*radius - epsilon) return false;
  }
  return inside;
}

// Project a spawn or a floor click onto the nearest space that fits the actor's feet.
export function constrainToArena(layout, p, radius = 0) {
  if (isInArena(layout,p,radius)) return {x:p.x,z:p.z};
  const pad = radius + .0001, {edges,corners} = geometry(layout);
  let best = layout.entry, bestDistance = Infinity;
  function offer(x,z) {
    const d = (x-p.x)**2 + (z-p.z)**2;
    if (d < bestDistance && isInArena(layout,{x,z},radius)) {
      bestDistance = d;
      best = {x,z};
    }
  }
  for (const e of edges) {
    const t = Math.max(0, Math.min(e.len,(p.x-e.x)*e.ux + (p.z-e.z)*e.uz));
    offer(e.x + t*e.ux + pad*e.nx, e.z + t*e.uz + pad*e.nz);
  }
  for (const c of corners) {
    offer(c.x + pad*c.mx, c.z + pad*c.mz);
    const dx = p.x-c.x, dz = p.z-c.z, len = Math.hypot(dx,dz);
    if (c.reflex && len > epsilon) offer(c.x + pad*dx/len, c.z + pad*dz/len);
  }
  return {x:best.x,z:best.z};
}

// Sweep a circle against segment interiors and the rounded caps at each corner.
// Returns the first contact, even when both endpoints lie on opposite sides of a small hole.
export function firstArenaExit(layout, from, to, radius = 0) {
  const vx = to.x-from.x, vz = to.z-from.z, speed2 = vx*vx + vz*vz;
  if (speed2 < epsilon**2) return null;
  const left = Math.min(from.x,to.x)-radius, right = Math.max(from.x,to.x)+radius;
  const top = Math.min(from.z,to.z)-radius, bottom = Math.max(from.z,to.z)+radius;
  let bestT = Infinity, nx = 0, nz = 0;
  for (const e of geometry(layout).edges) {
    if (right < e.minX-epsilon || left > e.maxX+epsilon || bottom < e.minZ-epsilon || top > e.maxZ+epsilon) continue;
    const dx = from.x-e.x, dz = from.z-e.z, vn = vx*e.nx + vz*e.nz;
    if (vn < -epsilon) {
      const clearance = dx*e.nx + dz*e.nz - radius;
      // Repeated knockback and body separation can leave a centre a few nanometres
      // inside its contact plane. Test that gap in metres, independently of step speed.
      const t = clearance < 0 && clearance >= -contactTolerance ? 0 : -clearance/vn;
      if (t >= -epsilon && t <= 1+epsilon && t < bestT) {
        const along = (dx+vx*t)*e.ux + (dz+vz*t)*e.uz;
        if (along >= -epsilon && along <= e.len+epsilon) { bestT = Math.max(0,t); nx=e.nx; nz=e.nz; }
      }
    }
    if (!radius || e.x < left || e.x > right || e.z < top || e.z > bottom) continue;
    const approach = dx*vx + dz*vz;
    if (approach >= 0) continue;
    const clearance2 = dx*dx + dz*dz - radius*radius;
    const discriminant = approach*approach - speed2*clearance2;
    if (discriminant <= epsilon*speed2) continue;
    const t = clearance2 < 0 && clearance2 >= -2*radius*contactTolerance
      ? 0 : (-approach-Math.sqrt(discriminant))/speed2;
    if (t >= -epsilon && t <= 1+epsilon && t < bestT) {
      bestT = Math.max(0,t);
      const hx=dx+vx*t, hz=dz+vz*t, length=Math.hypot(hx,hz);
      nx=hx/length; nz=hz/length;
    }
  }
  if (bestT > 1+epsilon) return null;
  const t = Math.min(bestT,1);
  return {x:from.x+vx*t,z:from.z+vz*t,t,nx,nz};
}

export function moveInArena(layout, from, to, radius) {
  let at = from, end = to;
  // Keep the remaining component along the wall to slide through elbows and around bevels.
  for (let i = 0; i < 3; i++) {
    const hit = firstArenaExit(layout,at,end,radius);
    if (!hit) return {x:end.x,z:end.z};
    const dx = end.x-at.x, dz = end.z-at.z;
    const before = Math.max(0,hit.t-.00001/Math.hypot(dx,dz));
    at = {x:at.x+dx*before,z:at.z+dz*before};
    const leftX = dx*(1-hit.t), leftZ = dz*(1-hit.t);
    const inward = Math.min(0,leftX*hit.nx+leftZ*hit.nz);
    end = {x:at.x+leftX-inward*hit.nx,z:at.z+leftZ-inward*hit.nz};
  }
  return {x:at.x,z:at.z};
}

const separation = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
function visible(layout,a,b,radius) {
  const hit = firstArenaExit(layout,a,b,radius);
  return !hit || hit.t >= 1-epsilon;
}

// Only inward bends and the outside of an obstacle require waypoints. Their mutual
// travel distances are static for a given body radius and can be shared by all enemies.
function routes(layout, radius) {
  const {corners,routes:cache} = geometry(layout);
  if (cache.has(radius)) return cache.get(radius);
  const nodes = corners.filter(c=>c.reflex)
    .map(c=>({x:c.x+c.mx*(radius+.22),z:c.z+c.mz*(radius+.22)}))
    .filter(p=>isInArena(layout,p,radius));
  nodes.push(layout.entry,layout.exit);
  const cost = nodes.map((a,i)=>nodes.map((b,j)=>
    i===j ? 0 : visible(layout,a,b,radius) ? separation(a,b) : Infinity));
  for (let k=0;k<nodes.length;k++) for (let i=0;i<nodes.length;i++) for (let j=0;j<nodes.length;j++) {
    cost[i][j] = Math.min(cost[i][j],cost[i][k]+cost[k][j]);
  }
  const data = {nodes,cost};
  cache.set(radius,data);
  return data;
}

export function waypointInArena(layout, from, to, radius = 0) {
  if (visible(layout,from,to,radius)) return to;
  const goal = isInArena(layout,to,radius) ? to : constrainToArena(layout,to,radius);
  if (goal !== to && visible(layout,from,goal,radius)) return goal;
  const {nodes,cost} = routes(layout,radius);
  const tails = nodes.map(b=>visible(layout,b,goal,radius) ? separation(b,goal) : Infinity);
  let best = Infinity, step = from;
  for (let i=0;i<nodes.length;i++) {
    const head = separation(from,nodes[i]);
    if (head < .04 || !visible(layout,from,nodes[i],radius)) continue;
    for (let j=0;j<nodes.length;j++) {
      const length = head + cost[i][j] + tails[j];
      if (length < best-epsilon) {best=length;step=nodes[i];}
    }
  }
  return step;
}

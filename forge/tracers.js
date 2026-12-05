// Each renderer supplies its own visible barrel tip. The gameplay path remains
// authoritative, so the tracer meets the hit line after leaving the barrel.
export function recordMuzzle(paths, shots, event, tip) {
  const shot = shots.find(projectile => projectile.id === event.id);
  if (shot) paths.set(shot, {x: tip.x, y: tip.y, z: tip.z, startX: event.x, startZ: event.z});
}

export function tracerSegment(shot, origin, length, height) {
  const travelled = origin ? Math.max(0, (shot.x-origin.startX)*shot.dx+(shot.z-origin.startZ)*shot.dz) : Infinity;
  function point(behind) {
    const p = {x: shot.x-shot.dx*behind, y: height, z: shot.z-shot.dz*behind};
    if (origin) {
      const shift = Math.max(0, 1 - (travelled-behind)/3);
      p.x += (origin.x-origin.startX)*shift;
      p.y += (origin.y-height)*shift;
      p.z += (origin.z-origin.startZ)*shift;
    }
    return p;
  }
  return {head: point(0), tail: point(Math.min(length, travelled))};
}

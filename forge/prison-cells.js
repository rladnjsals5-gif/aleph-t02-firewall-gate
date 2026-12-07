// Coordinates share the arena's X/Z axes. Every locked cell stands outside the playable deck.
export const prisonCells = [
  [{key:'intake', x:9.6, z:3.1, crew:['apprentice'], phase:.4}],
  [{key:'pumps', x:8.05, z:-4.5, crew:['miner','mechanic'], phase:1.7}],
  [{key:'cooling', x:7.4, z:-6.6, crew:['driller'], phase:.8}],
  [{key:'west', x:-8.1, z:-7.75, crew:['rigger'], phase:2.6},
   {key:'east', x:7.1, z:-7.55, crew:['welder'], phase:1.3}],
  [{key:'father', x:7.45, z:-10.9, crew:['father'], phase:0}],
];
export const prisonFrames = {size:272, span:5.8, horizon:.62, columns:6, idle:12, escape:12, free:6, period:3.2, duration:2.65};
export const prisonAt = wave => prisonCells[wave - 1] ?? [];
export const ease = n => { const t=Math.max(0,Math.min(1,n)); return t*t*(3-2*t); };
export function prisonEscape(game) {
  if(game.wave===5 && game.state==='victory') return game.rescue?.elapsed ?? prisonFrames.duration;
  return game.portal ? Math.max(0,game.elapsed-(game.portal.openedAt ?? game.elapsed)) : -1;
}
export function prisonSpriteFrame(cell,time,escape,reduced) {
  const f=prisonFrames;
  if(escape>f.duration){
    const phase=reduced?0:((escape-f.duration)/f.period)%1;
    return f.idle+f.escape+Math.floor(phase*f.free);
  }
  if(escape>=0) return f.idle+Math.min(f.escape-1,Math.round(Math.min(1,escape/f.duration)*(f.escape-1)));
  const phase = reduced ? .18 : (time/f.period+cell.phase/f.period)%1;
  return Math.floor(phase*f.idle)%f.idle;
}

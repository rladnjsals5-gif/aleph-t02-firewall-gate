// Both renderers and the field guide use the same model dimensions and attack-frame indexes.
export const bossSheets={
  boss:{file:'boss',cell:168,span:5.85,anchor:.70,scale:1.07,height:3.26,radius:1.82},
  king:{file:'king',cell:184,span:6.70,anchor:.77,scale:1.14,height:4.58,radius:1.94}
};
export const bossFrameCount=16;
export function bossSpriteRow(e,time) {
  const attack=e.plan?.type;
  if(e.phase==='windup')return ({slam:5,charge:6,summon:7,sweep:12})[attack]??5;
  if(e.phase==='attack')return ({slam:8,charge:9,summon:10,sweep:13})[attack]??8;
  if(e.phase==='recover')return e.exposure==='core'?11:e.exposure==='flank'?14:15;
  return e.phase==='chase' && e.moving!==false?1+Math.floor((time+(e.id||0)*.13)*8)%4:0;
}
export function bakedBossPose(row) {
  const moves=['slam','charge','summon'];
  if(row<=4)return {phase:row?'chase':'idle',type:null,exposure:null};
  if(row<=7)return {phase:'windup',type:moves[row-5],exposure:null};
  if(row<=10)return {phase:'attack',type:moves[row-8],exposure:null};
  if(row===12 || row===13)return {phase:row===12?'windup':'attack',type:'sweep',exposure:null};
  return {phase:'recover',type:row===11?'slam':row===14?'sweep':'summon',exposure:row===11?'core':row===14?'flank':null};
}

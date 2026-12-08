export const VERSION = "forge-rpg-1.10";
export const RECORD_KEY = "aleph.t02.forge.rpg.runs.v1";
export const PREF_KEY = "aleph.t02.forge.rpg.settings.v1";

const bools = ["sound","music","motion","shake","flash","light"];
const levels = ["sfxVolume","musicVolume"];
const unreadable = Symbol("unreadable");
function read(key, warn) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw.trim() === "") return null;
    const value = JSON.parse(raw);
    if (value?.schema !== 1) throw new TypeError("record schema");
    return value;
  } catch {
    warn("저장값을 읽지 못했습니다. 현재 창에서 전투를 계속하고 기록을 CSV로 내보낼 수 있습니다.");
    return unreadable;
  }
}
function write(key, data, warn) {
  try { localStorage.setItem(key,JSON.stringify({schema:1,...data})); return true; }
  catch { warn("브라우저에 저장하지 못했습니다. 창을 닫기 전에 기록을 CSV로 내보내세요."); return false; }
}
function preference(key, value) {
  if (bools.includes(key) && typeof value === "boolean") return value;
  if (levels.includes(key) && typeof value === "number" && Number.isFinite(value)) return Math.round(Math.min(100,Math.max(0,value)));
}
export function openSave(warn) {
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const defaults = {sound:true,music:true,sfxVolume:65,musicVolume:36,shake:!media.matches,flash:!media.matches,motion:!media.matches,light:false};
  const overrides = {};
  const savedSettings = read(PREF_KEY,warn);
  for (const [key,value] of Object.entries(savedSettings?.values ?? {})) {
    if (preference(key,value) !== undefined) overrides[key]=preference(key,value);
  }
  const settings=Object.assign({}, defaults, overrides);
  media.addEventListener?.("change", e => {
    for (const key of ["shake","flash","motion"]) if (!(key in overrides)) settings[key]=!e.matches;
  });
  function parseRuns(store) {
    if (!store || store === unreadable) return [];
    if (!Array.isArray(store.runs)) { warn("기록 형식을 복구했습니다. 새 전투를 시작할 수 있습니다."); return []; }
    const valid=store.runs.filter(r => r && typeof r.id==="string" && ["victory","defeat"].includes(r.result) && typeof r.date==="string" && Number.isFinite(r.score) && Number.isFinite(r.elapsed) && Number.isFinite(r.kills));
    if (valid.length !== store.runs.length) warn("손상된 회차를 건너뛰고 읽을 수 있는 전투 기록을 복구했습니다.");
    return valid;
  }
  let runs = parseRuns(read(RECORD_KEY,warn));
  let pending=[];
  const combine = (a,b) => [...new Map([...a,...b].map(r=>[r.id,r])).values()].sort((x,y)=>y.date.localeCompare(x.date));
  window.addEventListener("storage", e => {
    if (e.key !== RECORD_KEY) return;
    const stored=read(RECORD_KEY,warn);
    if (stored !== unreadable) runs=combine(pending,parseRuns(stored));
  });
  return {
    settings,
    get runs(){return runs;},
    setSetting(key,value){
      const normalized=preference(key,value);
      if(normalized===undefined) return;
      overrides[key]=settings[key]=normalized;
      write(PREF_KEY,{values:overrides},warn);
    },
    complete(record){
      if(runs.some(r=>r.id===record.id)) return;
      pending=[record,...pending];
      const stored=read(RECORD_KEY,warn);
      runs=combine(pending,stored===unreadable ? runs : parseRuns(stored));
      if(write(RECORD_KEY,{runs},warn)) pending=[];
    },
    clear(){
      if (!write(RECORD_KEY,{runs:[]},()=>warn("기록을 삭제하지 못했습니다. 현재 기록은 CSV로 내보낼 수 있습니다."))) return false;
      runs=[];pending=[];
      return true;
    }
  };
}
export function exportRuns(runs) {
  const fields=["회차","날짜","버전","난이도","플레이 시간(초)","레벨","처치 수","점수","결과","종료 이유","강화","고철","무기 교체"];
  const data=runs.slice().reverse().map((r,i)=>[i+1,r.date,r.version,r.difficulty,r.elapsed,r.level,r.kills,r.score,r.result==="victory"?"승리":"패배",r.reason,r.upgrade,r.gold,r.swaps]);
  const quote=value=>'"'+String(value??"").replaceAll('"','""')+'"';
  const blob=new Blob(["\uFEFF",[fields,...data].map(row=>row.map(quote).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a"); link.href=url; link.download="용광로-투기장-전투기록.csv"; document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

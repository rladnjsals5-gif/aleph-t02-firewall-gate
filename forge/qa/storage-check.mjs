import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {openSave, RECORD_KEY, PREF_KEY} from "../save.js";

globalThis.matchMedia=()=>({matches:true,addEventListener(){}});
globalThis.window={addEventListener(){}};
const data=new Map([["aleph-t02-ashen-keep-v1","old run"]]);
let readBlocked=false, writeBlocked=false;
const warnings=[];
globalThis.localStorage={
  getItem(k){if(readBlocked) throw new Error("blocked");return data.get(k)??null;},
  setItem(k,value){if(writeBlocked) throw new Error("quota");data.set(k,value);}
};
function record(i) {
  return {id:"run-"+i,date:new Date(1730000000000+i*1000).toISOString(),result:"defeat",score:i*80,elapsed:i,kills:i};
}
const save=openSave(w=>warnings.push(w));
assert.equal(save.settings.motion,false);
save.complete(record(1));save.complete(record(1));
assert.equal(save.runs.length,1);
readBlocked=writeBlocked=true;save.complete(record(2));
assert.deepEqual(save.runs.map(x=>x.id),["run-2","run-1"]);
assert.equal(save.clear(),false);
assert.equal(save.runs.length,2);
readBlocked=writeBlocked=false;save.complete(record(3));
assert.equal(JSON.parse(data.get(RECORD_KEY)).runs.length,3);
assert.equal(save.clear(),true);
assert.equal(save.runs.length,0);
data.set(RECORD_KEY,'{"broken"');
data.set(PREF_KEY,'{"schema":1,"values":{"musicVolume":"xx","sound":true}}');
const repaired=openSave(w=>warnings.push(w));
assert.equal(repaired.runs.length,0);assert.equal(repaired.settings.musicVolume,36);
repaired.complete(record(4));
assert.equal(JSON.parse(data.get(RECORD_KEY)).runs[0].id,"run-4");
assert.equal(data.get("aleph-t02-ashen-keep-v1"),"old run");
const result={runtime:"Node, injected localStorage + matchMedia",passed:true,cases:["반복 저장 1회","읽기·쓰기 차단 중 두 회차 메모리 보존","삭제 실패 시 메모리 보존","권한 복구 후 미저장 회차 통합","사용자 확인 이후 삭제 함수 실행","손상 JSON·잘못된 설정에서 복구","별도 저장 키 보존"],warningEvents:warnings.length};
console.log(JSON.stringify(result));await writeFile(new URL("./results/storage-checks.json",import.meta.url),JSON.stringify(result,null,2)+"\n");

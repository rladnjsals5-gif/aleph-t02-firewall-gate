"use strict";
const AshenRecords = (() => {
  const key = "aleph-t02-ashen-keep-v1";
  const message = document.getElementById("storage-message");
  const list = document.getElementById("runs");
  const exportButton = document.getElementById("export");
  const clearButton = document.getElementById("clear");
  const fields = ["date","version","difficulty","seconds","level","kills","score","result","reason"];
  let runs = [];
  const valid = row => row && ["승리","패배"].includes(row.result) &&
    ["date","version","difficulty","reason"].every(name => typeof row[name] === "string") &&
    ["seconds","level","kills","score"].every(name => Number.isFinite(row[name]) && row[name]>=0);

  function render() {
    list.replaceChildren();
    for (const row of runs.slice(0,12)) {
      const li = document.createElement("li");
      li.textContent = `${row.result} · ${row.score}점 · Lv.${row.level} · ${row.kills}마리 · ${row.seconds}초`;
      list.append(li);
    }
    document.getElementById("best").textContent = runs.length ? "최고 기록 " + Math.max(...runs.map(r=>r.score)) + "점" : "아직 완료한 전투가 없습니다.";
    exportButton.disabled = clearButton.disabled = !runs.length;
  }
  function persist() {
    try { localStorage.setItem(key,JSON.stringify({version:1,runs})); }
    catch { message.textContent = "브라우저 저장을 사용할 수 없습니다. 화면의 기록은 CSV로 내보낼 수 있습니다."; }
  }
  try {
    const raw=localStorage.getItem(key);
    if(raw!==null){
      const saved=JSON.parse(raw);
      if(saved?.version!==1 || !Array.isArray(saved.runs)) throw new Error("Invalid data");
      runs=saved.runs.filter(valid).slice(0,200);
      if (runs.length!==saved.runs.length){message.textContent="유효한 전투 기록만 복구했습니다.";persist();}
    }
  } catch {
    message.textContent="기록을 읽지 못해 빈 상태로 시작합니다.";
    persist();
  }
  clearButton.addEventListener("click",()=>{
    if(!confirm("잔불의 성채 전투 기록을 모두 지울까요?"))return;
    runs=[];persist();render();
  });
  exportButton.addEventListener("click",()=>{
    const quote = value => {
      let text=String(value);
      if (/^[\s]*[=+@-]/.test(text)) text="'"+text;
      return '"'+text.replaceAll('"','""')+'"';
    };
    const header=["회차","날짜(UTC)","버전","난이도","플레이 시간(초)","레벨","처치 수","점수","결과","종료 이유"];
    const lines=[header,...runs.map((row,i)=>[runs.length-i,...fields.map(field=>row[field])])];
    const url=URL.createObjectURL(new Blob(["\ufeff"+lines.map(line=>line.map(quote).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
    const link=document.createElement("a");
    link.href=url;link.download="ashen-keep-records.csv";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  });
  render();
  return {
    add(row){runs.unshift(row);runs=runs.slice(0,200);persist();render();},
    best(){return Math.max(0,...runs.map(row=>row.score));}
  };
})();

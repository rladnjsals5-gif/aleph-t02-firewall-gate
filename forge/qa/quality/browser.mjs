import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../../", import.meta.url));
const output = process.env.FORGE_RESULT_DIRECTORY ?? fileURLToPath(new URL("./", import.meta.url));
const seconds = Number(process.env.FORGE_STABILITY_SECONDS ?? 600);
const mode = process.argv[2] ?? "smoke";
const types = { ".html":"text/html", ".css":"text/css", ".js":"text/javascript", ".webp":"image/webp", ".png":"image/png", ".svg":"image/svg+xml" };
const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://127.0.0.1").pathname;
  const target = resolve(root, "." + path + (path.endsWith("/") ? "index.html" : ""));
  if (!target.startsWith(resolve(root) + sep)) return response.writeHead(403).end();
  try {
    const data = await readFile(target);
    response.writeHead(200, {"Content-Type":types[extname(target)] ?? "application/octet-stream"}).end(data);
  } catch { response.writeHead(404).end(); }
});
const files = ["sim.js","shop.js","growth.js","scene.js","light.js","monsters.js","main.js","ui.js","index.html","style.css","save.js","audio.js"];
async function fingerprints() {
  const entries = await Promise.all(files.map(async file => [file, createHash("sha256").update(await readFile(resolve(root,"forge",file))).digest("hex")]));
  return Object.fromEntries(entries);
}
const save = (file, data) => writeFile(resolve(output,file + ".json"),JSON.stringify(data,null,2) + "\n");
const shot = (page, file) => page.screenshot({path:resolve(output,file + ".jpg"),type:"jpeg",quality:80,timeout:30000});
const start = page => page.locator('[data-action="start"]:visible').first();
const leave = page => page.locator('[data-action="shop-leave"]:visible');
const buy = (page,product) => page.locator('[data-action="shop-buy"][data-product="' + product + '"]:visible');
const choice = page => page.locator("#choices button:visible").first();
const state = page => page.evaluate(() => window.qaGame?.state);
async function untilState(page, expected, timeout=11000) {
  await page.waitForFunction(status => window.qaGame?.state === status,expected,{timeout,polling:80});
}
const read = page => page.evaluate(() => {
  const game = window.qaGame;
  return {state:game.state,wave:game.wave,elapsed:game.elapsed,gold:game.gold,hp:game.p.hp,x:game.p.x,z:game.p.z,shots:game.shotsFired,weapon:game.p.weapon,swaps:game.swaps,level:game.p.level};
});
async function connect(page, errors, url) {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if(message.type() === "error" && !message.text().includes("WebGL context")) errors.push(message.text()); });
  page.on("response", response => {if(response.status() >= 400 && !response.url().endsWith("favicon.ico")) errors.push(response.status() + " " + response.url());});
  await page.route("**/sim.js",async route => {
    const response = await route.fetch();
    const body = await response.text() + "\nconst startOriginal=ForgeGame.prototype.start; ForgeGame.prototype.start=function(...args){window.qaGame=this;return startOriginal.apply(this,args)};\n";
    await route.fulfill({response,body,contentType:"text/javascript"});
  });
  await page.goto(url,{waitUntil:"networkidle"});
  await start(page).click();
  await untilState(page,"playing");
  await page.locator("#arena").focus();
}
async function layout(page) {
  return page.evaluate(() => {
    const dock = document.querySelector(".battle-dock").getBoundingClientRect();
    return {width:innerWidth,height:innerHeight,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),dockClipped:dock.bottom > innerHeight || dock.left < 0 || dock.right > innerWidth};
  });
}
async function shortSmoke(browser,url,renderer) {
  const checks = [];
  for(const [width,height] of renderer === "2d" ? [[1366,768]] : [[1366,768],[1920,1080]]) {
    const p = await browser.newPage({viewport:{width,height},acceptDownloads:true,reducedMotion:"reduce"});
    const row = {resolution:[width,height],renderer,errors:[],checks:[]};
    checks.push(row);
    try {
      await connect(p,row.errors,url);
      row.activeRenderer = await p.locator("#arena").getAttribute("data-renderer");
      assert.equal(row.activeRenderer,renderer==="2d" ? "light":"3d");
      row.layout = await layout(p);
      assert.equal(row.layout.overflow,0);
      assert.equal(row.layout.dockClipped,false);
      row.checks.push("해상도·렌더러·도크");
      await p.setViewportSize({width:width-20,height:height-10});
      assert.equal((await layout(p)).overflow,0);
      await p.setViewportSize({width,height});
      const beforeMove = await read(p);
      await p.keyboard.down("d");
      try {await p.waitForFunction(x => window.qaGame.p.x > x+.25,beforeMove.x,{timeout:7000});}
      finally {await p.keyboard.up("d");}
      await p.keyboard.down("q");
      try {
        for(let k=0;k<10;k++) await p.keyboard.down("q");
        await p.waitForFunction(() => window.qaGame.p.weapon === "cannon");
        await p.waitForTimeout(600);
        assert.equal((await read(p)).swaps,1);
      } finally {await p.keyboard.up("q");}
      await p.evaluate(() => window.dispatchEvent(new Event("blur")));
      await untilState(p,"paused");
      const paused = await read(p);
      await p.waitForTimeout(300);
      assert.equal((await read(p)).elapsed,paused.elapsed);
      await p.keyboard.press("Escape");
      await untilState(p,"playing");
      row.checks.push("이동·화면 크기 변경·Q 연속 입력 1회·포커스 이탈 정지/재개");
      if(width===1366) {
        await p.evaluate(() => {
          const g=window.qaGame;g.p.hp=70;g.gold=80;
          g.group=4;g.enemies=[];g.waveClearT=0;
        });
        await untilState(p,"shop");
        const shop = await read(p);
        await p.waitForTimeout(300);
        assert.equal((await read(p)).elapsed,shop.elapsed);
        assert.match(await p.locator("#shop-wallet").textContent(),/80/);
        await shot(p,"shop-" + renderer);
        await buy(p,"repair").click();
        assert.equal((await read(p)).gold,56);
        assert.ok((await read(p)).hp >= 100);
        assert.equal(await buy(p,"repair").isDisabled(),true);
        assert.equal(await buy(p,"tune").isDisabled(),true);
        await leave(p).click();
        await untilState(p,"playing");
        assert.equal((await read(p)).wave,2);
        await p.evaluate(() => {const g=window.qaGame;g.group=4;g.enemies=[];g.waveClearT=0;});
        await untilState(p,"shop");
        await p.keyboard.press("2");
        await p.waitForFunction(() => window.qaGame.weaponTuning === 1);
        assert.equal((await read(p)).gold,20);
        await p.keyboard.press("3");
        await untilState(p,"playing");
        await p.evaluate(() => window.qaGame.gainXp(window.qaGame.p.maxXp-window.qaGame.p.xp));
        await untilState(p,"upgrade");
        assert.equal(await p.locator("#choices button:visible").count(),3);
        const rankCopy = await p.locator("#choices").textContent();
        assert.match(rankCopy,/→/);
        await shot(p,"growth-" + renderer);
        await p.keyboard.press("2");
        await untilState(p,"playing");
        const aim = await read(p);
        await p.keyboard.down("j");
        try {await p.waitForFunction(shots => window.qaGame.shotsFired>shots,aim.shots,{timeout:5000});}
        finally {await p.keyboard.up("j");}
        row.checks.push("정비소 시간 정지·수리·튜닝·중복 차단·다음 웨이브·강화 전후 수치/숫자키·사격");
      }
      assert.deepEqual(row.errors,[]);
      row.passed=true;
    } catch(error) {
      row.failure=error.message;row.passed=false;
      try {await shot(p,"failure-"+renderer+"-"+width);} catch {}
    } finally {await p.close();}
  }
  return checks;
}
async function resume(p) {
  for(let attempt=0;attempt<24;attempt++){
    const current=await state(p);
    if(current==="playing") return;
    if(current==="upgrade") await choice(p).click();
    else if(current==="shop") await leave(p).click();
    else if(["victory","defeat"].includes(current)) await start(p).click();
    else if(current==="paused") await p.keyboard.press("Escape");
    else await p.waitForTimeout(150);
  }
  throw Error("전투 조작 가능 상태로 돌아가지 못했습니다.");
}
async function endurance(browser,url) {
  assert.ok(seconds >= 600,"600 seconds required for the accepted endurance check");
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  const out={errors:[],cycles:0,upgrades:0,shops:0,retries:0,resumes:0,requestedSeconds:seconds,startedAt:new Date().toISOString()};
  await connect(p,out.errors,url);
  out.renderer = await p.locator("#arena").getAttribute("data-renderer");
  assert.equal(out.renderer,"3d");
  const started=performance.now();
  try {
    while(performance.now()-started < seconds*1000) {
      const current=await state(p);
      if(current!=="playing") {
        out.upgrades+=Number(current==="upgrade");
        out.shops+=Number(current==="shop");
        out.retries+=Number(["victory","defeat"].includes(current));
        out.resumes+=Number(current==="paused");
        await resume(p);
      } else {
        const key=["w","a","s","d"][out.cycles%4];
        await p.keyboard.down(key);
        await p.keyboard.down("j");
        try {
          if(out.cycles%6===0) await p.keyboard.press("Space");
          if(out.cycles%9===0) await p.keyboard.press("q");
          await p.waitForTimeout(750);
        } finally {
          await p.keyboard.up("j");await p.keyboard.up(key);
        }
      }
      out.cycles++;
    }
    await resume(p);
    await p.locator("#arena").focus();
    const before=await read(p);
    const key=before.x>0?"a":"d";
    const postStartSeconds=+( (performance.now()-started)/1000 ).toFixed(2);
    await p.keyboard.down(key);
    try { await p.waitForFunction(x=>Math.abs(window.qaGame.p.x-x)>=.2,before.x,{timeout:11000}); }
    finally {await p.keyboard.up(key);}
    const afterMovement=await read(p);
    await resume(p);
    const beforeShot=await read(p);
    await p.keyboard.down("j");
    try {await p.waitForFunction(shots=>window.qaGame.shotsFired>shots,beforeShot.shots,{timeout:11000});}
    finally {await p.keyboard.up("j");}
    out.after600Seconds={postStartSeconds,before,afterMovement,beforeShot,afterShot:await read(p)};
    assert.ok(postStartSeconds>=600);
    assert.deepEqual(out.errors,[]);
    out.passed=true;
  } catch(error) {out.passed=false;out.failure=error.message;}
  finally {
    out.wallSeconds=+((performance.now()-started)/1000).toFixed(2);
    try{await shot(p,"endurance-end");}catch(error){out.captureFailure=error.message;}
    await p.close();
  }
  return out;
}
async function records(browser,url) {
  const p=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true,reducedMotion:"reduce"});
  const out={errors:[],checks:[]};
  try {
    await p.addInitScript(()=>{
      if(sessionStorage.getItem("qaSeed"))return;
      sessionStorage.setItem("qaSeed","1");
      localStorage.setItem("aleph-t02-firewall-gate-v1","qa-original");
      localStorage.setItem("aleph-t02-ashen-keep-v1","qa-ashen");
      localStorage.setItem("aleph.t02.forge.runs.v1","qa-arena");
      localStorage.setItem("aleph.t02.forge.rpg.runs.v1",JSON.stringify({schema:1,runs:[
        {id:"old-rpg",date:"2026-12-01T10:00:00.000Z",version:"forge-rpg-1.0",score:500,elapsed:20,kills:3,result:"defeat"}
      ]}));
    });
    await connect(p,out.errors,url);
    await p.evaluate(()=>{window.qaGame.enterWave(3);const g=window.qaGame;const boss=g.enemies.find(enemy=>enemy.kind==="boss");g.damageEnemy(boss,boss.maxHp*3,"cannon",g.p.x,g.p.z);});
    while(await state(p)!=="victory") {
      const ready=await p.waitForFunction(()=>["upgrade","victory"].includes(window.qaGame.state));
      await ready.dispose();
      if(await state(p)==="upgrade")await choice(p).click();
    }
    await start(p).click();
    await untilState(p,"playing");
    const restart=await read(p);
    assert.equal(restart.wave,1);assert.equal(restart.level,1);assert.equal(restart.gold,0);
    await p.evaluate(()=>{window.qaGame.p.hp=0;});
    await untilState(p,"defeat");
    await p.reload({waitUntil:"domcontentloaded"});
    await p.locator('#title-screen [data-panel="records"]').click();
    const rows=p.locator("#records-rows tr");
    assert.equal(await rows.count(),3);
    const preserved=await p.evaluate(()=>["aleph-t02-firewall-gate-v1","aleph-t02-ashen-keep-v1","aleph.t02.forge.runs.v1"].map(key=>localStorage.getItem(key)));
    assert.deepEqual(preserved,["qa-original","qa-ashen","qa-arena"]);
    const [download]=await Promise.all([p.waitForEvent("download"),p.locator("#export-button").click()]);
    assert.match(download.suggestedFilename(),/\.csv$/);
    const csv=await readFile(await download.path(),"utf8");
    assert.equal(csv.trim().split(/\r?\n/).length,4);
    assert.match(csv,/forge-rpg-1\.0/);
    assert.match(csv,/forge-rpg-1\.1/);
    await p.locator("#clear-button").click();
    await p.locator('[data-action="cancel-clear"]').click();
    assert.equal(await rows.count(),3);
    await p.locator("#clear-button").click();
    await p.locator('[data-action="clear-records"]').click();
    assert.equal(await rows.count(),0);
    await p.evaluate(()=>localStorage.setItem("aleph.t02.forge.rpg.runs.v1","{bad"));
    await p.reload({waitUntil:"domcontentloaded"});
    await p.locator('#title-screen [data-panel="records"]').click();
    assert.equal(await rows.count(),0);
    await p.locator('#records-dialog [data-action="close-panel"]').click();
    await p.locator('#title-screen [data-panel="settings"]').click();
    for(const key of ["motion","shake","flash"])assert.equal(await p.locator('[data-setting="'+key+'"]').isChecked(),false);
    await p.locator('[data-setting="sound"]').uncheck();
    await p.locator('[data-setting="sfxVolume"]').fill("33");
    await p.reload({waitUntil:"domcontentloaded"});
    await p.locator('#title-screen [data-panel="settings"]').click();
    assert.equal(await p.locator('[data-setting="sound"]').isChecked(),false);
    assert.equal(await p.locator('[data-setting="sfxVolume"]').inputValue(),"33");
    assert.deepEqual(out.errors,[]);
    out.checks.push("승리·패배·재시작·기존 1.0/이전 게임 키 보존·재접속·CSV·삭제/취소·손상 복구·동작 감소와 설정 저장");
    out.passed=true;
  } catch(error) {out.passed=false;out.failure=error.message;}
  finally{await p.close();}
  return out;
}
await mkdir(output,{recursive:true});
await new Promise(done=>server.listen(0,"127.0.0.1",done));
const url=process.env.FORGE_URL ?? "http://127.0.0.1:"+server.address().port+"/forge/";
let browser;
try {
  const sha256=await fingerprints();
  const renderer=["light","records"].includes(mode)?"2d":"3d";
  browser=await chromium.launch({
    executablePath:process.env.FORGE_CHROMIUM ?? "/tmp/forge-quality-browser/chromium",
    args:renderer==="2d"?["--no-sandbox","--disable-webgl"]:["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"]
  });
  const result=mode==="endurance"?await endurance(browser,url):mode==="records"?await records(browser,url):await shortSmoke(browser,url,renderer);
  const fingerprintsAfter = await fingerprints();
  const sourceUnchangedDuringTest = JSON.stringify(sha256)===JSON.stringify(fingerprintsAfter);
  await save(mode,{browser:browser.version(),backend:renderer==="2d"?"Canvas 2D after WebGL disabled":"SwiftShader software rendering",startedUtc:new Date().toISOString(),sourceUnchangedDuringTest,sha256,result});
  console.log(JSON.stringify({sourceUnchangedDuringTest,result},null,2));
  if(!sourceUnchangedDuringTest || (Array.isArray(result)?result.some(r=>!r.passed):!result.passed)) process.exitCode=1;
} finally {
  await browser?.close();
  server.close();
}

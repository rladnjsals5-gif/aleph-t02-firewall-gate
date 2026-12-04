import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const {chromium}=createRequire(import.meta.url)("playwright");
const server=spawn("python3",["-u","-m","http.server","0","--bind","127.0.0.1"],{cwd:fileURLToPath(new URL("../../../",import.meta.url))});
const [banner]=await once(server.stdout,"data");
const port=String(banner).match(/port (\d+)/)?.[1];
assert(port);
const browser=await chromium.launch({executablePath:process.env.FORGE_CHROMIUM??"/tmp/throne-chrome/chromium",args:["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const rows=[];
try {
for(const [width,height,light] of [[1366,768,false],[1920,1080,false],[1366,768,true]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:"reduce"});
  const errors=[];
  p.on("pageerror",error=>errors.push(error.message));
  p.on("console",e=>{if(e.type()==="error"&&!e.text().includes("favicon.ico"))errors.push(e.text());});
  await p.route("**/sim.js",async route=>{
    const r=await route.fetch();
    await route.fulfill({response:r,body:(await r.text())+"\nconst start=ForgeGame.prototype.start; ForgeGame.prototype.start=function(){window.game=this;return start.call(this);}"});
  });
  await p.goto("http://127.0.0.1:"+port+"/forge/");
  if(light){
    await p.locator('#title-screen [data-panel="settings"]').click();
    await p.locator('[data-setting="light"]').check();
    await p.keyboard.press("Escape");
  }
  await p.locator('#title-screen [data-action="start"]').click();
  await p.waitForFunction(()=>window.game?.state==="playing");
  await p.locator("#arena").focus();
  await p.keyboard.down("j");
  await p.waitForFunction(()=>window.game?.state==="shop",null,{timeout:45000});
  await p.keyboard.up("j");
  assert.equal(await p.locator("#state-title").textContent(),"안전 구간");
  assert.equal(await p.evaluate(()=>window.game.wave),1);
  await p.keyboard.press("g");
  await p.locator("#choices button").first().waitFor();
  await p.keyboard.press("Escape");
  assert.equal(await p.evaluate(()=>window.game.state),"shop");
  await p.keyboard.press("g");
  await p.keyboard.press("1");
  await p.waitForFunction(()=>window.game.state==="shop");
  await p.keyboard.press("3");
  await p.waitForFunction(()=>window.game.state==="playing"&&window.game.group===2);
  // Prepare only the later battle fixture. The actual sim handles the kill and transitions.
  await p.evaluate(()=>window.game.enterWave(3));
  await p.waitForFunction(()=>window.game.enemies.some(e=>e.kind==="boss"));
  const ranks=await p.evaluate(()=>({...window.game.ranks}));
  await p.evaluate(()=>{const g=window.game;const e=g.enemies[0];g.damageEnemy(e,10000,"cannon",e.x,e.z+3);});
  await p.waitForFunction(()=>window.game.state==="shop");
  assert.match(await p.locator('[data-action="shop-leave"]').textContent(),/2구역/);
  await p.keyboard.press("3");
  await p.waitForFunction(()=>window.game.state==="playing"&&window.game.wave===4);
  assert.deepEqual(await p.evaluate(()=>({...window.game.ranks})),ranks);
  const layout=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert(layout<=0);
  await p.evaluate(()=>window.game.enterWave(5));
  await p.waitForFunction(()=>document.querySelector("#boss-name").textContent==="기계왕");
  if(width===1366)await p.screenshot({path:fileURLToPath(new URL(light?"./king-light.jpg":"./king.jpg",import.meta.url)),type:"jpeg",quality:80});
  await p.evaluate(()=>{const g=window.game;const e=g.enemies.find(v=>v.throne);g.damageEnemy(e,10000,"cannon",e.x,e.z-3); for(const add of g.enemies)if(add.hp>0)g.damageEnemy(add,10000,"cannon",add.x,add.z);});
  await p.waitForFunction(()=>window.game.state==="victory");
  assert.deepEqual(errors,[]);
  rows.push({width,height,light,renderer:await p.locator("#arena").getAttribute("data-renderer"),layout,errors,success:true});
  await p.close();
}
await writeFile(new URL("./browser.json",import.meta.url),JSON.stringify(rows,null,2)+"\n");
console.log(rows);
} finally { await browser.close();server.kill(); }

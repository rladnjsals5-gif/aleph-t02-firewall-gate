import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { extname, resolve, sep } from "node:path";
import assert from "node:assert/strict";

const mode = process.argv[2] ?? "smoke";
const durationSeconds = Number(process.env.FORGE_STABILITY_SECONDS ?? 600);
const root = fileURLToPath(new URL("../../", import.meta.url));
const output = new URL(process.env.FORGE_RESULT_DIRECTORY ?? "results/", import.meta.url);
const contentTypes = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".wasm": "application/wasm" };
const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://127.0.0.1").pathname;
  const file = resolve(root, "." + path + (path.endsWith("/") ? "index.html" : ""));
  if (!file.startsWith(resolve(root) + sep)) { response.writeHead(403).end(); return; }
  try {
    const bytes = await readFile(file);
    response.writeHead(200, { "Content-Type": contentTypes[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store" }).end(bytes);
  } catch {
    response.writeHead(404).end("Not found");
  }
});

const shot = (page, name) => page.screenshot({ path: fileURLToPath(new URL(name + ".png", output)), timeout: 40000 });
const startButton = page => page.locator('[data-action="start"]:visible').first();
const resultFile = (name, data) => writeFile(new URL(name + ".json", output), JSON.stringify(data, null, 2) + "\n");
function captureErrors(page, errors = []) {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("response", response => { if (response.status() >= 400 && !response.url().endsWith("favicon.ico")) errors.push(String(response.status()) + " " + response.url()); });
  return errors;
}
async function mount(page) {
  for (let t = 0; t < 30; t += 1) {
    try { await readFile(resolve(root, "forge/main.js")); break; } catch { await new Promise(done => setTimeout(done, 500)); }
  }
  await page.goto(url, { waitUntil: "networkidle" });
  await page.locator("#title-screen").waitFor({ state: "visible", timeout: 12000 });
}
async function installStateProbe(page) {
  await page.route("**/audio.js", async route => {
    const response = await route.fetch();
    const content = await response.text();
    const probe = "\nconst playedEffect = Soundstage.prototype.effect;\nSoundstage.prototype.effect = function (event) { (window.__forgeTestEffects ??= []).push(event.type); return playedEffect.call(this, event); };\n";
    await route.fulfill({ response, body: content + probe, contentType: "text/javascript" });
  });
  await page.route("**/sim.js", async route => {
    const response = await route.fetch();
    const content = await response.text();
    const probe = "\nconst observedStart = ForgeGame.prototype.start;\nForgeGame.prototype.start = function (...args) { const result = observedStart.apply(this, args); window.__forgeTestGame = this; return result; };\n";
    await route.fulfill({ response, body: content + probe, contentType: "text/javascript" });
  });
}
async function noHorizontalOverflow(page) {
  const dimensions = await page.evaluate(() => {
    const c = document.querySelector("#arena");
    const dock = document.querySelector(".battle-dock")?.getBoundingClientRect();
    const battle = document.querySelector("#battle");
    return {
      viewportWidth: innerWidth, viewportHeight: innerHeight, scrollWidth: document.documentElement.scrollWidth,
      gameWidth: c.clientWidth, gameHeight: c.clientHeight, horizontalOk: document.documentElement.scrollWidth <= innerWidth,
      dockOnscreen: battle.hidden || !!dock && dock.bottom <= innerHeight && dock.left >= 0 && dock.right <= innerWidth,
      dock: !battle.hidden && dock ? { left: dock.left, right: dock.right, bottom: dock.bottom } : null,
    };
  });
  assert(dimensions.horizontalOk, JSON.stringify(dimensions));
  return dimensions;
}

async function smoke(browser) {
  const checks = [];
  const requestedWidth = Number(process.env.FORGE_VIEWPORT || 0);
  const targetSizes = [[1366, 768], [1920, 1080]].filter(([width]) => !requestedWidth || requestedWidth === width);
  assert(targetSizes.length, "1366 or 1920");
  for (const [width, height] of targetSizes) {
    const context = await browser.newContext({viewport:{width,height}, acceptDownloads:true,reducedMotion:"reduce"});
    let page = await context.newPage();
    const errors = captureErrors(page);
    await installStateProbe(page);
    const row = { width, height, checks: [], errors };
    checks.push(row);
    try {
      const capture = async name => {
        if (process.env.FORGE_CAPTURE === "0") return;
        try { await shot(page, name); }
        catch (error) { (row.captureErrors ??= []).push({name, error:error.message}); }
      };
      page.setDefaultTimeout(9000);
      await mount(page);
      row.title = await noHorizontalOverflow(page);
      if (width === 1366) await capture("01-title");
      await page.locator('#title-screen [data-panel="settings"]').click();
      await page.locator("#settings-dialog").waitFor({state:"visible"});
      assert(!await page.locator('[data-setting="shake"]').isChecked());
      assert(!await page.locator('[data-setting="flash"]').isChecked());
      assert(!await page.locator('[data-setting="motion"]').isChecked());
      row.checks.push("OS 움직임 줄이기 선호 시 흔들림·섬광·배경 움직임 기본 OFF");
      await page.locator('[data-setting="sound"]').uncheck();
      await page.locator('[data-setting="music"]').uncheck();
      await page.locator('[data-setting="shake"]').uncheck();
      await page.locator('[data-setting="flash"]').uncheck();
      const volume = page.locator('[data-setting="sfxVolume"]');
      await volume.fill("33");
      assert.equal(await page.locator("#sfx-label").textContent(), "33%");
      await page.locator('#settings-dialog [data-action="close-panel"]').click();
      await page.reload({waitUntil:"domcontentloaded"});
      await page.locator('#title-screen [data-panel="settings"]').click();
      for (const setting of ["sound", "music", "shake", "flash"]) assert(!await page.locator('[data-setting="' + setting + '"]').isChecked());
      assert.equal(await volume.inputValue(), "33");
      await page.locator('#settings-dialog [data-action="close-panel"]').click();
      row.checks.push("설정 재접속 유지: 효과음·음악·흔들림·섬광 OFF, 효과음 33%");
      await startButton(page).click();
      await page.locator("#arena").waitFor({ state: "visible" });
      await page.waitForFunction(() => window.__forgeTestGame?.state === "playing");
      row.combat = await noHorizontalOverflow(page);
      assert(row.combat.dockOnscreen, JSON.stringify(row.combat));
      assert.equal(await page.locator("#arena").getAttribute("data-renderer"), "3d");
      row.checks.push("제목/전투 화면과 전투 도크가 화면에 표시됨, WebGL 3D 렌더러 활성");

      const position = () => page.evaluate(() => ({ x: window.__forgeTestGame.p.x, z: window.__forgeTestGame.p.z }));
      const before = await position();
      await page.keyboard.down("d"); await page.waitForTimeout(340); await page.keyboard.up("d");
      const after = await position();
      assert(after.x - before.x > .1, JSON.stringify({ before, after }));
      row.checks.push("WASD 이동");
      const age = await page.evaluate(() => window.__forgeTestGame.elapsed);
      await page.setViewportSize({width:width + 37,height:height - 18});
      const viewportIs = expected => innerWidth === expected.width && innerHeight === expected.height
        && document.querySelector(".battle-dock").getBoundingClientRect().bottom <= innerHeight;
      await page.waitForFunction(viewportIs, {width:width+37,height:height-18}, {timeout:8000,polling:70});
      const resized = await noHorizontalOverflow(page);
      assert(resized.dockOnscreen, JSON.stringify(resized));
      await page.setViewportSize({width,height});
      await page.waitForFunction(viewportIs, {width,height}, {timeout:8000,polling:70});
      assert(await page.evaluate(age => window.__forgeTestGame.elapsed >= age && window.__forgeTestGame.wave === 1 && window.__forgeTestGame.state === "playing", age));
      row.checks.push("실행 중 창 크기 변경 뒤 웨이브·시간·조작 영역 유지");

      await page.locator("#arena").hover();
      await page.mouse.down();
      try { await page.waitForFunction(() => window.__forgeTestGame.shotsFired > 0, null, {timeout:5500}); }
      finally { await page.mouse.up(); }
      assert.equal(await page.evaluate(() => (window.__forgeTestEffects ?? []).filter(type => type === "shot").length), 0);
      await page.locator('#battle [data-panel="settings"]').first().click();
      await page.locator('[data-setting="sound"]').check();
      await page.locator('#settings-dialog [data-action="close-panel"]').click();
      const continueAudio = page.getByRole("button", { name: /계속/ }).first();
      if (await continueAudio.isVisible()) await continueAudio.click();
      await page.waitForFunction(() => window.__forgeTestGame.state === "playing");
      await page.waitForTimeout(120);
      const beforeShooting = await page.evaluate(() => (window.__forgeTestEffects ?? []).filter(type => type === "shot").length);
      await page.waitForTimeout(160);
      assert.equal(await page.evaluate(() => (window.__forgeTestEffects ?? []).filter(type => type === "shot").length), beforeShooting);
      await page.locator("#arena").hover();
      await page.mouse.down();
      try {
        await page.waitForFunction(previous => (window.__forgeTestEffects ?? []).filter(type => type === "shot").length > previous, beforeShooting, {timeout:5500});
      } finally { await page.mouse.up(); }
      row.checks.push("마우스 연사와 발사 효과음 이벤트: 무음에서는 생략, 설정 켠 뒤 발사 때만 발생");

      await page.keyboard.down("q");
      for (let i = 0; i < 11; i += 1) await page.keyboard.down("q");
      await page.waitForFunction(() => window.__forgeTestGame.p.weapon === "cannon");
      await page.waitForTimeout(620);
      assert.equal(await page.evaluate(() => window.__forgeTestGame.swaps), 1);
      await page.keyboard.up("q");
      row.checks.push("Q 연속 키다운 12회에서 1회만 전환");
      const rapid = await page.evaluate(() => {
        const observed = [];
        const started = performance.now();
        for (let i = 0; i < 10; i += 1) {
          const values = { key: "p", code: "KeyP", bubbles: true, repeat: false };
          window.dispatchEvent(new KeyboardEvent("keydown", values));
          window.dispatchEvent(new KeyboardEvent("keyup", values));
          observed.push(window.__forgeTestGame.state);
        }
        return { states: observed, wallMs: Math.round(performance.now() - started) };
      });
      assert(rapid.wallMs < 1000);
      assert.deepEqual(rapid.states, Array.from({length:10}, (_,i) => i % 2 === 0 ? "paused" : "playing"));
      row.presses = rapid;
      row.checks.push("1초 이내 독립 P 키 입력 10건에서 이벤트마다 정확히 1회 정지·재개 상태 전환");

      await page.keyboard.press("Escape");
      await page.waitForFunction(() => window.__forgeTestGame.state === "paused");
      const pausedAt = await page.evaluate(() => window.__forgeTestGame.elapsed);
      await page.waitForTimeout(350);
      assert.equal(await page.evaluate(() => window.__forgeTestGame.elapsed), pausedAt);
      const resume = page.getByRole("button", { name: /계속/ }).first();
      if (await resume.isVisible()) await resume.click(); else await page.keyboard.press("Escape");
      await page.waitForFunction(() => window.__forgeTestGame.state === "playing");
      row.checks.push("Esc 정지 중 게임 시간과 상태 고정, 재개");

      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await page.waitForFunction(() => window.__forgeTestGame.state === "paused");
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      if (await resume.isVisible()) await resume.click(); else await page.keyboard.press("Escape");
      await page.waitForFunction(() => window.__forgeTestGame.state === "playing");
      row.checks.push("포커스 이탈 이벤트 자동 정지와 복귀 후 이어서 조작");

      await page.locator("#arena").focus();
      const dashBefore = await position();
      await page.keyboard.down("a"); await page.keyboard.press("Space");
      await page.waitForFunction(x => x - window.__forgeTestGame.p.x > .4, dashBefore.x, {timeout:2500});
      await page.keyboard.up("a");
      assert(await page.evaluate(() => window.__forgeTestGame.p.dashCd > 0));
      row.checks.push("Space 회피 이동 및 재사용 대기");

      if (width === 1366) {
        // 고정 QA 장면. 전투 규칙은 그대로 두고 장면 시작 시점의 엔티티 상태를 준비한다.
        await page.evaluate(() => { const g = window.__forgeTestGame; g.p.hp = g.p.maxHp; g.enterWave(2); });
        await page.waitForTimeout(300); await capture("02-combat");
        await page.evaluate(() => {
          const g = window.__forgeTestGame;
          g.enterWave(1);
          g.gainXp(g.p.maxXp - g.p.xp);
        });
        await page.waitForFunction(() => window.__forgeTestGame.state === "upgrade", { timeout: 6000 });
        await page.locator("#choices button").first().waitFor({ state: "visible" });
        await capture("03-upgrade");
        await page.locator("#choices button").first().click();
        await page.waitForFunction(() => window.__forgeTestGame.state === "playing");
        await page.evaluate(() => window.__forgeTestGame.enterWave(3));
        await page.locator("#boss-hud").waitFor({ state: "visible" });
        await page.waitForTimeout(500); await capture("04-boss");
        await page.evaluate(() => {
          const g = window.__forgeTestGame;
          const boss = g.enemies.find(enemy => enemy.kind === "boss");
          g.damageEnemy(boss, boss.maxHp * 3, "cannon", g.p.x, g.p.z);
        });
        await page.waitForFunction(() => ["upgrade","victory"].includes(window.__forgeTestGame.state));
        while (await page.evaluate(() => window.__forgeTestGame.state === "upgrade")) {
          await page.locator("#choices button").first().click();
        }
        await page.waitForFunction(() => window.__forgeTestGame.state === "victory");
        await page.locator("#overlay").waitFor({state:"visible"}); await capture("05-victory");
        await page.getByRole("button", { name: /재도전|다시/ }).first().click();
        await page.waitForFunction(() => window.__forgeTestGame.state === "playing");
        assert.equal(await page.evaluate(() => window.__forgeTestGame.p.hp), await page.evaluate(() => window.__forgeTestGame.p.maxHp));
        await page.evaluate(() => { const g = window.__forgeTestGame; g.p.hp = 0; });
        await page.waitForFunction(() => window.__forgeTestGame.state === "defeat");
        await page.locator("#overlay").waitFor({state:"visible"}); await capture("06-defeat");
        row.checks.push("상태 준비 후 강화 선택, 보스, 승리, 재도전 초기화, 패배");
        await page.evaluate(() => {
          localStorage.setItem("aleph-t02-firewall-gate-v1", "preserved-first-t02");
          localStorage.setItem("aleph-t02-ashen-keep-v1", "preserved-ashen-keep");
          localStorage.setItem("aleph.t02.forge.runs.v1", "preserved-forge");
        });
        const previousPage = page;
        page = await previousPage.context().newPage();
        page.setDefaultTimeout(10000);
        captureErrors(page,errors);
        await previousPage.close({runBeforeUnload:false});
        await mount(page);
        await page.locator('#title-screen [data-panel="records"]').click();
        const records = page.locator("#records-rows tr");
        assert.equal(await records.count(), 2);
        const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#export-button").click()]);
        assert.match(download.suggestedFilename(), /\.csv$/i);
        const csv = await readFile(await download.path(), "utf8");
        assert.equal(csv.trim().split(/\r?\n/).length, 3);
        await page.locator("#clear-button").click();
        await page.locator('[data-action="cancel-clear"]').click();
        assert.equal(await records.count(), 2);
        await page.locator("#clear-button").click();
        await page.locator('[data-action="clear-records"]').click();
        assert.equal(await records.count(), 0);
        const historyKey = await page.evaluate(() => Object.keys(localStorage).find(key => key === "aleph.t02.forge.rpg.runs.v1"));
        assert(historyKey, "find game record key");
        await page.evaluate(key => localStorage.setItem(key, "{bad"), historyKey);
        await page.reload({waitUntil:"domcontentloaded"});
        await page.locator('#title-screen [data-panel="records"]').click();
        assert.equal(await records.count(), 0);
        const preserved = await page.evaluate(() => ["aleph-t02-firewall-gate-v1","aleph-t02-ashen-keep-v1","aleph.t02.forge.runs.v1"].map(key => localStorage.getItem(key)));
        assert.deepEqual(preserved, ["preserved-first-t02", "preserved-ashen-keep", "preserved-forge"]);
        row.checks.push("승패 기록 2건 재접속 유지와 CSV, 삭제 취소·적용 및 훼손 복구. 기존 T02의 별도 키 2개 보존");
      }
      assert.deepEqual(errors, []);
      row.passed = true;
    } catch (error) {
      row.passed = false; row.failure = error.message;
      try { await shot(page, "failure-" + width); } catch {}
    } finally {
      await context.close();
    }
  }
  let previous = [];
  if (requestedWidth) {
    try { previous = JSON.parse(await readFile(new URL("browser-checks.json", output), "utf8")).checks.filter(row => row.width !== requestedWidth); }
    catch {}
  }
  await resultFile("browser-checks", { browser: browser.version(), method: "Chromium 소프트웨어 WebGL, Playwright 키·마우스 입력. sim.js의 start 호출을 관측하고 일부 결과 장면에서 초기 상태를 준비했습니다.", checks: [...previous, ...checks].sort((a,b)=>a.width-b.width) });
  console.log(JSON.stringify(checks, null, 2));
  if (checks.some(check => !check.passed)) process.exitCode = 1;
}

async function stability(browser, finalBuild = false) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = captureErrors(page);
  if (finalBuild) await installStateProbe(page);
  const suffix = finalBuild ? "-final" : "";
  await mount(page);
  await startButton(page).click();
  await page.locator("#arena").waitFor({ state: "visible" });
  if (finalBuild) {
    await page.waitForFunction(() => window.__forgeTestGame?.state === "playing");
    assert.equal(await page.locator("#arena").getAttribute("data-renderer"), "3d");
  }
  const rendererAtStart = await page.locator("#arena").getAttribute("data-renderer");
  const started = performance.now();
  const startedAt = new Date().toISOString();
  let cycles = 0;
  let retries = 0;
  let upgrades = 0;
  let lastHealth = "";
  let timer = "";
  let aliveAtEnd = false;
  let finalTimeChange = false;
  let lastScreenshotError = null;
  let postRun = null;
  let postRunFailure = null;
  try {
    while (performance.now() - started < durationSeconds * 1000) {
      const status = await page.locator("#overlay").isVisible();
      if (status) {
        const choice = page.locator("#choices button").first();
        const retry = page.getByRole("button", { name: /재도전|다시/ }).first();
        if (await choice.isVisible()) { await choice.click(); upgrades += 1; }
        else if (await retry.isVisible()) { await retry.click(); retries += 1; }
        else {
          const resume = page.getByRole("button", { name: /계속/ }).first();
          if (await resume.isVisible()) await resume.click();
        }
      } else {
        const key = ["a", "w", "d", "s"][cycles % 4];
        const arena = await page.locator("#arena").boundingBox();
        await page.keyboard.down(key);
        await page.mouse.move(arena.x + arena.width * (.43 + (cycles % 3) * .08), arena.y + arena.height * .37);
        await page.mouse.down();
        if (cycles % 3 === 0) await page.keyboard.press("q");
        if (cycles % 5 === 0) await page.keyboard.press("Space");
        await page.waitForTimeout(720);
        await page.keyboard.up(key);
        await page.mouse.up();
      }
      cycles += 1;
      if (cycles % 12 === 0) {
        lastHealth = await page.locator("#health-label").textContent();
        timer = await page.locator("#elapsed-label").textContent();
        await resultFile("stability-progress" + suffix, { startedAt, wallSeconds: Number(((performance.now() - started) / 1000).toFixed(2)), cycles, retries, upgrades, timer, lastHealth, errors });
      }
    }
    if (finalBuild) {
      try {
        const state = () => page.evaluate(() => window.__forgeTestGame.state);
        const info = () => page.evaluate(() => {
          const g = window.__forgeTestGame;
          return {x:g.p.x,z:g.p.z,hp:g.p.hp,at:g.elapsed,shots:g.shotsFired,swaps:g.swaps,state:g.state,wave:g.wave,weapon:g.p.weapon};
        });
        const ensurePlaying = async () => {
          const current = await state();
          if (current === "defeat" || current === "victory") { await startButton(page).click(); retries += 1; }
          else if (current === "upgrade") { await page.locator("#choices button").first().click(); upgrades += 1; }
          else if (current === "paused") { await page.getByRole("button", {name:/계속/}).first().click(); }
          await page.waitForFunction(() => window.__forgeTestGame?.state === "playing", null, {timeout:14000,polling:70});
        };
        await ensurePlaying();
        await page.locator("#arena").focus();
        const controlStartedAtWallSeconds = Number(((performance.now() - started) / 1000).toFixed(2));
        const beforeMovement = await info();
        const moveKey = beforeMovement.x >= 0 ? "a" : "d";
        await page.keyboard.down(moveKey);
        try {
          await page.waitForFunction(x => Math.abs(window.__forgeTestGame.p.x - x) >= .2, beforeMovement.x, {timeout:14000,polling:70});
        } finally { await page.keyboard.up(moveKey); }
        const afterMovement = await info();
        finalTimeChange = afterMovement.at > beforeMovement.at;
        await ensurePlaying();
        await page.locator("#arena").focus();
        const beforeAction = await info();
        await page.keyboard.down("j");
        try {
          await page.waitForFunction(shots => window.__forgeTestGame.shotsFired > shots, beforeAction.shots, {timeout:14000,polling:70});
        } finally { await page.keyboard.up("j"); }
        const afterAction = await info();
        postRun = {controlStartedAtWallSeconds, beforeMovement, afterMovement, beforeAction, afterAction,
          deltaX: Number((afterMovement.x - beforeMovement.x).toFixed(4)),
          fired: afterAction.shots - beforeAction.shots};
        assert(controlStartedAtWallSeconds >= durationSeconds);
        assert(afterAction.shots > beforeAction.shots && finalTimeChange);
      } catch (error) { postRunFailure = error.message; }
    } else {
      const restart = page.getByRole("button", {name:/재도전|다시/}).first();
      if (await restart.isVisible()) { await restart.click(); retries += 1; }
      const choice = page.locator("#choices button").first();
      if (await choice.isVisible()) { await choice.click(); upgrades += 1; }
      const before = await page.locator("#elapsed-label").textContent();
      await page.keyboard.down("d"); await page.waitForTimeout(1250); await page.keyboard.up("d");
      finalTimeChange = before !== await page.locator("#elapsed-label").textContent();
    }
    aliveAtEnd = await page.locator("#arena").isVisible();
    try { await shot(page, "07-stability-end" + suffix); } catch (error) { lastScreenshotError = error.message; }
  } finally {
    const result = {
      startedAt, wallSeconds: Number(((performance.now() - started) / 1000).toFixed(2)), durationRequested: durationSeconds,
      browser: browser.version(), resolution: [1366, 768], rendererAtStart, cycles, retries, upgrades, timer, lastHealth, aliveAtEnd, finalTimeChange, postRun, postRunFailure, errors, lastScreenshotError,
      method: "로컬 배포 단일 페이지에서 실제 벽시계 시간 동안 키·마우스 입력. 페이지 새로고침 없음." + (finalBuild ? " start 호출에 상태 관측만 추가. 600초 뒤 조작을 실제 키 입력과 시뮬레이션 좌표·발사 수로 검증." : ""),
    };
    await resultFile("stability" + suffix, result);
    console.log(result);
    if (result.wallSeconds < durationSeconds || errors.length || !aliveAtEnd || !finalTimeChange || (finalBuild && (!postRun || postRunFailure))) process.exitCode = 1;
  }
}

async function workshop(browser) {
  const page = await browser.newPage({viewport:{width:1366,height:768},reducedMotion:"reduce"});
  const errors = captureErrors(page);
  const points = [];
  try {
    await page.goto(new URL("workshop.html", url).href, {waitUntil:"domcontentloaded"});
    await page.locator("#model").waitFor({state:"visible"});
    assert.equal(await page.locator("#mode").textContent(), "3D 모형");
    await page.locator("#zoom").click();
    assert.equal(await page.locator("#zoom").getAttribute("aria-pressed"), "true");
    await page.locator("#action").click();
    await page.getByText("현재 무기 · 대포", {exact:true}).waitFor({timeout:8000});
    points.push("리벳 손잡이 확대, 무기 교체 대포 표시");
    await shot(page, "08-workshop-rivet-cannon");
    for (const [i,name,attack] of [[1,"재갈퀴 사냥개","도약"],[2,"철갑 파수꾼","휘두르기"],[3,"용광로 짐승","내려찍기"]]) {
      await page.locator(`[data-i="${i}"]`).click();
      assert.equal(await page.locator("#name").textContent(),name);
      await page.locator("#action").click();
      await page.getByText(attack+" · 공격 준비",{exact:true}).waitFor({timeout:6500});
      points.push(name + " 공격 준비 동작");
      if (i===3) await shot(page, "09-workshop-boss");
    }
    assert.deepEqual(errors, []);
    await resultFile("workshop-checks", {browser:browser.version(), renderer:"3D", checks:points, errors});
    console.log(points);
  } finally { await page.close(); }
}

await mkdir(output, { recursive: true });
await new Promise(done => server.listen(0, "127.0.0.1", done));
const url = process.env.FORGE_URL ?? "http://127.0.0.1:" + server.address().port + "/forge/";
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.FORGE_CHROMIUM ?? "/tmp/forge-chrome/chromium",
    headless: true,
    args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  if (mode === "stability" || mode === "stability-final") await stability(browser, mode === "stability-final");
  else if (mode === "workshop") await workshop(browser);
  else await smoke(browser);
} finally {
  await browser?.close();
  server.close();
}

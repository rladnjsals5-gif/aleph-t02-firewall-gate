const tutorialLines = {
  move: ["똑, 똑. 한 박자 쉬고 한 번 더. 스승과 나만 아는 신호다.", "WASD 또는 방향키로 이동하세요."],
  shoot: ["문틈에 귀를 대자 녹슨 파수 장치가 깨어났다.", "J를 길게 누르거나 표적을 좌클릭해 사격하세요."],
  swap: ["한 놈이 쓰러지자 나머지가 문 앞에 바짝 모였다.", "Q를 눌러 대포로 바꾸세요."],
  blast: ["저것들 너머에 내가 용접한 자국이 보인다.", "대포로 모여 있는 표적을 정리하세요."],
  dodge: ["발밑에 붉은 선이 켜졌다. 스승의 망치가 다급하게 울렸다.", "붉은 선이 보이면 방향키와 Space로 옆으로 피하세요."],
};

import {growth, growthName, MAX_LEVEL} from "./growth.js";
import {FIELD_PATCH, quoteShop, weaponTuningPercent} from "./shop.js";
const time = seconds => {
  const elapsed = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
};

const bound = (n, max = 100) => Math.max(0, Math.min(max, Number(n) || 0));

const captions = {
  paused: ["전투 중단", "일시정지", "리벳은 투기장에서 기다리고 있습니다."],
  upgrade: ["전투 보상", "웨이브 클리어", "능력치 하나를 고르면 다음 웨이브가 시작됩니다. 정비가 필요하면 먼저 고철을 사용하세요."],
  shop: ["웨이브 완료", "정비소", "고철로 체력을 회복하거나 무기를 튜닝할 수 있습니다. 정비소마다 한 가지만 구매할 수 있습니다."],
  victory: ["투기장 돌파", "열두 해 만의 대답", "기계왕이 무너지자 왕좌 안에서 작은 망치가 굴러 나왔다. 그 뒤로 기름 묻은 손이 내밀어졌다. 리벳은 그 손을 잡고 망치로 바닥을 두 번, 한 박자 쉬고 한 번 두드렸다. 이번에는 문 너머로 대답할 필요가 없었다."],
  defeat: ["전투 종료", "성채에 쓰러졌다", "전투 기록을 남겼습니다. 다시 도전할 수 있습니다."],
};



const bossPhases = {
  windup: "공격 준비", charge: "돌진", attack: "공격 중", recover: "냉각 중",
  rage: "과열", enraged: "과열",
};
const growthById = new Map(growth.map(item => [item.id, item]));
const bossTells = {
  slam: "내려찍기 · 경고 원 밖으로",
  charge: "돌진 · 경고선 옆으로",
  sweep: "부채꼴 공격 · 옆으로 피한 뒤 반격",
  summon: "소환 · 모여드는 적을 범위 공격",
};
const bossExposures = { core: "가슴 핵 개방 · 집중 사격", flank: "측면 노출 · 옆이나 뒤를 사격" };
const growthEffects = {
  bullet: rank => `사격 피해 +${15 * rank}%`,
  spin: rank => `미니건 발사 간격 −${15 * rank}%`,
  pierce: rank => `추가 관통 ${rank}마리`,
  crit: rank => `치명타 확률 ${10 * rank}%`,
  shell: rank => `대포 폭발 범위 +${25 * rank}%`,
  armor: rank => `받는 피해 −${10 * rank}%`,
  life: rank => `최대 체력 +${20 * rank}`,
  repair: rank => `레벨업 추가 회복 +${12 * rank}`,
  shield: rank => `피해 ${20 * rank} 흡수`,
  recycle: rank => `처치 후 회복 확률 ${25 * rank}%`,
  step: rank => `기본 이동 속도 +${10 * rank}%`,
  dash: rank => `회피 대기 시간 −${15 * rank}%`,
  chain: rank => `추가 표적 피해 ${30 * rank}%`,
  volt: rank => `미니건 6발째 추가 피해 +${10 * rank}`,
  cool: rank => `전격 방출 대기 시간 −${20 * rank}%`,
};
const scoreNumber = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
const formatScore = new Intl.NumberFormat("ko-KR").format;

const settingDefaults = {
  sound: true, music: true, sfxVolume: 65, musicVolume: 40, light: false, motion: true, shake: true, flash: true,
};

const nodeText = (node, value) => {
  const next = String(value);
  if (node.textContent !== next) node.textContent = next;
};

const visible = (node, shown) => {
  if (node.hidden === Boolean(shown)) node.hidden = !shown;
};

const stateType = state => ({
  pause: "paused", intermission: "upgrade", won: "victory", lost: "defeat",
}[state] || state);

function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (!Number.isFinite(date.valueOf())) return "—";
  return date.toLocaleDateString("ko-KR", { month: "2-digit", day: "2-digit" });
}

function resultLabel(result) {
  return ["victory", "win", "clear", "success", true, "승리", "성공"].includes(result) ? "승리" : "패배";
}

export function createUI(actions) {
  const byId = id => document.getElementById(id);
  const shell = byId("game-shell");
  const title = byId("title-screen");
  const battle = byId("battle");
  const arena = byId("arena");
  const overlay = byId("overlay");
  const statePanel = byId("state-panel");
  const stateTitle = byId("state-title");
  const choices = byId("choices");
  const shopPanel = byId("shop-panel");
  const shopChoices = byId("shop-choices");
  const shopWallet = byId("shop-wallet");
  const shopStatus = byId("shop-status");
  const stateActions = byId("state-actions");
  const confirmation = byId("clear-confirm");
  const settingsInputs = [...shell.querySelectorAll("[data-setting]")];
  const panels = Object.fromEntries(["help", "settings", "records"].map(name => [name, byId(`${name}-dialog`)]));
  const fields = Object.fromEntries([
    "wave-label", "level-label", "health-label", "elapsed-label", "kill-label", "gold-label", "boss-name",
    "boss-phase", "battle-message", "lesson-story", "lesson-action", "swap-label", "dash-label", "state-kicker", "state-copy",
    "result-time", "result-kills", "result-gold", "result-score", "result-best", "result-build",
    "records-best-score", "battle-zone", "sfx-label", "music-label",
  ].map(id => [id, byId(id)]));
  const meters = Object.fromEntries(["health", "experience", "boss"].map(kind => [kind, {
    meter: byId(`${kind}-meter`), fill: byId(`${kind}-fill`), last: -1,
  }]));

  const minigun = byId("minigun-card");
  const cannon = byId("cannon-card");
  const touchControls = byId("touch-controls");
  const stick = byId("touch-stick");
  const thumb = byId("touch-stick-thumb");
  const fire = byId("touch-fire");
  let currentState = "";
  let currentWeapon = "";
  let currentChoiceKey = "";
  let currentShopKey = "";
  let recordSnapshot = "";
  let bestScore = 0;
  let touchActive = false;
  let stickPointer = null;
  let firePointer = null;
  let toastTimer;
  let settingsState = settingDefaults;

  function updateMeter(kind, amount, max) {
    const entry = meters[kind];
    const percent = Math.round(max > 0 ? bound(100 * amount / max) : 0);
    if (entry.last === percent) return;
    entry.last = percent;
    entry.fill.style.transform = `scaleX(${percent / 100})`;
    entry.meter.setAttribute("aria-valuenow", percent);
  }

  function focusArena() {
    requestAnimationFrame(() => {
      if (currentState === "playing" && !shell.querySelector("dialog[open]")) {
        arena.focus({ preventScroll: true });
      }
    });
  }

  function resetTouch() {
    if (stickPointer !== null) {
      stickPointer = null;
      thumb.style.transform = "";
      actions.move?.(0, 0);
    }
    if (firePointer !== null) {
      firePointer = null;
      actions.fire?.(false);
    }
  }

  function showTouch() {
    const coarse = matchMedia("(pointer: coarse)").matches;
    visible(touchControls, currentState === "playing" && (coarse || touchActive));
  }

  function makeButton(action, label, cssClass = "secondary") {
    const button = document.createElement("button");
    button.className = cssClass;
    button.dataset.action = action;
    button.type = "button";
    button.textContent = label;
    return button;
  }

  function repaintState(name) {
    const oldState = currentState;
    currentState = name;
    visible(title, name === "title");
    visible(battle, name !== "title");
    visible(overlay, Boolean(captions[name]));
    showTouch();
    if (name !== "playing") resetTouch();

    stateActions.replaceChildren();
    visible(shopPanel, name === "upgrade");
    if (name !== "upgrade") currentShopKey = "";
    if (name !== "upgrade") {
      choices.replaceChildren();
      currentChoiceKey = "";
    }
    if (name === "title") {
      if (oldState) title.querySelector("[data-action='start']").focus({ preventScroll: true });
      return;
    }
    if (name === "playing") {
      focusArena();
      return;
    }
    const copy = captions[name];
    if (!copy) return;
    nodeText(fields["state-kicker"], copy[0]);
    nodeText(stateTitle, copy[1]);
    nodeText(fields["state-copy"], copy[2]);
    statePanel.dataset.screen = name;
    const isResult = name === "victory" || name === "defeat";
    visible(byId("result-stats"), isResult);
    visible(fields["result-build"], isResult);
    if (name === "shop") {
      stateActions.append(makeButton("shop-leave", "다음 교전 · 3", "primary"));
    }
    if (name === "paused") {
      stateActions.append(makeButton("resume", "계속하기", "primary"), makeButton("menu", "처음으로"));
    }
    if (name === "victory" || name === "defeat") {
      stateActions.append(makeButton("start", "다시 도전", "primary"), makeButton("menu", "처음으로"));
    }
    if (!shell.querySelector("dialog[open]")) stateTitle.focus({ preventScroll: true });
  }

  function setChoices(list) {
    const visibleChoices = list.slice(0, 3);
    const key = JSON.stringify(visibleChoices.map(item => [item?.id, item?.name, item?.rank, item?.description, item?.label, item?.title, item?.desc]));
    if (key === currentChoiceKey) return;
    currentChoiceKey = key;
    const buttons = visibleChoices.map((item, index) => {
      const button = makeButton("choose", "", "choice");
      button.dataset.index = String(index);
      const label = document.createElement("b");
      label.textContent = item?.name ?? item?.title ?? item?.label ?? (typeof item === "string" ? item : "강화");
      const shortcut = document.createElement("kbd");
      shortcut.textContent = String(index + 1);
      const detail = document.createElement("small");
      detail.textContent = item?.description ?? item?.desc ?? item?.text ?? "";
      visible(detail, Boolean(detail.textContent));
      button.append(shortcut, label, detail);
      if (item?.rank) {
        const growth = growthEffects[item.id];
        const effect = document.createElement("span");
        effect.className = "choice-effect";
        effect.textContent = growth
          ? `선택 후 · ${growth(item.rank)}`
          : `${item.rank - 1} → ${item.rank}단계`;
        const rank = document.createElement("span");
        rank.className = "choice-rank";
        rank.textContent = `${item.rank}/${item.cap}단계`;
        label.append(rank);
        button.append(effect);
      }
      return button;
    });
    choices.replaceChildren(...buttons);
  }

  function setShop(game) {
    const options = quoteShop(game);
    const signature = JSON.stringify([game.gold, game.shopPurchase, options]);
    if (signature === currentShopKey) return;
    currentShopKey = signature;
    nodeText(shopWallet, `보유 고철 ${game.gold}`);
    nodeText(byId("shop-patch"), `다음 웨이브 출발 전 체력 최대 ${game.difficulty?.patch ?? FIELD_PATCH} 기본 회복`);
    const status = game.shopPurchase === "repair" ? "현장 수리를 완료했습니다."
      : game.shopPurchase === "tune" ? "이번 전투의 사격 피해가 강화됐습니다."
        : "고철을 아끼고 다음 웨이브로 넘어갈 수 있습니다.";
    nodeText(shopStatus, status);
    const activeProduct = document.activeElement?.dataset.product;
    const buttons = options.map(option => {
      const button = makeButton("shop-buy", "", "choice shop-choice");
      button.dataset.product = option.id;
      button.disabled = Boolean(option.unavailable);
      const label = document.createElement("b");
      label.textContent = option.name;
      const price = document.createElement("span");
      price.className = "choice-rank";
      price.textContent = `고철 ${option.cost}`;
      label.append(price);
      const effect = document.createElement("span");
      effect.className = "choice-effect";
      effect.textContent = option.unavailable || option.description;
      button.append(label, effect);
      return button;
    });
    shopChoices.replaceChildren(...buttons);
    if (activeProduct) {
      const same = buttons.find(button => button.dataset.product === activeProduct && !button.disabled);
      (same || choices.querySelector("button"))?.focus({preventScroll: true});
    }
  }

  function setRecords(records) {
    const entries = Array.isArray(records) ? records : records?.runs ?? records?.records ?? [];
    const recent = entries.slice(0, 40);
    bestScore = entries.reduce((best, entry) => Math.max(best, scoreNumber(entry.score)), 0);
    const signature = JSON.stringify([bestScore, ...recent.map(entry => [entry.date, entry.timestamp, entry.result, entry.state, entry.outcome, entry.elapsed, entry.duration, entry.kills, entry.score])]);
    if (signature === recordSnapshot) return;
    recordSnapshot = signature;
    visible(byId("records-table"), Boolean(entries.length));
    visible(byId("records-best"), Boolean(entries.length));
    nodeText(fields["records-best-score"], formatScore(bestScore));
    visible(byId("records-empty"), !entries.length);
    byId("export-button").disabled = !entries.length;
    byId("clear-button").disabled = !entries.length;
    const rows = recent.map(entry => {
      const row = document.createElement("tr");
      const columns = [
        dateLabel(entry.date ?? entry.timestamp ?? entry.at ?? entry.endedAt),
        resultLabel(entry.result ?? entry.state ?? entry.outcome ?? entry.win),
        entry.difficulty ?? "기본",
        time(entry.elapsed ?? entry.seconds ?? entry.duration ?? entry.time),
        entry.kills ?? 0,
        formatScore(scoreNumber(entry.score)),
      ];
      for (const value of columns) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    });
    byId("records-rows").replaceChildren(...rows);
  }

  function setSettings(settings) {
    settingsState = { ...settingDefaults, ...settings };
    if (settings.volume !== undefined && settings.sfxVolume === undefined) settingsState.sfxVolume = settings.volume;
    for (const input of settingsInputs) {
      if (input.type === "checkbox") {
        if (input.checked !== Boolean(settingsState[input.dataset.setting])) input.checked = Boolean(settingsState[input.dataset.setting]);
      } else if (input.value !== String(settingsState[input.dataset.setting])) {
        input.value = String(settingsState[input.dataset.setting]);
      }
    }
    nodeText(fields["sfx-label"], `${settingsState.sfxVolume}%`);
    nodeText(fields["music-label"], `${settingsState.musicVolume}%`);
    shell.classList.toggle("reduced-motion", !settingsState.motion);
  }

  function render(game = {}, settings = {}, records = []) {
    const name = stateType(game.state ?? "title");
    if (name !== currentState) repaintState(name);
    setSettings(settings);
    setRecords(records);
    if (name === "title") return;

    const player = game.p ?? game.player ?? {};
    // Aliases allow the HUD to consume the simulation snapshot without making a second player model.
    const hp = Math.ceil(player.hp ?? player.health ?? 100);
    const maxHp = player.maxHp ?? player.hpMax ?? player.maxHealth ?? 100;
    const weapon = ["cannon", "rocket", 1].includes(player.weapon) ? "cannon" : "minigun";
    if (weapon !== currentWeapon) {
      currentWeapon = weapon;
      cannon.classList.toggle("is-active", weapon === "cannon");
      minigun.classList.toggle("is-active", weapon === "minigun");
      cannon.setAttribute("aria-current", String(weapon === "cannon"));
      minigun.setAttribute("aria-current", String(weapon === "minigun"));
    }

    nodeText(fields["health-label"], `${Math.max(0, hp)} / ${maxHp}`);
    const level = player.level ?? game.level ?? (1 + (game.upgrades?.length ?? 0));
    nodeText(fields["level-label"], `Lv. ${level}`);
    updateMeter("health", hp, maxHp);
    const xp = player.xp ?? game.xp;
    const xpGoal = player.maxXp ?? player.xpMax ?? game.maxXp ?? game.xpNext ?? 0;
    visible(meters.experience.meter, xp !== undefined && xpGoal > 0);
    if (xp !== undefined && xpGoal > 0) updateMeter("experience", xp, xpGoal);

    nodeText(byId("xp-label"), level >= MAX_LEVEL ? "최고 레벨" : `경험치 ${xp ?? 0} / ${xpGoal}`);
    nodeText(byId("skill-label"), game.skillCd > 0 ? `전격 ${game.skillCd.toFixed(1)}초` : "전격 방출");
    const elapsed = game.elapsed ?? game.time ?? 0;
    const kills = game.kills ?? 0;
    const gold = game.gold ?? 0;
    nodeText(fields["elapsed-label"], time(elapsed));
    nodeText(fields["kill-label"], kills);
    nodeText(fields["gold-label"], gold);
    const lastUpgrade = game.upgrades?.at(-1);
    const activeBuild = byId("active-build");
    const tuning = weaponTuningPercent(game.weaponTuning);
    const latestRank = game.ranks?.[lastUpgrade] ?? 0;
    const latest = lastUpgrade && growthById.get(lastUpgrade);
    visible(activeBuild, Boolean(latest || tuning));
    nodeText(activeBuild, [
      latest && (growthEffects[lastUpgrade]?.(latestRank) ?? `${latest.name} ${latestRank}단계`),
      tuning && `튜닝 사격 +${tuning}%`,
    ].filter(Boolean).join(" · "));
    const total = game.campaign?.length ?? 5;
    const wave = Math.max(1, Number(game.wave) || 1);
    const group = Math.min(5, Math.max(1, Number(game.group ?? 0) + 1));
    const stage = game.campaign?.[wave-1];
    const groupLabel = stage?.boss ? " · 보스" : ` · 교전 ${group}/${stage?.groups ?? 5}`;
    nodeText(fields["wave-label"], `구역 ${stage?.area ?? 1}/2 · 웨이브 ${wave}/${total}${groupLabel}`);
    nodeText(fields["battle-zone"], stage?.name ?? "소각로 입구");
    const dashCooldown = player.dashCooldown ?? player.dashCd ?? 0;
    const switchCooldown = player.switchCooldown ?? player.swapT ?? player.swapCd ?? player.switchCd ?? 0;
    nodeText(fields["dash-label"], dashCooldown > 0 ? `${dashCooldown.toFixed(1)}초` : "회피");
    nodeText(fields["swap-label"], switchCooldown > 0 ? "교체 중" : "교체");

    const boss = game.enemies?.find(enemy => (enemy.boss || enemy.type === "boss" || enemy.kind === "boss") && (enemy.hp ?? enemy.health ?? 0) > 0);
    visible(byId("boss-hud"), Boolean(boss));
    if (boss) {
      nodeText(fields["boss-name"], boss.name ?? "용광로 짐승");
      const guidance = bossExposures[boss.exposure] || (boss.phase === "windup" && bossTells[boss.plan?.type]) || (game.hell && boss.throne && (game.enemies.some(enemy=>enemy.summoned && enemy.hp>0) ? "방패 연결 중 · 지원병을 먼저 처치" : "측면 봉쇄 · 공격을 피한 직후 공략"));
      const phase = bossPhases[boss.phase] ?? "";
      nodeText(fields["boss-phase"], (boss.enraged || boss.phase === 2 ? ["과열", phase] : [phase]).filter(Boolean).join(" · "));
      const bossHint = byId("boss-hint");
      visible(bossHint, Boolean(guidance));
      if (guidance) nodeText(bossHint, guidance);
      updateMeter("boss", boss.hp ?? boss.health, boss.maxHp ?? boss.hpMax ?? boss.maxHealth ?? 100);
    }
    const lesson = tutorialLines[game.training];
    if (game.training) {
      nodeText(fields["battle-zone"],"튜토리얼");
      nodeText(fields["wave-label"],"출격 준비");
    }
    visible(fields["battle-message"], Boolean(lesson));
    fields["state-copy"].classList.toggle("tutorial-copy", Boolean(game.training));
    if (lesson) {
      nodeText(fields["lesson-story"], lesson[0]);
      nodeText(fields["lesson-action"], lesson[1]);
    }

    if (name === "shop") {
      nodeText(fields["state-kicker"], "첫 교전 정리");
      nodeText(stateTitle, "안전 구간");
      nodeText(fields["state-copy"], "준비되면 다음 교전으로 넘어가세요.");
    }
    if (name === "shop" && game.training) {
      nodeText(stateTitle,"튜토리얼 웨이브 클리어");
      nodeText(fields["state-copy"],"잠깐 조용해졌다. 문 안쪽에서 다시 세 번의 노크가 들린다. G를 눌러 강화 카드를 여세요.");
      if (!stateActions.querySelector('[data-action="training-growth"]')) {
        stateActions.replaceChildren(makeButton("training-growth","강화 카드 열기 · G","primary"));
      }
    }
    if (name === "upgrade") {
      nodeText(fields["state-kicker"], `웨이브 ${wave}/${total} 완료`);
      setChoices(game.choices);
      visible(shopPanel,!game.training);
      if (!game.training) setShop(game);
      else nodeText(fields["state-copy"],"왕좌까지 버티려면 장비를 손봐야 한다. 강화 카드 한 장을 고르세요.");
    }
    if (name === "victory" || name === "defeat") {
      nodeText(fields["result-time"], time(elapsed));
      nodeText(fields["result-kills"], kills);
      nodeText(fields["result-gold"], gold);
      const score = scoreNumber(game.score);
      nodeText(fields["result-score"], formatScore(score));
      nodeText(fields["result-best"], formatScore(Math.max(bestScore, score)));
      const upgrades = Object.entries(game.ranks ?? {}).map(([id, rank]) => `${growthName.get(id)} ×${rank}`);
      const services = game.goldSpent
        ? ` · 정비 고철 ${game.goldSpent}${tuning ? ` · 튜닝 +${tuning}%` : ""}` : "";
      nodeText(fields["result-build"], `최종 Lv. ${level}${services} · ${upgrades.length ? upgrades.join(", ") : "강화 미선택"}`);
      nodeText(fields["state-copy"], name === "victory" ? captions.victory[2] : game.reason || captions.defeat[2]);
      if (game.training) {
        nodeText(stateTitle,"튜토리얼 완료");
        nodeText(fields["state-copy"],"리벳은 용접 자국에 손을 얹고 답을 두드렸다. “이번엔 같이 나가요.”");
        visible(byId("result-stats"),false);
        visible(fields["result-build"],false);
        const retry = stateActions.querySelector('[data-action="start"]');
        if (retry) nodeText(retry,"본편 시작");
      } else nodeText(fields["state-kicker"],`난이도 · ${game.difficulty?.label ?? "보통"}`);

    }
  }

  function screen(name) {
    const dialog = panels[name];
    if (!dialog || dialog.open) return;
    if (currentState === "playing") actions.pause?.();
    const openDialog = shell.querySelector("dialog[open]");
    if (openDialog) openDialog.close();
    visible(confirmation, false);
    dialog.showModal();
  }

  function toast(message) {
    const item = byId("toast");
    nodeText(item, message);
    visible(item, Boolean(message));
    window.clearTimeout(toastTimer);
    if (message) toastTimer = window.setTimeout(() => visible(item, false), 2500);
  }

  statePanel.addEventListener("keydown", event => {
    if (event.key !== "Tab" || !["upgrade", "shop"].includes(currentState)) return;
    const buttons = [...statePanel.querySelectorAll("button:not(:disabled)")];
    const first = buttons[0];
    const last = buttons.at(-1);
    if (!first) return;
    if (event.shiftKey && [first, stateTitle].includes(document.activeElement)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  shell.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    if (button.dataset.panel) {
      screen(button.dataset.panel);
      return;
    }
    const action = button.dataset.action;
    switch (action) {
      case "start": actions.start?.(); break;
      case "training": actions.training?.(); break;
      case "training-growth": actions.trainingGrowth?.(); break;
      case "resume": actions.resume?.(); break;
      case "pause": actions.pause?.(); break;
      case "menu": actions.menu?.(); break;
      case "choose": actions.choose?.(Number(button.dataset.index)); break;
      case "shop-buy": actions.buy?.(button.dataset.product); break;
      case "shop-leave": actions.leaveShop?.(); break;
      case "touch-swap": actions.swap?.(); focusArena(); break;
      case "skill": actions.skill?.(); focusArena(); break;
      case "touch-dash": actions.dash?.(); focusArena(); break;
      case "export-records": actions.exportRecords?.(); break;
      case "confirm-clear":
        visible(confirmation, true);
        confirmation.querySelector("[data-action='cancel-clear']").focus();
        break;
      case "cancel-clear":
        visible(confirmation, false);
        byId("clear-button").focus();
        break;
      case "clear-records":
        visible(confirmation, false);
        actions.clearRecords?.();
        panels.records.querySelector(".close-button").focus();
        break;
      case "close-panel": button.closest("dialog")?.close(); break;
      case "fullscreen":
        if (actions.toggleFullscreen) actions.toggleFullscreen();
        else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else shell.requestFullscreen?.().catch(() => {});
        focusArena();
        break;
      default: break;
    }
  });

  shell.addEventListener("input", event => {
    const input = event.target;
    if (!input.dataset.setting) return;
    const key = input.dataset.setting;
    const value = input.type === "checkbox" ? input.checked : Number(input.value);
    setSettings({ ...settingsState, [key]: value });
    actions.setSetting?.(key, value);
  });

  for (const dialog of Object.values(panels)) {
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
      visible(confirmation, false);
      if (currentState === "playing") focusArena();
      if (captions[currentState]) stateTitle.focus({ preventScroll: true });
    });
  }

  arena.addEventListener("pointerdown", event => {
    if (event.pointerType !== "touch" || touchActive) return;
    touchActive = true;
    showTouch();
  });

  function steer(event) {
    const rectangle = stick.getBoundingClientRect();
    const radius = Math.max(1, rectangle.width / 2);
    let dx = (event.clientX - rectangle.left - radius) / radius;
    let dz = (event.clientY - rectangle.top - radius) / radius;
    const distance = Math.max(1, Math.hypot(dx, dz));
    dx /= distance;
    dz /= distance;
    thumb.style.transform = `translate(${dx * radius * .65}px, ${dz * radius * .65}px)`;
    actions.move?.(dx, dz);
  }

  stick.addEventListener("pointerdown", event => {
    if (stickPointer !== null) return;
    event.preventDefault();
    stickPointer = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    steer(event);
  });
  stick.addEventListener("pointermove", event => {
    if (event.pointerId === stickPointer) steer(event);
  });
  function stopSteering(event) {
    if (event.pointerId !== stickPointer) return;
    stickPointer = null;
    thumb.style.transform = "";
    actions.move?.(0, 0);
  }
  function stopFiring(event) {
    if (event.pointerId !== firePointer) return;
    firePointer = null;
    actions.fire?.(false);
  }
  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    stick.addEventListener(eventName, stopSteering);
    fire.addEventListener(eventName, stopFiring);
  }
  fire.addEventListener("pointerdown", event => {
    if (firePointer !== null) return;
    event.preventDefault();
    firePointer = event.pointerId;
    fire.setPointerCapture(event.pointerId);
    actions.fire?.(true);
  });

  return { render, screen, toast };
}

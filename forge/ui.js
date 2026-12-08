const rageLines = {
  beast: ["화로를 더 열어라! 아직 배가 고프다!", "재가 될 때까지 쫓아가 주마!"],
  king: ["내 감방을 열고 다닌 게 너였구나. 마지막 열쇠는 여기 있다.", "왕좌가 녹아도 좋다. 저 문만은 닫아라!"],
};
const witnesses = { baker: "빵집 주인", carter: "수레꾼" };
const tutorialLines = {
  move: {
    speaker: "baker",
    line: "저 집, 밤새 불이 켜져 있었어. 리벳이 문턱에 앉아 있길래 빵을 놓고 왔는데, 아직도 그대로야.",
    action: "WASD 또는 방향키로 이동하세요.",
    touchAction: "왼쪽 이동 스틱을 밀어 연습장을 걸어 보세요.",
  },
  shoot: {
    speaker: "carter",
    line: "어젯밤 간수들이 내 수레를 세웠어. 밀가루 자루를 길에 내던지고 그 자리에 사람들을 태우더라고.",
    action: "미니건은 한 적에게 연사를 집중해요. J를 누르고 있으면 가까운 적을 5초간 자동조준해 쏩니다. 이후 5초 동안은 표적을 직접 좌클릭하세요.",
    touchAction: "사격 버튼을 길게 눌러 가까운 표적에 연사하세요. 자동조준 충전 중에는 표적을 직접 길게 눌러도 됩니다.",
  },
  swap: {
    speaker: "baker",
    line: "그래서 바퀴 자국이 온통 하얬구나. …그 수레에 리벳 아버지도 있었어?",
    action: "Q를 눌러 대포로 바꾸세요.",
    touchAction: "오른쪽의 Q 버튼을 눌러 대포로 바꾸세요.",
  },
  blast: {
    speaker: "carter",
    line: "얼굴은 못 봤어. 노란 목도리가 바퀴에 걸려서 빼 줬는데, 끝을 파란 실로 기웠더라.",
    action: "대포는 탄이 터진 자리에 모인 적을 함께 맞혀요. 가운데 표적을 겨냥해 쏘세요.",
    touchAction: "가운데 표적을 길게 눌러 대포 한 발로 모여 있는 적을 맞히세요.",
  },
  pulse: {
    speaker: "baker",
    line: "파란 실? 내 앞치마 기우고 남은 거야. 리벳이 아버지 목도리 꿰맨다고 한 뼘 얻어 갔거든.",
    action: "표적 바로 옆까지 다가가 E를 누르세요. 주변 적에게 피해를 주고 일반 적을 잠시 느리게 합니다.",
    touchAction: "이동 스틱으로 표적 옆까지 다가가 전격 버튼을 누르세요.",
  },
  dodge: {
    speaker: "carter",
    line: "쉿, 발소리. …소각로 승강기까지 따라갔어. 다시 올라왔을 땐 내 수레만 덩그러니 있더라고.",
    action: "붉은 선이 보이면 방향키와 Space로 옆으로 피하세요.",
    touchAction: "붉은 선이 보이면 이동 스틱을 옆으로 밀면서 회피 버튼을 누르세요.",
  },
};

import {growth, MAX_LEVEL} from "./growth.js";
import {FIELD_PATCH, quoteShop, weaponTuningPercent} from "./shop.js";
import {descentStage} from "./descent.js";
import {sceneCaption, RESCUE_SECONDS} from "./rescue-story.js";
const time = seconds => {
  const elapsed = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
};

const bound = (n, max = 100) => Math.max(0, Math.min(max, Number(n) || 0));

const captions = {
  paused: ["전투 중단", "일시정지", "계속하기를 누르면 전투로 돌아갑니다."],
  upgrade: ["전투 보상", "증강 선택", "S·A·B는 처음 고를 때의 추천 순서예요. 필요하면 고철로 먼저 정비하세요. 증강 하나를 고르면 포탈이 열려요."],
  shop: ["웨이브 완료", "정비소", "고철로 체력을 회복하거나 무기를 튜닝할 수 있습니다. 정비소마다 한 가지만 구매할 수 있습니다."],
  victory: ["아버지 구출", "철창 밖으로", "아버지가 리벳의 손을 잡았다. 위층에서는 먼저 풀려난 광부들이 승강기를 붙들고 있었다. “천천히 와요! 문 잡고 있을게요.” 두 사람은 함께 불빛 쪽으로 걸었다."],
  defeat: ["전투 종료", "성채에 쓰러졌다", "전투 기록을 남겼습니다. 다시 도전할 수 있습니다."],
};



const bossPhases = {
  windup: "공격 준비", charge: "돌진", attack: "공격 중", recover: "냉각 중",
  awaken:"각성 · 무적", rage: "과열", enraged: "과열",
};
const growthById = new Map(growth.map(item => [item.id, item]));
const bossTells = {
  ring: "용암 고리 · 안쪽으로 파고들어 핵을 노리세요",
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
  const rerollButton = byId("reroll-button");
  const rerollLabel = byId("reroll-label");
  const rerollNotice = byId("reroll-notice");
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
    "boss-phase", "battle-message", "lesson-story", "lesson-action", "story-panel", "story-speaker", "swap-label", "dash-label", "state-kicker", "state-copy",
    "result-time", "result-kills", "result-gold", "result-score", "result-best", "result-build",
    "records-best-score", "battle-zone", "battle-depth", "portal-destination", "sfx-label", "music-label",
    "scene-caption", "scene-speaker", "scene-line",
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

  const guide = byId("tier-groups");
  for (const tier of ["S", "A", "B"]) {
    const group = document.createElement("section");
    group.className = "tier-group";
    group.dataset.tier = tier;
    const heading = document.createElement("h3");
    const unit = document.createElement("small");
    unit.textContent = "급";
    heading.append(tier, unit);
    const list = document.createElement("ul");
    for (const card of growth.filter(card => card.tier === tier)) {
      const item = document.createElement("li");
      const name = document.createElement("b");
      name.textContent = card.name;
      const effect = document.createElement("p");
      effect.textContent = card.description;
      item.append(name, effect);
      list.append(item);
    }
    group.append(heading, list);
    guide.append(group);
  }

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
    visible(rerollButton, name === "upgrade");
    battle.classList.toggle("is-rescuing", name === "rescuing");
    showTouch();
    if (name !== "playing") resetTouch();

    stateActions.replaceChildren();
    visible(shopPanel, name === "upgrade");
    if (name !== "upgrade") currentShopKey = "";
    if (name !== "upgrade") {
      choices.replaceChildren();
      currentChoiceKey = "";
      delete rerollButton.dataset.state;
      nodeText(rerollNotice, "");
    }
    if (oldState === "title" && name !== "title") window.scrollTo(0, 0);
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
    const key = JSON.stringify(visibleChoices.map(item => [item?.id, item?.name, item?.tier, item?.rank, item?.description, item?.label, item?.title, item?.desc]));
    if (key === currentChoiceKey) return;
    currentChoiceKey = key;
    const buttons = visibleChoices.map((item, index) => {
      const button = makeButton("choose", "", "choice");
      button.dataset.index = String(index);
      const label = document.createElement("b");
      label.className = "choice-heading";
      label.textContent = item?.name ?? item?.title ?? item?.label ?? (typeof item === "string" ? item : "강화");
      if (item?.tier) {
        button.dataset.tier = item.tier;
        const badge = document.createElement("span");
        badge.className = "choice-tier";
        badge.textContent = `${item.tier}등급`;
        label.prepend(badge);
      }
      const shortcut = document.createElement("kbd");
      shortcut.textContent = String(index + 1);
      shortcut.setAttribute("aria-hidden", "true");
      button.setAttribute("aria-keyshortcuts", shortcut.textContent);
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

  function render(game = {}, settings = {}, records = [], storyOpen = false) {
    const rescuePlaying = game.state === "victory" && game.rescue && game.rescue.elapsed < RESCUE_SECONDS;
    const name = rescuePlaying ? "rescuing" : stateType(game.state ?? "title");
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
    const active = game.autoEndsAt - game.elapsed, wait = game.autoReadyAt - game.elapsed;
    nodeText(byId("auto-label"), active > 0 ? `자동조준 · ${Math.ceil(active)}초` : wait > 0 ? `충전 · ${Math.ceil(wait)}초` : "자동조준 준비");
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
    nodeText(fields["battle-zone"], game.training ? "대장간 연습장" : stage?.name ?? "소각로 입구");
    nodeText(fields["battle-depth"], game.training ? "성문 밖" : descentStage(wave).depth);
    const destination = game.portal && game.campaign?.[wave];
    visible(fields["portal-destination"], Boolean(destination));
    if (destination) nodeText(fields["portal-destination"], `다음 층 · ${descentStage(wave + 1).depth} · ${destination.name}`);
    battle.classList.toggle("is-descending", name === "playing" && wave > 1 && elapsed - game.waveStartedAt < .7);
    const dashCooldown = player.dashCooldown ?? player.dashCd ?? 0;
    const switchCooldown = player.switchCooldown ?? player.swapT ?? player.swapCd ?? player.switchCd ?? 0;
    nodeText(fields["dash-label"], dashCooldown > 0 ? `${dashCooldown.toFixed(1)}초` : "회피");
    nodeText(fields["swap-label"], switchCooldown > 0 ? "교체 중" : "교체");

    const boss = game.enemies?.find(enemy => (enemy.boss || enemy.type === "boss" || enemy.kind === "boss") && (enemy.hp ?? enemy.health ?? 0) > 0);
    visible(byId("boss-hud"), Boolean(boss));
    if (boss) {
      nodeText(fields["boss-name"], boss.name ?? "용광로 짐승");
      let guidance = bossExposures[boss.exposure] || (boss.phase === "windup" && bossTells[boss.plan?.type]);
      if (game.hell && boss.throne) {
        const allies = game.enemies.filter(enemy => enemy.summoned && enemy.hp > 0).length;
        if (boss.exposure === "flank") guidance = `측면 개방 · 옆이나 뒤에서 사격! ${boss.t.toFixed(1)}초`;
        else if (allies) guidance = `방패 연결 · 소환된 적 ${allies}마리부터 처치`;
        else if (boss.plan?.type === "charge") guidance = "돌진 경로 가까이에서 옆으로 회피";
        else if (boss.plan?.type === "slam") guidance = "내려찍기 · 거리를 벌리고 다음 소환에 대비";
        else guidance = "휩쓸기가 끝나면 측면 개방 · 미리 옆으로 이동";
      }
      if(boss.phase==="awaken") guidance="1초 무적 · 다음 공격을 피할 자리로 이동";
      else if (boss.phase==="windup" && bossTells[boss.plan?.type]) {
        const {type,followup}=boss.plan;
        guidance=bossTells[type];
        if (boss.throne && type==="ring") guidance="왕좌 붕괴 · 고리 안쪽 가장자리로!";
        else if (boss.throne && followup && type==="slam") guidance="중앙 폭발 · 지금 원 밖으로!";
        else if (boss.throne && followup && type==="sweep") guidance="마무리 휩쓸기 · 옆으로 돌아 측면 사격";
        else if (game.hell && !boss.throne && boss.rage===2 && type==="slam") guidance="내려찍기 · 원 밖으로, 다음 고리는 안쪽으로";
      }
      const regen=byId("boss-regen");
      visible(regen,Boolean(game.hell));
      byId("boss-hud").classList.toggle("awakening",boss.phase==="awaken");
      if(game.hell){
        const left=Math.max(0,Math.ceil(boss.healAt-game.elapsed-1e-8));
        nodeText(regen,boss.healUsed ? "재생 소진" : `체력 30% 재생까지 ${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}`);
        regen.classList.toggle("imminent",!boss.healUsed && left<=10);
      }
      const phase = bossPhases[boss.phase] ?? "";
      nodeText(fields["boss-phase"], (boss.enraged || boss.phase === 2 ? [boss.lastStand ? "최후의 반격" : `분노 ${boss.rage}단계`, phase] : [phase]).filter(Boolean).join(" · "));
      const bossHint = byId("boss-hint");
      visible(bossHint, Boolean(guidance));
      if (guidance) nodeText(bossHint, guidance);
      updateMeter("boss", boss.hp ?? boss.health, boss.maxHp ?? boss.hpMax ?? boss.maxHealth ?? 100);
    }
    const lesson = tutorialLines[game.training];
    const caption = sceneCaption(game);
    visible(fields["scene-caption"], Boolean(caption));
    battle.classList.toggle("has-scene-caption", Boolean(caption));
    if (caption) {
      nodeText(fields["scene-speaker"], caption[0]);
      nodeText(fields["scene-line"], caption[1]);
    }
    if (game.training) {
      nodeText(fields["wave-label"],"출격 준비");
    }
    visible(fields["story-panel"], Boolean(lesson) && storyOpen);
    const taunt = boss?.rage && game.elapsed - boss.rageAt < 3.5
      ? rageLines[boss.throne ? "king" : "beast"][boss.rage-1] : "";
    const lessonAction = touchControls.hidden ? lesson?.action : lesson?.touchAction;
    const cue = lessonAction || (game.portal
      ? (game.portal.armed === false ? "승강기에서 한 걸음 물러났다가 다시 들어오세요" : "승강기 포탈로 이동하세요")
      : game.elapsed < game.p.snaredUntil ? "잿불갈퀴에 붙잡혔다 · 대시로 이탈" : taunt);
    visible(fields["battle-message"], Boolean(cue) && !storyOpen && name === "playing");
    if (cue) nodeText(fields["lesson-action"], cue);
    fields["state-copy"].classList.toggle("tutorial-copy", Boolean(game.training));
    if (lesson) {
      const panel = fields["story-panel"];
      if (panel.dataset.speaker !== lesson.speaker) panel.dataset.speaker = lesson.speaker;
      nodeText(fields["story-speaker"], witnesses[lesson.speaker]);
      nodeText(fields["lesson-story"], lesson.line);
    }

    if (name === "shop") {
      nodeText(fields["state-kicker"], "첫 교전 정리");
      nodeText(stateTitle, "안전 구간");
      nodeText(fields["state-copy"], "준비되면 다음 교전으로 넘어가세요.");
    }
    if (name === "shop" && game.training) {
      nodeText(fields["state-kicker"],"출발 전 · 대장간");
      nodeText(stateTitle,"마지막 정비");
      nodeText(fields["state-copy"],"문밖의 말소리가 잦아들었다. 떠나기 전, 증강 카드를 열어 장비를 챙기세요.");
      if (!stateActions.querySelector('[data-action="training-growth"]')) {
        stateActions.replaceChildren(makeButton("training-growth","증강 카드 열기 · G","primary"));
      }
    }
    if (name === "upgrade") {
      nodeText(fields["state-kicker"], game.training ? "출발 전 · 대장간" : `웨이브 ${wave}/${total} 완료`);
      setChoices(game.choices);
      if (rerollButton.dataset.state !== game.rerollState) {
        rerollButton.dataset.state = game.rerollState;
        rerollButton.disabled = game.rerollState !== "ready";
        const used = game.rerollState === "used";
        nodeText(rerollLabel, used ? "리롤 사용 완료" : rerollButton.disabled ? "다른 후보 없음" : "무료 리롤 · 1회");
        if (used) {
          nodeText(rerollNotice, "증강 후보를 다시 뽑았습니다. 새 목록에서 한 장을 고르세요.");
          choices.querySelector("button")?.focus({preventScroll: true});
        }
      }
      visible(shopPanel,!game.training);
      if (!game.training) setShop(game);
      else nodeText(fields["state-copy"],"소각로에 가져갈 증강 한 장을 고르세요. 카드마다 추천 등급과 효과가 표시됩니다.");
    }
    if (name === "victory" || name === "defeat") {
      nodeText(fields["result-time"], time(elapsed));
      nodeText(fields["result-kills"], kills);
      nodeText(fields["result-gold"], gold);
      const score = scoreNumber(game.score);
      nodeText(fields["result-score"], formatScore(score));
      nodeText(fields["result-best"], formatScore(Math.max(bestScore, score)));
      const upgrades = Object.entries(game.ranks ?? {}).map(([id, rank]) => {
        const card = growthById.get(id);
        return card ? `${card.tier}등급 ${card.name} ×${rank}` : `${id} ×${rank}`;
      });
      const services = game.goldSpent
        ? ` · 정비 고철 ${game.goldSpent}${tuning ? ` · 튜닝 +${tuning}%` : ""}` : "";
      nodeText(fields["result-build"], `최종 Lv. ${level}${services} · ${upgrades.length ? upgrades.join(", ") : "증강 미선택"}`);
      nodeText(fields["state-copy"], name === "victory" ? captions.victory[2] : game.reason || captions.defeat[2]);
      if (game.training) {
        nodeText(fields["state-kicker"],"튜토리얼 완료");
        nodeText(stateTitle,"빵 두 개");
        nodeText(fields["state-copy"],"리벳이 빗장을 걷었다. “그 목도리, 제가 기웠어요.” 빵집 주인은 아무 말 없이 따뜻한 빵을 두 개 건넸다. 리벳은 둘 다 챙겨 소각로로 향했다.");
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
    const buttons = [...statePanel.querySelectorAll("button:not(:disabled)")].filter(button => button.getClientRects().length);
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
      case "reroll": actions.reroll?.(); break;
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

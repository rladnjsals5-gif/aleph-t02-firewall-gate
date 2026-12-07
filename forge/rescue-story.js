import {moveInArena, waypointInArena} from "./arena-layout.js";
import {PLAYER_RADIUS} from "./sim.js";

export const RESCUE_SECONDS = 4.6;
export const reunion = {
  father: {x:6.93, z:-8.57},
  rivet: {x:6.13, z:-7.87},
  focus: {x:6.65, y:1.16, z:-9.05},
};

const arrivals = [
  ["하역장 광부", "이쪽이야! 펌프 돌아가는 소리를 따라가. 아래에도 사람들이 갇혀 있어."],
  ["펌프 정비공", "여기 사람 있어요! 교대조가 전부 안에 갇혔어요. 제발, 이 문 좀 열어 줘요!"],
  ["용광로 광부", "난간 잡아! 바닥이 울리면 저 아래서 놈이 올라와."],
  ["철창 너머의 광부", "노란 목도리 한 분을 봤어. 우리 대신 왕좌 밑 독방으로 끌려갔어."],
  ["아버지", "리벳! 오른쪽이야. 철창 사이로 내 손 보이지?"],
];
const departures = {
  2: ["펌프 정비공", "열렸어! 먼저 내려가요. 여기 사람들은 내가 데리고 나갈게요."],
  4: ["철창 너머의 광부", "이제 다 나왔어. 어서 가 봐. 아버지가 기다리시잖아."],
};

export function sceneCaption(game) {
  if (game.training) return null;
  if (game.state === "victory" && game.rescue && game.rescue.elapsed < RESCUE_SECONDS) {
    return game.rescue.elapsed < 2.35
      ? ["아버지", "리벳… 네가 정말 왔구나."]
      : ["리벳", "아빠, 손 줘. 같이 나가자."];
  }
  if (game.state !== "playing") return null;
  if (game.portal) return game.elapsed - game.portal.openedAt < 5 ? departures[game.wave] : null;
  const age = game.elapsed - game.waveStartedAt;
  return age >= .65 && age < 7.4 ? arrivals[game.wave - 1] : null;
}

export function beginRescue(player) {
  const swapT = player.weapon === "cannon" ? player.swapMax : 0;
  return {elapsed:0, actor:{...player, nextWeapon:"mini", swapT, reunionReach:0, recoil:0, fireT:0, hitT:0,
    spin:0, dashT:0, invulnerable:0, moving:false, vx:0, vz:0}};
}

// The ending uses a separate visual actor so run time, score and combat position stay fixed.
export function advanceRescue(rescue, layout, seconds) {
  const previous = rescue.elapsed;
  rescue.elapsed = Math.min(RESCUE_SECONDS, previous + seconds);
  const actor = rescue.actor;
  actor.swapT = Math.max(0, actor.swapT - seconds);
  if (!actor.swapT) actor.weapon = "mini";
  let travel = 6.3 * Math.max(0, rescue.elapsed - Math.max(previous, .22));
  actor.moving = false;
  for (let i=0; i<4 && travel>.001; i++) {
    const dx = reunion.rivet.x - actor.x, dz = reunion.rivet.z - actor.z;
    if (Math.hypot(dx,dz) < .025) {
      actor.angle = Math.atan2(reunion.father.x-actor.x, reunion.father.z-actor.z) - .62;
      break;
    }
    const next = waypointInArena(layout,actor,reunion.rivet,PLAYER_RADIUS);
    const x = next.x-actor.x, z = next.z-actor.z, length = Math.hypot(x,z);
    if (length < .001) break;
    const step = Math.min(travel,length);
    const position = moveInArena(layout,actor,{x:actor.x+x*step/length,z:actor.z+z*step/length},PLAYER_RADIUS);
    Object.assign(actor,position);
    actor.angle = Math.atan2(x,z);
    actor.moving = true;
    travel -= step;
  }
  const distance = Math.hypot(actor.x-reunion.rivet.x,actor.z-reunion.rivet.z);
  if (distance < .50 && rescue.elapsed > 2.35) actor.reunionReach = Math.min(1,actor.reunionReach + 2.8*seconds);
}

export function rescueCameraMix(elapsed, reducedMotion) {
  if (reducedMotion) return 1;
  const t = Math.max(0,Math.min(1,(elapsed-.15)/2.15));
  return t*t*(3-2*t);
}

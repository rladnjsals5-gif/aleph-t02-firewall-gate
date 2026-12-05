export const FIELD_PATCH = 8;

const REPAIR_COST = 24;
const REPAIR_AMOUNT = 36;
const TUNE_COST = 36;
const TUNE_MAX = 2;
const TUNE_BONUS = 10;

export const weaponTuningPercent = step => (step ?? 0) * TUNE_BONUS;
export const weaponTuningMultiplier = step => 1 + weaponTuningPercent(step) / 100;

export function quoteShop(game) {
  const { p, gold, shopPurchase, weaponTuning = 0 } = game;
  const repairAmount = Math.min(game.difficulty?.repair ?? REPAIR_AMOUNT, Math.max(0, p.maxHp - p.hp - (game.difficulty?.patch ?? FIELD_PATCH)));
  const options = [
    {
      id: "repair", name: "현장 수리", cost: REPAIR_COST, amount: repairAmount,
      description: `체력 ${Math.ceil(p.hp)} → ${Math.ceil(p.hp + repairAmount)}`,
      unavailable: repairAmount === 0
        ? "출발 전 기본 수리로 체력이 가득 찹니다."
        : "",
    },
    {
      id: "tune", name: "무기 튜닝", cost: TUNE_COST, amount: TUNE_BONUS,
      description: `사격 피해 +${weaponTuningPercent(weaponTuning)}% → +${weaponTuningPercent(weaponTuning + 1)}%`,
      unavailable: weaponTuning >= TUNE_MAX ? "이미 최고 단계입니다." : "",
    },
  ];
  return options.map(option => ({
    ...option,
    unavailable: shopPurchase ? "이번 정비소 이용 완료"
      : option.unavailable || (gold < option.cost ? `고철 ${option.cost - gold} 부족` : ""),
  }));
}

export function purchaseShop(game, id) {
  if (game.state !== "upgrade") return false;
  const item = quoteShop(game).find(option => option.id === id);
  if (!item || item.unavailable) return false;

  game.gold -= item.cost;
  game.goldSpent = (game.goldSpent ?? 0) + item.cost;
  if (id === "repair") game.p.hp += item.amount;
  if (id === "tune") game.weaponTuning = (game.weaponTuning ?? 0) + 1;
  game.shopPurchase = id;
  return true;
}

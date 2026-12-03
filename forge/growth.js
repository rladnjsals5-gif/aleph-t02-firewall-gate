export const MAX_LEVEL = 20;
export const xpFor = level => level < MAX_LEVEL ? 12 + 2 * (level - 1) : 0;

export const growth = [
  ["bullet","강화 탄환","모든 사격 피해 +15%",3],
  ["spin","고속 윤활","미니건 발사 간격 −15%",3],
  ["pierce","관통 탄환","미니건 탄환이 적 한 마리를 더 관통",2],
  ["crit","치명적 사격","치명타 확률 +10%p, 치명타 피해 1.6배",3],
  ["shell","파열 탄두","대포 폭발 범위 +25%",2],
  ["armor","강화 장갑","받는 피해 −10%",3],
  ["life","생명력 강화","최대 및 현재 체력 +20",3],
  ["repair","응급 정비","즉시 12 회복, 이후 레벨업마다 12 회복",3],
  ["shield","긴급 보호막","체력 30% 이하에서 12초마다 피해 20 흡수",1],
  ["recycle","재활용 장치","처치 시 등급당 25% 확률로 체력 8 회복",3],
  ["step","경량 관절","기본 이동 속도 +10%",3],
  ["dash","고속 추진","회피 대기 시간 −15%",3],
  ["chain","연쇄 폭발","대포 폭발 바깥의 가까운 적 하나에 추가 피해",2],
  ["volt","전기 과부하","매 6번째 미니건 탄환에 추가 전격 피해",2],
  ["cool","긴급 냉각","E/R 전격 방출 대기 시간 −20%",2],
].map(([id,name,description,cap])=>({id,name,description,cap}));

export const growthName = new Map(growth.map(card=>[card.id,card.name]));

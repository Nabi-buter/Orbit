// =============================================================================
// 전적 (이 기기에 저장)
// -----------------------------------------------------------------------------
// AI 대전 · 온라인 대전마다 내 무기별 승 · 패 · 무, 그리고 지금까지 최고 콤보(연속 적중).
// 훈련장은 기록하지 않는다.
// =============================================================================

const STORE = 'orbit.records';

function load() {
  try {
    const r = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (r && typeof r === 'object' && r.pve && r.online) return r;
  } catch { /* 저장소 없음 → 새로 */ }
  return { pve: {}, online: {}, bestCombo: 0 };
}

export const RECORDS = load();

/** 무기 하나의 전적 { w, l, d } (없으면 0) */
export function recordOf(mode, weaponId) {
  return RECORDS[mode]?.[weaponId] ?? { w: 0, l: 0, d: 0 };
}

/**
 * 경기 결과 기록
 * @param mode 'pve' | 'online'
 * @param result 'w' | 'l' | 'd'
 * @param combo 이번 경기 내 최고 콤보
 * @returns {{ entry, newBest: boolean }}
 */
export function addResult(mode, weaponId, result, combo = 0) {
  if (!RECORDS[mode]) return { entry: recordOf(mode, weaponId), newBest: false };
  const e = { ...recordOf(mode, weaponId) };
  e[result] = (e[result] ?? 0) + 1;
  RECORDS[mode][weaponId] = e;
  const newBest = combo > (RECORDS.bestCombo ?? 0) && combo >= 3;
  if (combo > (RECORDS.bestCombo ?? 0)) RECORDS.bestCombo = combo;
  try { localStorage.setItem(STORE, JSON.stringify(RECORDS)); } catch { /* 이번 접속에만 */ }
  return { entry: e, newBest };
}

/** "3승 2패" (무승부가 있으면 "· 1무") */
export function recordText(e) {
  return `${e.w}승 ${e.l}패${e.d ? ` · ${e.d}무` : ''}`;
}

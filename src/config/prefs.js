// =============================================================================
// 이 기기에 저장되는 환경 설정 (소리 크기 · 화면 흔들림)
// -----------------------------------------------------------------------------
// 음악·효과음 크기는 0~4 다섯 단계 (0 = 끔). 키 배치는 controls.js, 화면 버튼은 touch.js 에서 따로 저장한다.
// =============================================================================

const STORE = 'orbit.prefs';
export const DEFAULT_PREFS = Object.freeze({ music: 2, sfx: 3, shake: true });
export const VOLUME_STEPS = 4;

function load() {
  try {
    const p = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (p && typeof p === 'object') {
      const v = (x, d) => (Number.isInteger(x) && x >= 0 && x <= VOLUME_STEPS ? x : d);
      return { music: v(p.music, DEFAULT_PREFS.music), sfx: v(p.sfx, DEFAULT_PREFS.sfx), shake: typeof p.shake === 'boolean' ? p.shake : DEFAULT_PREFS.shake };
    }
  } catch { /* 저장소 없음 → 기본값 */ }
  return { ...DEFAULT_PREFS };
}

/** 지금 설정 (같은 객체를 고쳐 쓴다) */
export const PREFS = load();
const listeners = new Set();

export function setPref(key, value) {
  PREFS[key] = value;
  try { localStorage.setItem(STORE, JSON.stringify(PREFS)); } catch { /* 이번 접속에만 */ }
  for (const fn of listeners) fn(PREFS);
}
export function resetPrefs() {
  for (const [k, v] of Object.entries(DEFAULT_PREFS)) PREFS[k] = v;
  try { localStorage.removeItem(STORE); } catch { /* ignore */ }
  for (const fn of listeners) fn(PREFS);
}
export function isDefaultPrefs() { return Object.entries(DEFAULT_PREFS).every(([k, v]) => PREFS[k] === v); }
/** 설정이 바뀔 때마다 (소리 크기 반영 등) */
export function onPrefs(fn) { listeners.add(fn); fn(PREFS); return () => listeners.delete(fn); }

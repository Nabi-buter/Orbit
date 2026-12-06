import test from 'node:test';
import assert from 'node:assert/strict';
import { PREFS, DEFAULT_PREFS, setPref, resetPrefs, isDefaultPrefs, onPrefs } from '../src/config/prefs.js';
import { addResult, recordOf, recordText, RECORDS } from '../src/config/records.js';
import { THEMES } from '../src/render/music.js';
import { BACKGROUNDS } from '../src/render/backgrounds.js';

test('환경 설정: 소리 크기 · 화면 흔들림 바꾸기와 기본값', () => {
  resetPrefs();
  assert.ok(isDefaultPrefs());
  let seen = null;
  const off = onPrefs((p) => { seen = { ...p }; });
  setPref('music', 0);
  setPref('shake', false);
  assert.equal(PREFS.music, 0); assert.equal(seen.shake, false);
  assert.ok(!isDefaultPrefs());
  resetPrefs();
  assert.deepEqual({ ...PREFS }, { ...DEFAULT_PREFS });
  off();
});

test('전적: 무기별 승 · 패 · 무, 최고 콤보 갱신', () => {
  const before = recordOf('pve', 'rapier');
  addResult('pve', 'rapier', 'w', 2);
  addResult('pve', 'rapier', 'l', 0);
  const r = addResult('pve', 'rapier', 'w', 99);
  assert.equal(r.entry.w, before.w + 2); assert.equal(r.entry.l, before.l + 1);
  assert.ok(r.newBest); assert.equal(RECORDS.bestCombo, 99);
  assert.equal(addResult('pve', 'rapier', 'd', 5).newBest, false, '최고 기록보다 낮으면 갱신 아님');
  assert.equal(recordText({ w: 3, l: 2, d: 0 }), '3승 2패');
  assert.equal(recordText({ w: 1, l: 0, d: 1 }), '1승 0패 · 1무');
});

test('배경마다 음악이 있다', () => {
  for (const b of BACKGROUNDS) assert.ok(THEMES[b.id], b.id);
  assert.ok(THEMES.menu);
});

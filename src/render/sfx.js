// =============================================================================
// 간단한 합성 효과음 (WebAudio, 외부 파일 없음). M 키로 음소거.
// =============================================================================

import { PREFS, VOLUME_STEPS, onPrefs } from '../config/prefs.js';

let ctx = null;
let buses = null; // { sfx, music } 소리 크기 조절용 (설정 화면)
export const sfx = { muted: false };

/** 설정 단계(0~4) → 실제 크기 (귀에 고르게 들리도록 제곱) */
const level = (step) => (step / VOLUME_STEPS) ** 2;
function applyVolumes() {
  if (!buses) return;
  const t = ctx.currentTime;
  buses.sfx.gain.setTargetAtTime(sfx.muted ? 0 : level(PREFS.sfx) * 1.2, t, 0.02);
  buses.music.gain.setTargetAtTime(sfx.muted ? 0 : level(PREFS.music) * 0.55, t, 0.05);
}
onPrefs(applyVolumes);
/** M 키: 음악·효과음 모두 끄기/켜기 */
export function toggleMute() { sfx.muted = !sfx.muted; applyVolumes(); return sfx.muted; }

/** 공용 오디오 (효과음 · 음악이 같은 AudioContext 를 쓴다). 브라우저가 막으면 null */
export function audio() {
  if (!ctx) {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    ctx = new AC();
    buses = { sfx: ctx.createGain(), music: ctx.createGain() };
    buses.sfx.connect(ctx.destination);
    buses.music.connect(ctx.destination);
    applyVolumes();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return { ctx, ...buses };
}
function ac() { return audio()?.ctx ?? null; }

function tone({ freq = 440, to = freq, dur = 0.1, type = 'square', vol = 0.12, noise = false }) {
  if (sfx.muted || PREFS.sfx === 0) return;
  const a = ac();
  if (!a) return;
  const t = a.currentTime;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(buses.sfx);
  if (noise) {
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = freq;
    src.connect(f); f.connect(g); src.start(t);
  } else {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    o.connect(g); o.start(t); o.stop(t + dur);
  }
}

export function playEvent(type, kind) {
  switch (type) {
    case 'hit':
      tone({ freq: kind === 'heavy' ? 900 : 1800, dur: kind === 'heavy' ? 0.16 : 0.08, noise: true, vol: 0.22 });
      tone({ freq: kind === 'heavy' ? 140 : 220, to: 60, dur: 0.12, type: 'sine', vol: 0.2 });
      break;
    case 'parry':
      tone({ freq: 1200, to: 900, dur: 0.09, type: 'triangle', vol: 0.12 });
      break;
    case 'overtime': // 연장전 경고음
      tone({ freq: 440, dur: 0.18, type: 'square', vol: 0.1 });
      tone({ freq: 330, dur: 0.3, type: 'square', vol: 0.08 });
      break;
    case 'perfect':
      tone({ freq: 1568, dur: 0.25, type: 'triangle', vol: 0.14 });
      tone({ freq: 2349, dur: 0.35, type: 'sine', vol: 0.1 });
      break;
    case 'guardBreak':
      tone({ freq: 3000, dur: 0.35, noise: true, vol: 0.25 });
      tone({ freq: 300, to: 80, dur: 0.3, type: 'sawtooth', vol: 0.12 });
      break;
    case 'special':
      tone({ freq: 600, dur: 0.3, noise: true, vol: 0.3 });
      tone({ freq: 120, to: 40, dur: 0.3, type: 'sine', vol: 0.3 });
      break;
    case 'armored':
      tone({ freq: 400, to: 300, dur: 0.1, type: 'square', vol: 0.06 });
      break;
    case 'ult':
      tone({ freq: 200, to: 800, dur: 0.3, type: 'sawtooth', vol: 0.1 });
      break;
    case 'ko':
      tone({ freq: 400, to: 60, dur: 0.6, type: 'sawtooth', vol: 0.14 });
      break;
    case 'dash':
      tone({ freq: 2500, dur: 0.07, noise: true, vol: 0.05 });
      break;
    case 'tick':
      tone({ freq: 660, dur: 0.06, type: 'square', vol: 0.05 });
      break;
    case 'ultReady': // 궁극기 게이지 가득
      tone({ freq: 784, dur: 0.12, type: 'triangle', vol: 0.08 });
      tone({ freq: 1175, dur: 0.22, type: 'triangle', vol: 0.07 });
      break;
    case 'fight':
      tone({ freq: 523, to: 1046, dur: 0.25, type: 'square', vol: 0.08 });
      break;
    default:
      break;
  }
}

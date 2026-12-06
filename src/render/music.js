// =============================================================================
// 배경 음악 (WebAudio 로 그때그때 합성 — 음악 파일 없음)
// -----------------------------------------------------------------------------
// 장면마다 곡이 다르다: 메뉴 · 경기장 5곳(훈련 시설 · 도장 · 밤 옥상 · 노을 투기장 · 대나무 숲).
// 곡 = 조(으뜸음) · 음계 · 화음 진행 4마디 · 빠르기 · 악기 소리 · 드럼 무늬. 선율은 곡마다 정해진 씨앗으로 만들어
// 매번 같은 곡이 반복된다(4마디 × 2 = 8마디 고리, 두 번째 4마디는 선율이 한 옥타브 위로).
// 박자는 오디오 시계로 미리 예약한다(25ms 마다 0.12초 앞까지) → 화면이 바빠도 박자가 흔들리지 않음.
// 연장전에는 빨라지고, 일시정지 중에는 작아진다. 소리 크기는 설정(음악) · M 키 음소거를 따른다.
// =============================================================================

import { audio } from './sfx.js';

const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  penta: [0, 3, 5, 7, 10],        // 단조 오음음계 (도장 · 숲)
  harmonic: [0, 2, 3, 5, 7, 8, 11],
};

/**
 * 곡 정의
 * root: 으뜸음(MIDI) · scale · prog: 마디별 화음의 음계 도수(0부터) · bpm
 * lead/bass: 파형 · leadVol · density: 선율 음표 밀도 · drums: 'drive' | 'march' | 'soft' | 'none' · arp: 화음 펼침
 */
export const THEMES = {
  menu: { root: 57, scale: 'dorian', prog: [0, 5, 3, 4], bpm: 92, lead: 'triangle', bass: 'triangle', leadVol: 0.07, density: 0.32, drums: 'soft', arp: true, seed: 3 },
  range: { root: 52, scale: 'minor', prog: [0, 5, 2, 6], bpm: 138, lead: 'square', bass: 'sawtooth', leadVol: 0.05, density: 0.45, drums: 'drive', arp: true, seed: 11 },
  dojo: { root: 50, scale: 'penta', prog: [0, 3, 2, 4], bpm: 112, lead: 'triangle', bass: 'triangle', leadVol: 0.08, density: 0.38, drums: 'soft', arp: false, seed: 23 },
  rooftop: { root: 49, scale: 'minor', prog: [0, 5, 3, 6], bpm: 124, lead: 'sawtooth', bass: 'square', leadVol: 0.04, density: 0.4, drums: 'drive', arp: true, seed: 37 },
  arena: { root: 53, scale: 'harmonic', prog: [0, 3, 4, 0], bpm: 120, lead: 'square', bass: 'triangle', leadVol: 0.05, density: 0.42, drums: 'march', arp: false, seed: 41 },
  forest: { root: 55, scale: 'penta', prog: [0, 4, 3, 1], bpm: 100, lead: 'triangle', bass: 'sine', leadVol: 0.08, density: 0.3, drums: 'soft', arp: true, seed: 59 },
};

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** 곡의 음표 목록 미리 만들기: 마디 4개 × 16칸 → { lead[step], bass[step], arp[step] } (MIDI 번호 또는 null) */
function compose(t) {
  const sc = SCALES[t.scale];
  const r = rng(t.seed);
  const deg = (d, oct = 0) => t.root + sc[((d % sc.length) + sc.length) % sc.length] + 12 * (Math.floor(d / sc.length) + oct);
  const lead = [], bass = [], arp = [];
  let last = 4;
  for (let bar = 0; bar < 4; bar++) {
    const c = t.prog[bar];
    const chord = [c, c + 2, c + 4];
    for (let st = 0; st < 16; st++) {
      // 베이스: 8분음표, 마디 끝은 다음 화음으로 이끄는 음
      bass.push(st % 2 === 0 ? (st === 14 ? deg(t.prog[(bar + 1) % 4], -1) : deg(c, st % 8 === 4 ? 0 : -1)) : null);
      // 펼침화음: 16분음표로 화음 세 음을 오르내림
      arp.push(t.arp ? deg(chord[[0, 1, 2, 1][st % 4]], 1) : null);
      // 선율: 강박엔 화음 음, 그 밖엔 가까운 음계 음으로 걸음 (큰 도약 줄이기)
      const strong = st % 4 === 0;
      if (r() < (strong ? t.density + 0.3 : t.density * 0.6)) {
        const target = strong ? chord[Math.floor(r() * 3)] + 7 : last + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2));
        last = Math.max(4, Math.min(16, target));
        lead.push(deg(last, 0));
      } else lead.push(null);
    }
  }
  return { lead, bass, arp };
}

let noiseBuf = null;
function noise(ctx) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

class Music {
  constructor() {
    this.theme = null;
    this.score = null;
    this.step = 0;
    this.next = 0;
    this.timer = null;
    this.speed = 1;     // 연장전에 빨라짐
    this.duckGain = null;
  }

  /** 곡 바꾸기 (같은 곡이면 그대로 이어서) */
  play(id) {
    if (!THEMES[id]) id = 'menu';
    if (this.theme === id && this.timer) return;
    const a = audio();
    if (!a) return;
    if (!this.duckGain) { this.duckGain = a.ctx.createGain(); this.duckGain.connect(a.music); }
    this.theme = id;
    this.score = compose(THEMES[id]);
    this.step = 0;
    this.speed = 1;
    this.next = a.ctx.currentTime + 0.08;
    if (!this.timer) this.timer = setInterval(() => this.tick(), 25);
  }

  stop() { clearInterval(this.timer); this.timer = null; this.theme = null; }

  /** 연장전: 빨라짐 */
  setIntense(on) { this.speed = on ? 1.18 : 1; }

  /** 일시정지·메뉴 위: 작게 */
  duck(on) {
    const a = audio();
    if (!a || !this.duckGain) return;
    this.duckGain.gain.setTargetAtTime(on ? 0.35 : 1, a.ctx.currentTime, 0.08);
  }

  tick() {
    const a = audio();
    if (!a || !this.score) return;
    const { ctx } = a;
    if (ctx.state !== 'running') { this.next = ctx.currentTime + 0.05; return; } // 첫 입력 전(자동 재생 막힘)
    const t = THEMES[this.theme];
    const sixteenth = 60 / (t.bpm * this.speed) / 4;
    while (this.next < ctx.currentTime + 0.12) {
      this.playStep(ctx, t, this.step, this.next, sixteenth);
      this.step = (this.step + 1) % 128; // 8마디 (두 번째 4마디는 선율 한 옥타브 위)
      this.next += sixteenth;
    }
  }

  playStep(ctx, t, step, when, len) {
    const i = step % 64, second = step >= 64;
    const s = this.score;
    if (s.bass[i] != null) this.voice(ctx, midi(s.bass[i]), when, len * 1.8, t.bass, 0.07);
    if (s.arp[i] != null) this.voice(ctx, midi(s.arp[i]), when, len * 0.8, 'square', 0.018);
    if (s.lead[i] != null) this.voice(ctx, midi(s.lead[i] + (second ? 12 : 0)), when, len * 1.7, t.lead, t.leadVol);
    this.drums(ctx, t, i % 16, when);
  }

  voice(ctx, freq, when, dur, type, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(this.duckGain);
    o.start(when); o.stop(when + dur + 0.02);
  }

  hit(ctx, when, { freq = 0, to = 0, dur = 0.1, vol = 0.1, hp = 0 }) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    g.connect(this.duckGain);
    if (freq) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, when);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, to || freq), when + dur);
      o.connect(g); o.start(when); o.stop(when + dur + 0.02);
    } else {
      const n = ctx.createBufferSource(); n.buffer = noise(ctx);
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
      n.connect(f); f.connect(g); n.start(when); n.stop(when + dur + 0.02);
    }
  }

  drums(ctx, t, st, when) {
    const fast = this.speed > 1;
    switch (t.drums) {
      case 'drive':
        if (st % 4 === 0) this.hit(ctx, when, { freq: 140, to: 40, dur: 0.18, vol: 0.32 });
        if (st === 4 || st === 12) this.hit(ctx, when, { dur: 0.12, vol: 0.12, hp: 1500 });
        if (st % 2 === 0 || fast) this.hit(ctx, when, { dur: 0.03, vol: 0.035, hp: 7000 });
        break;
      case 'march':
        if (st === 0 || st === 8 || st === 10) this.hit(ctx, when, { freq: 110, to: 45, dur: 0.22, vol: 0.32 });
        if (st === 4 || st === 12 || (st === 14 && fast)) this.hit(ctx, when, { dur: 0.1, vol: 0.13, hp: 1200 });
        if (st % 4 === 2) this.hit(ctx, when, { dur: 0.03, vol: 0.03, hp: 6000 });
        break;
      case 'soft':
        if (st === 0 || (st === 10 && t.bpm > 100)) this.hit(ctx, when, { freq: 120, to: 50, dur: 0.16, vol: 0.2 });
        if (st === 8) this.hit(ctx, when, { dur: 0.08, vol: 0.05, hp: 2500 });
        if (st % 4 === 2 || (fast && st % 2 === 0)) this.hit(ctx, when, { dur: 0.025, vol: 0.022, hp: 8000 });
        break;
      default: break;
    }
  }
}

export const music = new Music();

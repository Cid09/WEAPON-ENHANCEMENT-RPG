// Weapon Evolution RPG — audio manager (v1.0)
// BGM / SFX are original synthesized files in ./audio (see tools/synth_audio.py).
// Web Audio API only: no external libraries. The context is created on the first
// user gesture (browser autoplay policy), so calls before that are remembered, not lost.

const PREF_KEY = 'weapon-evolution-rpg-audio-v1';
const BASE = 'audio/';

const BGM_FILES = {
  title: 'bgm/title.mp3',
  field: 'bgm/field.mp3',
  boss: 'bgm/boss.mp3',
  dungeon: 'bgm/dungeon.mp3',
  town: 'bgm/town.mp3',
  crystal: 'bgm/crystal.mp3',
  ruins: 'bgm/ruins.mp3',
  snow: 'bgm/snow.mp3',
  volcano: 'bgm/volcano.mp3',
  desert: 'bgm/desert.mp3',
  swamp: 'bgm/swamp.mp3',
  temple: 'bgm/temple.mp3',
  sky: 'bgm/sky.mp3',
  abyss: 'bgm/abyss.mp3'
};
// Per-track trim so every loop sits at a similar perceived loudness.
const BGM_TRIM = { title: 0.9, field: 0.85, boss: 0.68, dungeon: 0.85, town: 0.85, crystal: 0.8, ruins: 0.85, snow: 0.85, volcano: 0.72, desert: 0.82, swamp: 0.82, temple: 0.82, sky: 0.82, abyss: 0.78 };

const SFX_NAMES = [
  'swing1', 'swing2', 'swing3', 'hit', 'hit_heavy', 'slash_hit', 'enemy_die', 'player_hurt', 'boss_slam', 'player_down',
  'dodge', 'step', 'gather', 'chest', 'coin', 'buy', 'ui_click', 'panel_open', 'panel_close', 'error', 'equip',
  'enhance_start', 'enhance_success', 'enhance_fail', 'protect', 'evolution', 'evolution_final', 'victory', 'sword_get',
  'boss_appear', 'portal', 'wave_clear', 'dungeon_clear', 'merchant', 'craft', 'enchant', 'dismantle', 'heal', 'combo',
  'skill0', 'skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'skill6', 'skill7', 'skill8', 'skill9',
  'levelup', 'quest', 'achieve', 'shoot', 'warn', 'crit', 'zone', 'phase', 'summon'
];
// Relative loudness per effect (frequent sounds are kept low so they never get tiring).
const SFX_MIX = { step: 0.35, ui_click: 0.5, panel_close: 0.6, hit: 0.85, swing1: 0.7, swing2: 0.7, swing3: 0.7, player_hurt: 0.9, enemy_die: 0.8, shoot: 0.6, crit: 0.85, zone: 0.7 };
// Minimum gap (ms) between two plays of the same effect.
const SFX_GAP = { step: 90, hit: 55, hit_heavy: 55, slash_hit: 55, ui_click: 40, player_hurt: 140, error: 220, swing1: 70, swing2: 70, swing3: 70, enemy_die: 70, shoot: 80, crit: 60, warn: 300, zone: 800 };
const MAX_VOICES = 28;

function loadPrefs() {
  const d = { muted: false, bgm: 0.5, sfx: 0.8 };
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) || 'null');
    if (p && typeof p === 'object') {
      if (typeof p.muted === 'boolean') d.muted = p.muted;
      if (Number.isFinite(p.bgm)) d.bgm = Math.min(1, Math.max(0, p.bgm));
      if (Number.isFinite(p.sfx)) d.sfx = Math.min(1, Math.max(0, p.sfx));
    }
  } catch {}
  return d;
}

class GameAudio {
  constructor() {
    this.prefs = loadPrefs();
    this.ctx = null;
    this.buffers = new Map();   // 'bgm/field' | 'sfx/hit' -> AudioBuffer
    this.loading = new Map();   // key -> Promise<AudioBuffer|null>
    this.bgmCur = null;         // { name, src, gain }
    this.bgmWant = null;
    this.bgmToken = 0;
    this.lastPlay = new Map();
    this.voices = 0;
    this.duckFactor = 1;
    this._warmed = false;
  }

  get muted() { return this.prefs.muted; }

  savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(this.prefs)); } catch {} }

  /** Create / resume the context. Must be called from a user-gesture handler at least once. */
  unlock() {
    try {
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        this.ctx = new C({ latencyHint: 'interactive' });
        const ctx = this.ctx;
        this.master = ctx.createGain();
        this.comp = ctx.createDynamicsCompressor();
        this.comp.threshold.value = -14; this.comp.knee.value = 18; this.comp.ratio.value = 3;
        this.comp.attack.value = 0.004; this.comp.release.value = 0.25;
        this.bgmBus = ctx.createGain();
        this.sfxBus = ctx.createGain();
        this.bgmBus.connect(this.master);
        this.sfxBus.connect(this.master);
        this.master.connect(this.comp);
        this.comp.connect(ctx.destination);
        this.master.gain.value = this.prefs.muted ? 0 : 1;
        this.bgmBus.gain.value = this.prefs.bgm * this.duckFactor;
        this.sfxBus.gain.value = this.prefs.sfx;
        ctx.addEventListener?.('statechange', () => { /* iOS may interrupt; next gesture resumes */ });
      }
      if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {});
      if (!this._warmed) {
        this._warmed = true;
        // Silent blip: fully unlocks audio on iOS Safari.
        const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource();
        s.buffer = b; s.connect(this.ctx.destination); s.start(0);
        this._preload();
        if (this.bgmWant) this.playBgm(this.bgmWant);
      }
    } catch {}
  }

  _decode(ab) {
    return new Promise((res, rej) => {
      try { const p = this.ctx.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); } catch (e) { rej(e); }
    });
  }

  _load(key) {
    if (this.buffers.has(key)) return Promise.resolve(this.buffers.get(key));
    if (this.loading.has(key)) return this.loading.get(key);
    if (!this.ctx) return Promise.resolve(null);
    const [kind, name] = key.split('/');
    const file = kind === 'bgm' ? BGM_FILES[name] : `sfx/${name}.mp3`;
    const p = fetch(BASE + file)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => this._decode(ab))
      .then(buf => { this.buffers.set(key, buf); this.loading.delete(key); return buf; })
      .catch(() => { this.loading.delete(key); return null; });
    this.loading.set(key, p);
    return p;
  }

  _preload() {
    // Core combat/UI effects first, rest of the effects and the other BGM tracks afterwards.
    const first = ['swing1', 'swing2', 'swing3', 'hit', 'enemy_die', 'step', 'ui_click', 'player_hurt', 'dodge', 'panel_open'];
    first.forEach(n => this._load('sfx/' + n));
    const want = this.bgmWant || 'title';
    this._load('bgm/' + want);
    const rest = () => {
      SFX_NAMES.forEach(n => this._load('sfx/' + n));
      Object.keys(BGM_FILES).forEach(n => this._load('bgm/' + n));
    };
    setTimeout(rest, 1500);
  }

  sfx(name, opts = {}) {
    const ctx = this.ctx;
    if (!ctx || this.prefs.muted || !this._warmed) return;
    const now = performance.now();
    const gap = SFX_GAP[name] ?? 0;
    if (gap && now - (this.lastPlay.get(name) || 0) < gap) return;
    const buf = this.buffers.get('sfx/' + name);
    if (!buf) { this._load('sfx/' + name); return; }
    if (this.voices >= MAX_VOICES) return;
    this.lastPlay.set(name, now);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    let rate = opts.rate || 1;
    if (opts.vary) rate *= 1 + (Math.random() - 0.5) * opts.vary;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = (opts.vol ?? 1) * (SFX_MIX[name] ?? 1);
    src.connect(g); g.connect(this.sfxBus);
    this.voices++;
    src.onended = () => { this.voices = Math.max(0, this.voices - 1); try { g.disconnect(); } catch {} };
    src.start(ctx.currentTime + (opts.delay || 0));
  }

  /** Start (or cross-fade to) a BGM loop. Safe to call before unlock(): it is remembered. */
  playBgm(name, { fade = 1.4 } = {}) {
    this.bgmWant = name;
    const ctx = this.ctx;
    if (!ctx || !this._warmed) return;
    if (this.bgmCur && this.bgmCur.name === name) return;
    const token = ++this.bgmToken;
    this._load('bgm/' + name).then(buf => {
      if (!buf || token !== this.bgmToken || this.bgmWant !== name) return;
      const now = ctx.currentTime;
      const old = this.bgmCur;
      if (old) {
        old.gain.gain.cancelScheduledValues(now);
        old.gain.gain.setValueAtTime(old.gain.gain.value, now);
        old.gain.gain.linearRampToValueAtTime(0, now + fade);
        try { old.src.stop(now + fade + 0.05); } catch {}
      }
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(BGM_TRIM[name] ?? 1, now + fade);
      src.connect(gain); gain.connect(this.bgmBus);
      src.start(now);
      this.bgmCur = { name, src, gain };
    });
  }

  stopBgm(fade = 0.8) {
    this.bgmWant = null;
    this.bgmToken++;
    const ctx = this.ctx, cur = this.bgmCur;
    if (!ctx || !cur) return;
    const now = ctx.currentTime;
    cur.gain.gain.cancelScheduledValues(now);
    cur.gain.gain.setValueAtTime(cur.gain.gain.value, now);
    cur.gain.gain.linearRampToValueAtTime(0, now + fade);
    try { cur.src.stop(now + fade + 0.05); } catch {}
    this.bgmCur = null;
  }

  setMuted(v) {
    this.prefs.muted = !!v;
    this.savePrefs();
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.linearRampToValueAtTime(v ? 0 : 1, now + 0.25);
    }
  }

  setVolume(kind, v) {
    v = Math.min(1, Math.max(0, +v || 0));
    this.prefs[kind] = v;
    this.savePrefs();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (kind === 'bgm') this.bgmBus.gain.setTargetAtTime(v * this.duckFactor, now, 0.05);
    if (kind === 'sfx') this.sfxBus.gain.setTargetAtTime(v, now, 0.05);
  }

  /** Lower the music while a menu / cutscene is open. */
  duck(on) {
    const f = on ? 0.5 : 1;
    if (f === this.duckFactor) return;
    this.duckFactor = f;
    if (this.ctx) this.bgmBus.gain.setTargetAtTime(this.prefs.bgm * f, this.ctx.currentTime, 0.15);
  }

  suspend() { this.ctx?.suspend?.().catch(() => {}); }
  resume() { if (this.ctx && this._warmed) this.ctx.resume?.().catch(() => {}); }
}

export const audio = new GameAudio();
if (typeof window !== 'undefined') {
  window.weaponAudio = audio;
  // Any real user input unlocks audio (and re-resumes it after an iOS interruption).
  const gesture = () => audio.unlock();
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach(ev => window.addEventListener(ev, gesture, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { document.hidden ? audio.suspend() : audio.resume(); });
}

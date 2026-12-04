import type { EnemyType, WeaponId } from './types';

/**
 * Audio & Music Engine for ABISMO 64:
 * - Real CC0 (Public Domain / No Copyright) Heavy Metal MP3 soundtracks per level
 *   sourced from OpenGameArt.org (Endless Pain of Nightmares, Boss Battle 6 & 8 Metal).
 * - Real Open-Source (BSD-3-Clause) Freedoom WAV sound effects on separate buses:
 *   1. Weapon/UI SFX bus (compressed & balanced below the heavy metal soundtrack).
 *   2. Demonic Horror Voice bus with automatic RMS loudness normalization (so zero
 *      screams are ever quiet/inaudible), dual-layer demonic sub-pitch growls,
 *      gritty overdrive, presence EQ, and dark gothic cavern reverb!
 */

const LEVEL_MUSIC_URLS: string[] = [
  new URL('../assets/music/level1_metal.mp3', import.meta.url).href,
  new URL('../assets/music/level2_metal.mp3', import.meta.url).href,
  new URL('../assets/music/level3_boss_metal.mp3', import.meta.url).href,
];

const sfxUrl = (file: string) =>
  new URL(`../assets/sounds/${file}`, import.meta.url).href;

const SFX_URLS = {
  pistol: sfxUrl('dspistol.wav'),
  shotgun: sfxUrl('dsshotgn.wav'),
  superShotgun: sfxUrl('dsdshtgn.wav'),
  dbOpen: sfxUrl('dsdbopn.wav'),
  dbLoad: sfxUrl('dsdbload.wav'),
  dbClose: sfxUrl('dsdbcls.wav'),
  plasma: sfxUrl('dsplasma.wav'),
  rocket: sfxUrl('dsrlaunc.wav'),
  explosion: sfxUrl('dsrxplod.wav'),

  zombieSight: sfxUrl('dsposit1.wav'),
  zombieAct: sfxUrl('dsposact.wav'),
  zombiePain: sfxUrl('dspopain.wav'),
  zombieDeath: sfxUrl('dspodth1.wav'),

  impSight: sfxUrl('dsbgsit1.wav'),
  impAct: sfxUrl('dsbgact.wav'),
  impFire: sfxUrl('dsfirsht.wav'),
  impPain: sfxUrl('dspepain.wav'),
  impDeath: sfxUrl('dsbgdth1.wav'),

  pinkySight: sfxUrl('dssgtsit.wav'),
  pinkyAct: sfxUrl('dsdmact.wav'),
  pinkyAtk: sfxUrl('dssgtatk.wav'),
  pinkyPain: sfxUrl('dsdmpain.wav'),
  pinkyDeath: sfxUrl('dssgtdth.wav'),

  cacoSight: sfxUrl('dscacsit.wav'),
  cacoAct: sfxUrl('dsbspact.wav'),
  cacoPain: sfxUrl('dsvipain.wav'),
  cacoDeath: sfxUrl('dscacdth.wav'),

  bossSight: sfxUrl('dscybsit.wav'),
  bossAct: sfxUrl('dsvilact.wav'),
  bossPain: sfxUrl('dsmnpain.wav'),
  bossDeath: sfxUrl('dscybdth.wav'),

  weaponUp: sfxUrl('dswpnup.wav'),
  itemUp: sfxUrl('dsitemup.wav'),
  powerUp: sfxUrl('dsgetpow.wav'),
  doorOpen: sfxUrl('dsdoropn.wav'),
  teleport: sfxUrl('dstelept.wav'),
  playerPain: sfxUrl('dsplpain.wav'),
  playerDeath: sfxUrl('dspldeth.wav'),
} as const;

type SfxKey = keyof typeof SFX_URLS;

const DEMON_VOICE_KEYS = new Set<SfxKey>([
  'zombieSight',
  'zombieAct',
  'zombiePain',
  'zombieDeath',
  'impSight',
  'impAct',
  'impPain',
  'impDeath',
  'pinkySight',
  'pinkyAct',
  'pinkyPain',
  'pinkyDeath',
  'cacoSight',
  'cacoAct',
  'cacoPain',
  'cacoDeath',
  'bossSight',
  'bossAct',
  'bossPain',
  'bossDeath',
]);

interface DemonVoiceProfile {
  mainPitchMin: number;
  mainPitchMax: number;
  subPitchRatio: number; // Horror undertone pitch ratio (octave/tritone)
  subMix: number; // Gain of the demonic undertone layer
  reverbSend: number; // How much gothic cathedral echo to apply
}

const DEMON_VOICE_PROFILES: Record<EnemyType, DemonVoiceProfile> = {
  zombie: {
    mainPitchMin: 0.85,
    mainPitchMax: 0.95,
    subPitchRatio: 0.66,
    subMix: 0.58,
    reverbSend: 0.44,
  },
  imp: {
    mainPitchMin: 1.0,
    mainPitchMax: 1.12,
    subPitchRatio: 0.68,
    subMix: 0.62,
    reverbSend: 0.48,
  },
  pinky: {
    mainPitchMin: 0.78,
    mainPitchMax: 0.88,
    subPitchRatio: 0.58,
    subMix: 0.72,
    reverbSend: 0.45,
  },
  cacodemon: {
    mainPitchMin: 0.88,
    mainPitchMax: 1.0,
    subPitchRatio: 0.62,
    subMix: 0.7,
    reverbSend: 0.56,
  },
  boss: {
    mainPitchMin: 0.72,
    mainPitchMax: 0.8,
    subPitchRatio: 0.52,
    subMix: 0.85,
    reverbSend: 0.65,
  },
};

interface PlaySampleOptions {
  volume?: number;
  pitchMin?: number;
  pitchMax?: number;
  delay?: number;
  distance?: number;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private actionBus: GainNode | null = null;
  private demonDryBus: GainNode | null = null;
  private demonReverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private loadingStarted = false;
  private muted = false;

  // Copyright-free CC0 metal music player
  private musicEl: HTMLAudioElement | null = null;
  private currentTrackIndex = -1;
  private activeGameplay = false;
  private gestureBound = false;
  private unlockedByGestureAt = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicPlaying(): boolean {
    return Boolean(this.musicEl && !this.musicEl.paused && !this.muted);
  }

  public justUnlockedFromGesture(): boolean {
    return performance.now() - this.unlockedByGestureAt < 450;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx) {
      if (this.sfxGain) {
        this.sfxGain.gain.setTargetAtTime(
          muted ? 0 : 0.48,
          this.ctx.currentTime,
          0.02,
        );
      }
      if (this.actionBus) {
        this.actionBus.gain.setTargetAtTime(
          muted ? 0 : 0.98,
          this.ctx.currentTime,
          0.02,
        );
      }
      if (this.demonDryBus) {
        this.demonDryBus.gain.setTargetAtTime(
          muted ? 0 : 0.92,
          this.ctx.currentTime,
          0.02,
        );
      }
    }
    if (!muted) {
      this.unlock();
    } else {
      this.syncMusicPlayback();
    }
  }

  public unlock() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();

        // Shared limiter so nothing clips even in frantic multi-enemy combat
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-10, this.ctx.currentTime);
        limiter.knee.setValueAtTime(14, this.ctx.currentTime);
        limiter.ratio.setValueAtTime(6, this.ctx.currentTime);
        limiter.attack.setValueAtTime(0.003, this.ctx.currentTime);
        limiter.release.setValueAtTime(0.12, this.ctx.currentTime);
        limiter.connect(this.ctx.destination);

        // 1. Weapons & world SFX bus (kept comfortably below heavy metal soundtrack)
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.muted ? 0 : 0.48;
        this.sfxGain.connect(limiter);

        // 1b. High-priority tactile player action bus (Dash burst & Empty dry-fire click)
        this.actionBus = this.ctx.createGain();
        this.actionBus.gain.value = this.muted ? 0 : 0.98;
        this.actionBus.connect(limiter);

        // 2. Demonic Horror Voice bus (overdrive + presence EQ + gothic cavern reverb)
        this.demonDryBus = this.ctx.createGain();
        this.demonDryBus.gain.value = this.muted ? 0 : 0.92;

        // Subtle demonic rasp overdrive
        const shaper = this.ctx.createWaveShaper();
        shaper.curve = this.makeHorrorDriveCurve(2.2);
        shaper.oversample = '2x';

        // Presence boost around 1.4kHz so screams slice cleanly through metal guitars
        const presenceEq = this.ctx.createBiquadFilter();
        presenceEq.type = 'peaking';
        presenceEq.frequency.setValueAtTime(1450, this.ctx.currentTime);
        presenceEq.Q.setValueAtTime(1.1, this.ctx.currentTime);
        presenceEq.gain.setValueAtTime(4.5, this.ctx.currentTime);

        // Warm sub-bass demonic body
        const lowBody = this.ctx.createBiquadFilter();
        lowBody.type = 'lowshelf';
        lowBody.frequency.setValueAtTime(240, this.ctx.currentTime);
        lowBody.gain.setValueAtTime(3.5, this.ctx.currentTime);

        this.demonDryBus.connect(shaper);
        shaper.connect(presenceEq);
        presenceEq.connect(lowBody);
        lowBody.connect(limiter);

        // Dark gothic stone-cathedral reverb tail for terrifying echoing screams
        const convolver = this.ctx.createConvolver();
        convolver.buffer = this.buildCavernImpulse(this.ctx, 1.45, 2.8);

        const reverbTone = this.ctx.createBiquadFilter();
        reverbTone.type = 'lowpass';
        reverbTone.frequency.setValueAtTime(2200, this.ctx.currentTime);

        const reverbWetGain = this.ctx.createGain();
        reverbWetGain.gain.value = 0.55;

        this.demonReverbSend = this.ctx.createGain();
        this.demonReverbSend.gain.value = 1.0;
        this.demonReverbSend.connect(convolver);
        convolver.connect(reverbTone);
        reverbTone.connect(reverbWetGain);
        reverbWetGain.connect(limiter);

        this.noiseBuffer = this.buildNoiseBuffer(this.ctx, 1.2);
        this.preloadSfx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.currentTrackIndex < 0) {
      this.setLevelMusic(0);
    } else {
      this.syncMusicPlayback();
    }
  }

  private makeHorrorDriveCurve(drive: number): Float32Array<ArrayBuffer> {
    const n = 1024;
    const curve = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * drive);
    }
    return curve;
  }

  private buildCavernImpulse(
    ctx: AudioContext,
    durationSec: number,
    decay: number,
  ): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * durationSec);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // Early gothic corridor reflections + decaying dark tail
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        prev = prev * 0.45 + white * 0.55;
        data[i] = prev * env;
      }
    }
    return buf;
  }

  /**
   * Normalizes decoded demon voice WAV buffers to a consistent loud RMS target (0.30)
   * with smooth soft clipping so quiet raw WAVs (like dsposact/dsbgact/dsvipain)
   * are ALWAYS loud, vivid, and terrifying!
   */
  private normalizeDemonBuffer(buf: AudioBuffer): AudioBuffer {
    const targetRms = 0.3;
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const data = buf.getChannelData(ch);
      let sumSq = 0;
      for (let i = 0; i < data.length; i++) {
        sumSq += data[i] * data[i];
      }
      const rms = Math.sqrt(sumSq / Math.max(1, data.length));
      if (rms < 0.0005) continue;
      const boost = Math.min(7.5, Math.max(1.0, targetRms / rms));
      if (boost > 1.05) {
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.tanh(data[i] * boost * 1.15);
        }
      }
    }
    return buf;
  }

  private preloadSfx() {
    if (this.loadingStarted || !this.ctx) return;
    this.loadingStarted = true;
    const ctx = this.ctx;
    (Object.entries(SFX_URLS) as Array<[SfxKey, string]>).forEach(
      ([key, url]) => {
        fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((arr) => (arr ? ctx.decodeAudioData(arr) : null))
          .then((buf) => {
            if (buf && this.ctx === ctx) {
              const ready = DEMON_VOICE_KEYS.has(key)
                ? this.normalizeDemonBuffer(buf)
                : buf;
              this.buffers.set(key, ready);
            }
          })
          .catch(() => {
            // Procedural fallback covers any transient decode issue
          });
      },
    );
  }

  /**
   * Switches the looping CC0 heavy-metal soundtrack to match the current campaign level.
   */
  public setLevelMusic(levelIndex: number) {
    const idx =
      ((levelIndex % LEVEL_MUSIC_URLS.length) + LEVEL_MUSIC_URLS.length) %
      LEVEL_MUSIC_URLS.length;

    if (idx === this.currentTrackIndex && this.musicEl) {
      this.syncMusicPlayback();
      return;
    }

    this.currentTrackIndex = idx;
    const url = LEVEL_MUSIC_URLS[idx];

    if (!this.musicEl) {
      this.musicEl = new Audio(url);
      this.musicEl.loop = true;
      this.musicEl.preload = 'auto';
    } else {
      this.musicEl.pause();
      this.musicEl.src = url;
      this.musicEl.currentTime = 0;
      this.musicEl.load();
    }

    this.syncMusicPlayback();
  }

  public setDroneLevel(activeGameplay: boolean) {
    this.activeGameplay = activeGameplay;
    this.syncMusicPlayback();
  }

  private onUserGesture = () => {
    if (!this.isMusicPlaying() && !this.muted) {
      this.unlockedByGestureAt = performance.now();
    }
    this.unlock();
  };

  private bindGestureUnlockers() {
    if (this.gestureBound || typeof window === 'undefined') return;
    this.gestureBound = true;
    window.addEventListener('pointerdown', this.onUserGesture, { passive: true });
    window.addEventListener('keydown', this.onUserGesture, { passive: true });
    window.addEventListener('touchstart', this.onUserGesture, { passive: true });
  }

  private removeGestureUnlockers() {
    if (!this.gestureBound || typeof window === 'undefined') return;
    this.gestureBound = false;
    window.removeEventListener('pointerdown', this.onUserGesture);
    window.removeEventListener('keydown', this.onUserGesture);
    window.removeEventListener('touchstart', this.onUserGesture);
  }

  private syncMusicPlayback() {
    if (!this.musicEl) return;
    if (this.muted) {
      this.musicEl.volume = 0;
      if (!this.musicEl.paused) {
        this.musicEl.pause();
      }
      this.removeGestureUnlockers();
      return;
    }

    this.musicEl.volume = this.activeGameplay ? 0.56 : 0.48;
    if (this.musicEl.paused) {
      const p = this.musicEl.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.removeGestureUnlockers();
        }).catch(() => {
          this.bindGestureUnlockers();
        });
      }
    }
  }

  private playSample(key: SfxKey, opts: PlaySampleOptions = {}): boolean {
    if (this.muted || !this.ctx || !this.sfxGain) return false;
    const buffer = this.buffers.get(key);
    if (!buffer) return false;

    const now = this.ctx.currentTime + (opts.delay ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const pMin = opts.pitchMin ?? 0.96;
    const pMax = opts.pitchMax ?? 1.04;
    src.playbackRate.setValueAtTime(
      pMin + Math.random() * (pMax - pMin),
      now,
    );

    let vol = opts.volume ?? 0.75;
    if (opts.distance !== undefined) {
      const atten = Math.max(0.22, Math.min(1, 1 - opts.distance / 44));
      vol *= atten;
    }
    if (vol < 0.02) return true;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);

    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    return true;
  }

  /**
   * Plays a terrifying dual-layered demonic scream (normalized main scream + low-octave
   * guttural horror undertone + gothic cathedral cavern reverb) routed through demonDryBus.
   */
  private playDemonVoice(
    type: EnemyType,
    key: SfxKey,
    baseVolume: number,
    distance?: number,
    pitchShift = 1.0,
  ): boolean {
    if (this.muted || !this.ctx || !this.demonDryBus) return false;
    const buffer = this.buffers.get(key);
    if (!buffer) return false;

    const profile = DEMON_VOICE_PROFILES[type];
    const now = this.ctx.currentTime;

    // Smooth linear distance attenuation with a generous 0.34 floor so distant screams
    // still echo chillingly across dark halls instead of disappearing!
    let atten = 1.0;
    if (distance !== undefined && type !== 'boss') {
      atten = Math.max(0.34, Math.min(1.0, 1.0 - distance / 48));
    }

    const mainVol = baseVolume * atten;
    const pitch =
      (profile.mainPitchMin +
        Math.random() * (profile.mainPitchMax - profile.mainPitchMin)) *
      pitchShift;

    // Layer 1: Normalized primary demon scream
    const mainSrc = this.ctx.createBufferSource();
    mainSrc.buffer = buffer;
    mainSrc.playbackRate.setValueAtTime(pitch, now);

    const mainGain = this.ctx.createGain();
    mainGain.gain.setValueAtTime(mainVol, now);

    mainSrc.connect(mainGain);
    mainGain.connect(this.demonDryBus);
    if (this.demonReverbSend) {
      const revGain = this.ctx.createGain();
      revGain.gain.setValueAtTime(mainVol * profile.reverbSend, now);
      mainSrc.connect(revGain);
      revGain.connect(this.demonReverbSend);
    }
    mainSrc.start(now);

    // Layer 2: Detuned sub-octave demonic undertone (14ms offset) for spine-chilling horror depth!
    const subSrc = this.ctx.createBufferSource();
    subSrc.buffer = buffer;
    subSrc.playbackRate.setValueAtTime(pitch * profile.subPitchRatio, now + 0.014);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(mainVol * profile.subMix, now + 0.014);

    subSrc.connect(subGain);
    subGain.connect(this.demonDryBus);
    if (this.demonReverbSend) {
      const subRev = this.ctx.createGain();
      subRev.gain.setValueAtTime(mainVol * profile.subMix * 0.75, now + 0.014);
      subSrc.connect(subRev);
      subRev.connect(this.demonReverbSend);
    }
    subSrc.start(now + 0.014);

    return true;
  }

  private buildNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private noiseBurst(
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    volume: number,
    delay = 0,
    targetBus?: GainNode | null,
  ) {
    const bus = targetBus ?? this.sfxGain;
    if (!this.ctx || !bus || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(endFreq, 30),
      now + duration,
    );

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);

    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private toneSweep(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    delay = 0,
    targetBus?: GainNode | null,
  ) {
    const bus = targetBus ?? this.sfxGain;
    if (!this.ctx || !bus || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(endFreq, 20),
      now + duration,
    );

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(bus);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /**
   * Real distinct Freedoom weapon sound per weapon, mixed cleanly below the soundtrack
   * so gunfire feels punchy without overpowering the heavy metal music or demon screams.
   */
  public playWeapon(weapon: WeaponId) {
    if (this.muted) return;
    this.unlock();

    switch (weapon) {
      case 'pistol':
        if (
          !this.playSample('pistol', {
            volume: 0.42,
            pitchMin: 0.96,
            pitchMax: 1.06,
          })
        ) {
          this.noiseBurst(0.09, 'bandpass', 2200, 420, 0.2);
          this.toneSweep('triangle', 260, 70, 0.08, 0.16);
        }
        break;
      case 'shotgun':
        if (
          !this.playSample('shotgun', {
            volume: 0.5,
            pitchMin: 0.94,
            pitchMax: 1.03,
          })
        ) {
          this.noiseBurst(0.24, 'lowpass', 1800, 140, 0.36);
          this.toneSweep('sawtooth', 165, 42, 0.19, 0.25);
        }
        break;
      case 'superShotgun':
        if (
          this.playSample('superShotgun', {
            volume: 0.54,
            pitchMin: 0.93,
            pitchMax: 1.01,
          })
        ) {
          this.playSample('dbOpen', { volume: 0.32, delay: 0.28 });
          this.playSample('dbLoad', { volume: 0.34, delay: 0.55 });
          this.playSample('dbClose', { volume: 0.36, delay: 0.78 });
        } else {
          this.noiseBurst(0.32, 'lowpass', 2200, 95, 0.42);
          this.toneSweep('sawtooth', 140, 32, 0.25, 0.32);
        }
        break;
      case 'plasma':
        if (
          !this.playSample('plasma', {
            volume: 0.34,
            pitchMin: 0.95,
            pitchMax: 1.09,
          })
        ) {
          this.toneSweep('sawtooth', 920, 210, 0.11, 0.16);
          this.toneSweep('square', 1360, 340, 0.08, 0.1);
        }
        break;
      case 'rocket':
        if (
          !this.playSample('rocket', {
            volume: 0.54,
            pitchMin: 0.92,
            pitchMax: 1.03,
          })
        ) {
          this.noiseBurst(0.36, 'bandpass', 900, 180, 0.32);
          this.toneSweep('sawtooth', 200, 55, 0.3, 0.24);
        }
        break;
    }
  }

  public playExplosion(distance?: number) {
    if (this.muted) return;
    this.unlock();
    if (
      !this.playSample('explosion', {
        volume: 0.66,
        pitchMin: 0.88,
        pitchMax: 1.04,
        distance,
      })
    ) {
      this.noiseBurst(0.62, 'lowpass', 1200, 55, 0.48);
      this.toneSweep('sawtooth', 110, 22, 0.55, 0.38);
    }
  }

  /**
   * Periodic terrifying unique demonic scream / groan / lament echoing across dark halls.
   */
  public playEnemyAmbient(type: EnemyType, distance: number) {
    if (this.muted || !this.ctx) return;
    const keyMap: Record<EnemyType, SfxKey> = {
      zombie: 'zombieAct',
      imp: 'impAct',
      pinky: 'pinkyAct',
      cacodemon: 'cacoAct',
      boss: 'bossAct',
    };
    const vol = type === 'boss' ? 0.95 : 0.78;
    if (!this.playDemonVoice(type, keyMap[type], vol, distance, 0.96)) {
      this.toneSweep('sawtooth', 240, 95, 0.34, 0.18);
    }
  }

  /**
   * Spine-chilling unique roar / shriek when each enemy type spots the player.
   */
  public playEnemySight(type: EnemyType, distance: number) {
    if (this.muted || !this.ctx) return;
    const keyMap: Record<EnemyType, SfxKey> = {
      zombie: 'zombieSight',
      imp: 'impSight',
      pinky: 'pinkySight',
      cacodemon: 'cacoSight',
      boss: 'bossSight',
    };
    this.playDemonVoice(
      type,
      keyMap[type],
      type === 'boss' ? 1.0 : 0.86,
      distance,
      1.0,
    );
  }

  /**
   * Unique agonizing pain scream for each of the 5 enemy types (zero shared sounds,
   * RMS-normalized + horror undertone + cathedral echo).
   */
  public playEnemyPain(type: EnemyType, distance?: number) {
    if (this.muted) return;
    this.unlock();
    const keyMap: Record<EnemyType, SfxKey> = {
      zombie: 'zombiePain',
      imp: 'impPain',
      pinky: 'pinkyPain',
      cacodemon: 'cacoPain',
      boss: 'bossPain',
    };
    if (
      !this.playDemonVoice(
        type,
        keyMap[type],
        type === 'boss' ? 0.96 : 0.84,
        distance,
        1.04,
      )
    ) {
      const pitch = type === 'boss' ? 105 : type === 'pinky' ? 160 : 250;
      this.toneSweep('sawtooth', pitch, pitch * 0.55, 0.16, 0.22);
    }
  }

  /**
   * Terrifying echoing death wail unique to each enemy type.
   */
  public playEnemyDeath(type: EnemyType, distance?: number) {
    if (this.muted) return;
    this.unlock();
    const keyMap: Record<EnemyType, SfxKey> = {
      zombie: 'zombieDeath',
      imp: 'impDeath',
      pinky: 'pinkyDeath',
      cacodemon: 'cacoDeath',
      boss: 'bossDeath',
    };
    if (
      !this.playDemonVoice(
        type,
        keyMap[type],
        type === 'boss' ? 1.0 : 0.88,
        distance,
        0.94,
      )
    ) {
      const start = type === 'boss' ? 130 : 210;
      this.toneSweep('sawtooth', start, 38, 0.45, 0.3);
    }
  }

  public playEnemyAttack(type: EnemyType, distance?: number) {
    if (this.muted) return;
    this.unlock();
    const keyMap: Record<EnemyType, SfxKey> = {
      zombie: 'pistol',
      imp: 'impFire',
      pinky: 'pinkyAtk',
      cacodemon: 'impFire',
      boss: 'rocket',
    };
    if (
      !this.playSample(keyMap[type], {
        volume: type === 'boss' ? 0.62 : 0.5,
        pitchMin: type === 'cacodemon' ? 0.78 : 0.94,
        pitchMax: type === 'cacodemon' ? 0.88 : 1.06,
        distance,
      })
    ) {
      this.toneSweep('sawtooth', 260, 120, 0.22, 0.18);
    }
  }

  public playPlayerPain() {
    if (this.muted) return;
    this.unlock();
    if (!this.playSample('playerPain', { volume: 0.92, pitchMin: 0.95, pitchMax: 1.05 })) {
      this.toneSweep('sawtooth', 180, 75, 0.16, 0.34);
    }
  }

  public playPlayerDeath() {
    if (this.muted) return;
    this.unlock();
    if (!this.playSample('playerDeath', { volume: 0.96 })) {
      this.toneSweep('sawtooth', 150, 32, 0.65, 0.44);
    }
  }

  public playPickup(kind: 'item' | 'weapon' | 'key') {
    if (this.muted) return;
    this.unlock();
    const key: SfxKey =
      kind === 'weapon' ? 'weaponUp' : kind === 'key' ? 'powerUp' : 'itemUp';
    if (!this.playSample(key, { volume: kind === 'item' ? 0.65 : 0.8 })) {
      this.toneSweep('triangle', 460, 760, 0.1, 0.2);
    }
  }

  public playDoorOpen() {
    if (this.muted) return;
    this.unlock();
    if (!this.playSample('doorOpen', { volume: 0.72 })) {
      this.toneSweep('sawtooth', 95, 68, 0.45, 0.22);
    }
  }

  public playDoorLocked() {
    if (this.muted) return;
    this.unlock();
    this.toneSweep('square', 155, 110, 0.08, 0.22, 0);
    this.toneSweep('square', 110, 85, 0.12, 0.22, 0.09);
  }

  public playSecret() {
    if (this.muted) return;
    this.unlock();
    this.playSample('powerUp', { volume: 0.8 });
    this.toneSweep('triangle', 330, 660, 0.26, 0.18, 0.06);
  }

  /**
   * Unmistakable dry-fire empty-chamber metallic click routed on the high-priority
   * actionBus so it always cuts cleanly over combat and heavy metal music.
   */
  public playEmptyClick(weapon: WeaponId = 'pistol') {
    if (this.muted) return;
    this.unlock();
    const bus = this.actionBus ?? this.sfxGain;

    if (weapon === 'plasma') {
      this.noiseBurst(0.025, 'highpass', 2600, 1400, 0.95, 0, bus);
      this.toneSweep('square', 980, 220, 0.11, 0.55, 0.01, bus);
      this.toneSweep('triangle', 440, 130, 0.08, 0.45, 0.025, bus);
      return;
    }

    const heavy = weapon === 'rocket' || weapon === 'superShotgun';
    const clickFreq = heavy ? 1750 : 2750;
    const pingFreq = heavy ? 1180 : 2100;

    // Sharp metallic hammer-pin snap + hollow chamber clack
    this.noiseBurst(0.022, 'lowpass', clickFreq * 1.4, clickFreq * 0.45, 0.98, 0, bus);
    this.toneSweep('square', pingFreq, pingFreq * 0.32, 0.032, 0.72, 0, bus);
    this.noiseBurst(0.02, 'highpass', 2800, 1400, 0.82, 0.026, bus);
    this.toneSweep('triangle', heavy ? 560 : 920, 220, 0.04, 0.58, 0.026, bus);
  }

  /**
   * High-impact kinetic dash burst routed directly on the full-volume actionBus:
   * combines a pitched thruster sample burst + wide air-rip sweep + sub-bass launch punch
   * so you ALWAYS hear and feel every Dash clearly over the heavy metal soundtrack!
   */
  public playDash() {
    if (this.muted) return;
    this.unlock();
    const bus = this.actionBus ?? this.sfxGain;
    if (!this.ctx || !bus) return;

    const now = this.ctx.currentTime;

    // 1. Pitched real thruster sample burst (short 0.22s clipped envelope from teleport/rocket WAV)
    const dashSample = this.buffers.get('teleport') ?? this.buffers.get('rocket');
    if (dashSample) {
      const src = this.ctx.createBufferSource();
      src.buffer = dashSample;
      src.playbackRate.setValueAtTime(1.85, now);
      src.playbackRate.exponentialRampToValueAtTime(0.92, now + 0.2);

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(220, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.82, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.23);

      src.connect(hp);
      hp.connect(g);
      g.connect(bus);
      src.start(now, 0, 0.24);
    }

    // 2. Wide, full-energy pressurized air-rip whoosh (lowpass keeps full noise power!)
    this.noiseBurst(0.24, 'lowpass', 5800, 380, 0.95, 0, bus);
    // 3. Punchy kinetic sub-bass thrust kick
    this.toneSweep('triangle', 260, 52, 0.2, 0.92, 0, bus);
    // 4. Crisp thruster boost zip cutting cleanly through metal guitars
    this.toneSweep('sawtooth', 380, 920, 0.065, 0.45, 0, bus);
    this.toneSweep('sawtooth', 920, 180, 0.17, 0.42, 0.065, bus);
  }

  public playTeleport(distance?: number) {
    if (this.muted) return;
    this.unlock();
    if (!this.playSample('teleport', { volume: 0.8, distance })) {
      this.toneSweep('sawtooth', 160, 740, 0.28, 0.25);
    }
  }

  public playLevelComplete() {
    if (this.muted) return;
    this.unlock();
    this.playSample('powerUp', { volume: 0.85 });
    this.toneSweep('sawtooth', 220, 330, 0.22, 0.22, 0);
    this.toneSweep('sawtooth', 330, 440, 0.22, 0.22, 0.2);
    this.toneSweep('sawtooth', 440, 660, 0.45, 0.26, 0.4);
  }

  public dispose() {
    this.removeGestureUnlockers();
    this.buffers.clear();
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl.src = '';
      this.musicEl = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.sfxGain = null;
      this.actionBus = null;
      this.demonDryBus = null;
      this.demonReverbSend = null;
    }
  }
}

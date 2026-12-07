import { TutorialScore } from "./tutorial-score.js";

const DEFAULTS = { sound: true, music: true, sfxVolume: 65, musicVolume: 40 };
const MUSIC = [
  [0, null, 0, 7, null, 3, null, 10],
  [0, null, 7, 0, 10, null, 3, 6],
  [0, 0, 7, 1, 0, 6, 10, 3],
];

const volume = value => Math.max(0, Math.min(100, Number(value) || 0)) / 100;
const frequency = (midi, interval = 0) => 440 * 2 ** ((midi + interval - 69) / 12);

export class Soundstage {
  constructor() {
    this.settings = { ...DEFAULTS };
    this.ctx = null;
    this.paused = false;
    this.audible = false;
    this.musicActive = false;
    this.nextBeat = 0;
    this.beat = 0;
    this.wave = 0;
    this.enraged = false;
    this.voices = new Set();
    this.lastEffect = new Map();
  }

  configure(settings = {}) {
    this.settings = { ...this.settings, ...settings };
    this.applyVolume();
  }

  unlock() {
    if (!this.ctx) {
      const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioContext) return;
      try {
        const ctx = new AudioContext();
        const output = ctx.createDynamicsCompressor();
        output.threshold.value = -17;
        output.ratio.value = 3;
        output.connect(ctx.destination);
        const channel = () => {
          const gain = ctx.createGain();
          gain.gain.value = 0;
          gain.connect(output);
          return gain;
        };
        this.effects = channel();
        this.music = channel();
        this.tutorial = new TutorialScore(ctx, this.music);
        this.cellSound = ctx.createStereoPanner?.() ?? this.effects;
        if (this.cellSound !== this.effects) this.cellSound.connect(this.effects);
        this.noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * .30), ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        let noise = 0;
        for (let i = 0; i < data.length; i++) {
          noise = .60 * noise + .40 * (Math.random() * 2 - 1);
          data[i] = noise;
        }
        this.ctx = ctx;
      } catch {
        return;
      }
    }
    this.paused = false;
    this.ctx.resume().catch(() => {});
    this.applyVolume();
  }

  beginRun(training) {
    this.tutorial?.reset();
    this.wave = 0;
    this.beat = 0;
    this.nextBeat = 0;
    this.enraged = false;
    if (training && this.settings.music && volume(this.settings.musicVolume)) this.tutorial?.prepare();
  }

  suspend() {
    this.paused = true;
    this.audible = false;
    this.musicActive = false;
    this.applyVolume();
    this.tutorial?.pause();
    for (const source of this.voices) {
      try { source.stop(); } catch {}
    }
    this.nextBeat = 0;
    this.lastEffect.clear();
  }

  applyVolume() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.effects.gain.setValueAtTime(!this.paused && this.audible && this.settings.sound
      ? volume(this.settings.sfxVolume) * .56 : 0, now);
    this.music.gain.setValueAtTime(!this.paused && this.musicActive && this.settings.music
      ? volume(this.settings.musicVolume) * .38 : 0, now);
  }

  play(source, channel, at, length, strength, filter) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(.001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(.002, strength), at + .008);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    if (filter) {
      source.connect(filter);
      filter.connect(gain);
    } else source.connect(gain);
    gain.connect(channel);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      filter?.disconnect();
      gain.disconnect();
    };
    source.start(at);
    source.stop(at + length + .015);
  }

  tone(from, to, length, strength, type = 'sine', bus = this.effects, delay = 0) {
    if (this.voices.size >= 26) return;
    const at = this.ctx.currentTime + delay;
    const source = this.ctx.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + length);
    this.play(source, bus, at, length, strength);
  }

  grit(pitch, length, strength, bus = this.effects, delay = 0) {
    if (this.voices.size >= 26) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = pitch;
    filter.Q.value = 1.1;
    this.play(source, bus, this.ctx.currentTime + delay, length, strength, filter);
  }

  update(game, events = [], readingRadio = false) {
    if (!this.ctx || this.paused || this.ctx.state !== 'running') return;
    const state = game?.state;
    if (state === 'paused') {
      this.suspend();
      return;
    }
    const tutorial = Boolean(game?.training) && (state === 'playing' || state === 'shop' || state === 'upgrade');
    const musicActive = (state === 'playing' || tutorial) && Boolean(this.settings.music) && volume(this.settings.musicVolume) > 0;
    const audible = state === 'playing' || state === 'upgrade' || state === 'shop' || state === 'victory' || state === 'defeat';
    if (this.audible !== audible || this.musicActive !== musicActive) {
      this.audible = audible;
      this.musicActive = musicActive;
      this.applyVolume();
    }
    if (game?.wave !== this.wave) {
      this.wave = game.wave;
      this.beat = 0;
      this.nextBeat = 0;
      this.enraged = false;
    }
    for (const event of events) {
      if (event.type === 'enrage') this.enraged = true;
      if (audible && this.settings.sound && volume(this.settings.sfxVolume)) {
        this.effect(event);
        if (!game.training) this.prisonSound(event, game.wave);
      }
    }
    if (musicActive && tutorial) {
      this.nextBeat = 0;
      this.tutorial.update(game.training, readingRadio || state !== 'playing');
    } else {
      this.tutorial.pause();
      if (musicActive) this.rhythm();
      else this.nextBeat = 0;
    }
  }

  prisonSound(event, wave) {
    const bus = this.cellSound;
    if (event.type === 'wave') {
      if (bus.pan) bus.pan.setValueAtTime(wave === 4 ? -.6 : .5, this.ctx.currentTime);
      // Three blows on the bars, with a quiet return from the opposite rock wall.
      for (const delay of [.71,.95,1.37]) {
        this.tone(870,468,.14,.12,'triangle',bus,delay);
        this.tone(426,352,.20,.038,'sine',this.effects,delay+.14);
      }
    } else if (event.type === 'victory' || (event.type === 'upgrade' && (wave === 2 || wave === 4))) {
      this.grit(520,.25,.19,bus,.16);
      this.tone(238,70,.42,.17,'triangle',bus,.24);
      this.tone(138,84,.42,.065,'sine',this.effects,.58);
    }
  }

  rhythm() {
    const now = this.ctx.currentTime;
    const pattern = MUSIC[Math.max(0, Math.min(MUSIC.length - 1, (this.wave || 1) - 1))];
    const spacing = this.enraged ? .174 : this.wave >= 3 ? .21 : this.wave === 2 ? .247 : .287;
    if (!this.nextBeat || this.nextBeat < now - spacing) this.nextBeat = now;
    if (this.nextBeat > now) return;
    const step = this.beat++ % pattern.length;
    const note = pattern[step];
    this.nextBeat += spacing;
    if (note !== null) {
      const pitch = frequency(this.wave >= 3 ? 34 : 36, note);
      this.tone(pitch, pitch * .95, spacing * .92, .20, 'triangle', this.music);
    }
    if (step === 0 || step === 4 || (this.wave >= 3 && step === 6)) {
      this.tone(86, 38, .12, .26, 'sine', this.music);
    }
    if (step === 2 || step === 6) this.grit(1800, .10, .13, this.music);
    if (step % 2 || this.enraged) this.grit(3900, .042, .06, this.music);
  }

  effect(event) {
    const { type, weapon, weak, blocked, kind } = event;
    const throttle = type === 'proc' ? .15 : type === 'hit' ? .055 : type === 'telegraph' || type === 'attack' ? .095 : 0;
    const id = type === 'proc' ? type + kind : type === 'hit' && weak ? 'critical' : type;
    const now = this.ctx.currentTime;
    if (throttle && now - (this.lastEffect.get(id) ?? -1) < throttle) return;
    if (throttle) this.lastEffect.set(id, now);
    switch (type) {
      case 'telegraph':
        this.tone(kind === 'boss' ? 150 : 290, kind === 'boss' ? 78 : 350, .11, .11, 'triangle');
        break;
      case 'attack':
        this.grit(kind === 'boss' ? 460 : 810, .16, .21);
        break;
      case 'swap':
        this.grit(950, .10, .14);
        this.tone(235, 168, .13, .11, 'triangle');
        break;
      case 'swapEnd':
        this.tone(weapon === 'cannon' ? 327 : 550, 200, .08, .18, 'triangle');
        break;
      case 'shot':
        if (weapon === 'cannon') {
          this.tone(144, 51, .22, .32, 'triangle');
          this.grit(510, .16, .29);
        } else {
          this.tone(530, 158, .058, .12, 'square');
          this.grit(2100, .048, .12);
        }
        break;
      case 'hit':
        this.tone(blocked ? 615 : weak ? 865 : 270, blocked ? 445 : weak ? 495 : 116, .09, .13, 'triangle');
        if (weak) this.tone(1050, 612, .14, .10, 'sine', this.effects, .023);
        break;
      case 'proc': {
        const tones = {pierce:[880,620],chain:[290,100],shield:[640,310],recovery:[420,780]};
        const pitches = tones[kind];
        if(pitches) this.tone(...pitches,.17,.14,'triangle');
        break;
      }
      case 'exposure':
        this.tone(190,kind === 'core' ? 630 : 400,.26,.16,'triangle');
        break;
      case 'playerHit':
        this.tone(185, 69, .28, .31, 'sawtooth');
        break;
      case 'blast':
        this.grit(270, .27, .30);
        this.tone(89, 36, .32, .31);
        break;
      case 'kill':
        this.tone(248, 105, .18, .13, 'triangle');
        break;
      case 'enrage':
        this.tone(62, 108, .51, .31, 'sawtooth');
        this.grit(430, .22, .21);
        break;
      case 'shop':
        this.tone(220,330,.20,.15,'triangle');
        break;
      case 'shopBuy':
        this.tone(kind === 'repair' || event.id === 'repair' ? 410 : 560,740,.18,.13,'sine');
        break;
      case 'reroll':
        this.tone(330,440,.09,.09,'triangle');
        this.tone(440,550,.12,.08,'triangle',this.effects,.08);
        break;
      case 'group':
        this.tone(235, 140, .17, .14, 'triangle');
        break;
      case 'wave':
        if (event.wave > 1) {
          const landing = frequency(47 - event.wave * 2);
          this.grit(670, .23, .09);
          this.tone(landing * 2, landing, .38, .18, 'sine');
          this.tone(landing, landing * .75, .26, .12, 'triangle', this.effects, .15);
        } else this.tone(165, 140, .17, .14, 'triangle');
        break;
      case 'upgrade':
      case 'victory':
      case 'defeat': {
        const notes = {
          upgrade: [65, 69, 74],
          victory: [55, 62, 67, 71, 74], defeat: [57, 53, 45],
        }[type];
        notes.forEach((note, index) => {
          const pitch = frequency(note);
          this.tone(pitch, pitch * .99, .24, .20, 'triangle', this.effects, index * .095);
        });
        break;
      }
      case 'dash':
        this.grit(890, .15, .21);
        this.tone(210, 82, .15, .09, 'triangle');
        break;
    }
  }
}

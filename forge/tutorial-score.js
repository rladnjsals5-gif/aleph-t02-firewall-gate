const LOOP_SECONDS = 24;
const CROSSFADE = .65;
const arrangements = ["strings", "brass", "full"];

function arrangementFor(lesson) {
  if (lesson === "move" || lesson === "shoot") return 0;
  if (lesson === "swap" || lesson === "blast") return 1;
  return 2;
}

export class TutorialScore {
  constructor(context, destination) {
    this.ctx = context;
    this.bus = context.createGain();
    this.bus.connect(destination);
    this.tracks = arrangements.map(name => ({
      url: new URL(`./assets/tutorial-${name}.mp3`, import.meta.url),
      buffer: null, loading: false, retryAt: 0,
    }));
    this.voices = new Set();
    this.current = null;
    this.offset = 0;
    this.ducked = null;
  }

  async load(track) {
    track.loading = true;
    try {
      const response = await fetch(track.url);
      if (!response.ok) throw new Error(String(response.status));
      track.buffer = await this.ctx.decodeAudioData(await response.arrayBuffer());
    } catch {
      track.retryAt = performance.now() + 10000;
    } finally {
      track.loading = false;
    }
  }

  prepare() {
    const now = performance.now();
    for (const track of this.tracks) {
      if (!track.buffer && !track.loading && track.retryAt <= now) this.load(track);
    }
  }

  position(now) {
    const voice = this.current;
    return voice ? (voice.offset + now - voice.started) % voice.source.loopEnd : this.offset;
  }

  update(lesson, ducked) {
    this.prepare();
    const now = this.ctx.currentTime;
    if (ducked !== this.ducked) {
      this.ducked = ducked;
      this.bus.gain.setTargetAtTime(ducked ? .94 : 1.55, now, .16);
    }
    let index = arrangementFor(lesson);
    while (index >= 0 && !this.tracks[index].buffer) index--;
    if (index < 0 || this.current?.index === index) return;

    const previous = this.current;
    const source = this.ctx.createBufferSource();
    source.buffer = this.tracks[index].buffer;
    source.loop = true;
    source.loopEnd = Math.min(LOOP_SECONDS, source.buffer.duration);
    // All three arrangements share a downbeat and tempo. Enter the new mix mid-bar.
    const offset = this.position(now) % source.loopEnd;
    const fade = previous ? CROSSFADE : .12;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + fade);
    source.connect(gain);
    gain.connect(this.bus);
    const voice = { index, source, gain, offset, started: now, fade };
    this.voices.add(voice);
    source.onended = () => {
      this.voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    source.start(now, offset);
    this.current = voice;
    if (previous) {
      const level = Math.min(1, (now - previous.started) / previous.fade);
      previous.gain.gain.cancelScheduledValues(now);
      previous.gain.gain.setValueAtTime(level, now);
      previous.gain.gain.linearRampToValueAtTime(0, now + CROSSFADE);
      previous.source.stop(now + CROSSFADE);
    }
  }

  pause() {
    if (!this.current) return;
    const now = this.ctx.currentTime;
    this.offset = this.position(now);
    this.current = null;
    for (const voice of this.voices) {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(0, now);
      voice.source.stop(now);
    }
    this.ducked = null;
  }

  reset() {
    this.pause();
    this.offset = 0;
  }
}

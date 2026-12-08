// Procedural Web Audio API synthesizer for tactile PC assembly & POST sounds
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playInstall(heavy = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Low mechanical seat thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(heavy ? 155 : 210, now);
    thud.frequency.exponentialRampToValueAtTime(heavy ? 52 : 75, now + 0.11);
    thudGain.gain.setValueAtTime(heavy ? 0.22 : 0.14, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.13);

    // Crisp latch click slightly delayed
    const latch = ctx.createOscillator();
    const latchGain = ctx.createGain();
    latch.type = 'square';
    latch.frequency.setValueAtTime(1450, now + 0.04);
    latch.frequency.exponentialRampToValueAtTime(480, now + 0.08);
    latchGain.gain.setValueAtTime(0.001, now);
    latchGain.gain.setValueAtTime(0.06, now + 0.04);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    latch.connect(latchGain);
    latchGain.connect(ctx.destination);
    latch.start(now + 0.04);
    latch.stop(now + 0.09);
  }

  public playRemove() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playError() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.setValueAtTime(140, now + 0.07);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playPowerOn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Relay switch clunk
    const relay = ctx.createOscillator();
    const relayGain = ctx.createGain();
    relay.type = 'triangle';
    relay.frequency.setValueAtTime(180, now);
    relay.frequency.exponentialRampToValueAtTime(60, now + 0.07);
    relayGain.gain.setValueAtTime(0.18, now);
    relayGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    relay.connect(relayGain);
    relayGain.connect(ctx.destination);
    relay.start(now);
    relay.stop(now + 0.085);

    // Classic single POST speaker beep
    const beep = ctx.createOscillator();
    const beepGain = ctx.createGain();
    beep.type = 'sine';
    beep.frequency.setValueAtTime(1046.5, now + 0.18);
    beepGain.gain.setValueAtTime(0.001, now);
    beepGain.gain.setValueAtTime(0.09, now + 0.18);
    beepGain.gain.setValueAtTime(0.09, now + 0.27);
    beepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    beep.connect(beepGain);
    beepGain.connect(ctx.destination);
    beep.start(now + 0.18);
    beep.stop(now + 0.31);

    // Soft filtered fan spin-up whoosh
    const bufferSize = Math.floor(ctx.sampleRate * 0.7);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(180, now + 0.05);
    filter.frequency.exponentialRampToValueAtTime(650, now + 0.65);
    filter.Q.value = 1.6;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(0.06, now + 0.25);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now + 0.05);
    noise.stop(now + 0.74);
  }

  public playPostBeepCode(
    code: 'ok' | 'no-cpu' | 'no-ram' | 'no-gpu' | 'psu-trip' | 'no-boot',
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const scheduleBeep = (offset: number, duration: number, freq = 1046.5) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.065, now + offset + 0.01);
      gain.gain.setValueAtTime(0.065, now + offset + duration - 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + duration + 0.01);
    };

    if (code === 'ok') {
      scheduleBeep(0.15, 0.11, 1046.5);
    } else if (code === 'no-boot') {
      scheduleBeep(0.15, 0.1, 880);
      scheduleBeep(0.32, 0.1, 880);
    } else if (code === 'no-ram') {
      scheduleBeep(0.15, 0.12, 920);
      scheduleBeep(0.35, 0.12, 920);
      scheduleBeep(0.55, 0.12, 920);
    } else if (code === 'no-gpu') {
      scheduleBeep(0.15, 0.36, 980);
      scheduleBeep(0.62, 0.1, 980);
      scheduleBeep(0.8, 0.1, 980);
      scheduleBeep(0.98, 0.1, 980);
    } else if (code === 'no-cpu') {
      for (let i = 0; i < 5; i++) {
        scheduleBeep(0.15 + i * 0.18, 0.1, 820);
      }
    } else if (code === 'psu-trip') {
      scheduleBeep(0.05, 0.22, 160);
    }
  }

  public playBenchmarkComplete() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }
}

export const soundEngine = new SoundEngine();

export type Effect = 'tap' | 'right' | 'wrong' | 'coin' | 'splash' | 'pour' | 'claw' | 'chest' | 'pop' | 'meow' | 'win' | 'step' | 'bubble' | 'launch' | 'thud' | 'hoot';

const SCALE = [0, 2, 4, 7, 9];
const pitch = (step: number, root = 261.63): number => root * 2 ** ((SCALE[((step % 5) + 5) % 5]! + 12 * Math.floor(step / 5)) / 12);

class Sound {
  private context: AudioContext | null = null;
  private effects: GainNode | null = null;
  private tune: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer = 0;
  private beat = 0;
  private nextBeat = 0;
  private at = 4;
  private effectsOn = true;
  private musicOn = true;

  wake(): void {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    const context = new AudioContext();
    this.context = context;
    this.effects = context.createGain();
    this.tune = context.createGain();
    this.effects.connect(context.destination);
    this.tune.connect(context.destination);
    this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.set(this.effectsOn, this.musicOn);
    this.nextBeat = context.currentTime + 0.3;
    this.timer = window.setInterval(() => this.compose(), 120);
  }

  set(effects: boolean, music: boolean): void {
    this.effectsOn = effects;
    this.musicOn = music;
    if (!this.context) return;
    this.effects!.gain.setTargetAtTime(effects ? 0.5 : 0, this.context.currentTime, 0.05);
    this.tune!.gain.setTargetAtTime(music ? 0.16 : 0, this.context.currentTime, 0.3);
  }

  sleep(): void {
    void this.context?.suspend();
  }

  private note(out: AudioNode, frequency: number, start: number, length: number, loud: number, shape: OscillatorType = 'sine', slide = 1): void {
    const context = this.context!;
    const voice = context.createOscillator();
    const volume = context.createGain();
    voice.type = shape;
    voice.frequency.setValueAtTime(frequency, start);
    if (slide !== 1) voice.frequency.exponentialRampToValueAtTime(frequency * slide, start + length);
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(loud, start + 0.012);
    volume.gain.exponentialRampToValueAtTime(0.0008, start + length);
    voice.connect(volume).connect(out);
    voice.start(start);
    voice.stop(start + length + 0.05);
  }

  private wash(start: number, length: number, loud: number, from: number, to: number, sharp = 1): void {
    const context = this.context!;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const volume = context.createGain();
    source.buffer = this.noise;
    source.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = sharp;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + length);
    volume.gain.setValueAtTime(loud, start);
    volume.gain.exponentialRampToValueAtTime(0.0008, start + length);
    source.connect(filter).connect(volume).connect(this.effects!);
    source.start(start);
    source.stop(start + length);
  }

  play(effect: Effect): void {
    if (!this.context || !this.effectsOn) return;
    const out = this.effects!;
    const t = this.context.currentTime;
    const run = (steps: number[], gap: number, length: number, loud: number, shape: OscillatorType = 'triangle'): void => steps.forEach((s, i) => this.note(out, pitch(s, 523.25), t + i * gap, length, loud, shape));
    switch (effect) {
      case 'tap': return this.note(out, 660, t, 0.08, 0.25, 'triangle');
      case 'right': return run([0, 2, 4, 5], 0.075, 0.35, 0.3);
      case 'wrong': return [330, 277].forEach((f, i) => this.note(out, f, t + i * 0.13, 0.25, 0.22, 'triangle'));
      case 'coin': return run([5, 7], 0.06, 0.25, 0.22, 'square');
      case 'splash': return this.wash(t, 0.9, 0.8, 1800, 260, 0.7);
      case 'pour': this.wash(t, 0.5, 0.25, 500, 1300, 3); return this.note(out, 280, t, 0.5, 0.12, 'sine', 2.2);
      case 'claw': this.note(out, 180, t, 0.35, 0.3, 'square', 0.6); return this.wash(t + 0.2, 0.3, 0.4, 900, 300);
      case 'chest': this.note(out, 140, t, 0.4, 0.3, 'sawtooth', 1.6); return run([0, 2, 4, 5, 7], 0.09, 0.4, 0.22);
      case 'pop': return this.note(out, 420, t, 0.12, 0.35, 'sine', 2.4);
      case 'meow': this.note(out, 620, t, 0.18, 0.2, 'sawtooth', 1.35); return this.note(out, 830, t + 0.15, 0.32, 0.18, 'sawtooth', 0.6);
      case 'win': return run([0, 2, 4, 5, 4, 5, 7, 9], 0.11, 0.6, 0.28);
      case 'step': return this.wash(t, 0.07, 0.07, 900, 500);
      case 'launch': this.note(out, 70, t, 1.9, 0.3, 'sawtooth', 2.4); return this.wash(t, 2, 0.9, 260, 1500, 0.6);
      case 'thud': this.note(out, 150, t, 0.16, 0.4, 'sine', 0.5); return this.wash(t, 0.08, 0.2, 600, 200);
      case 'hoot': return [392, 349].forEach((f, i) => this.note(out, f, t + i * 0.22, 0.2, 0.26, 'sine', 0.92));
      case 'bubble': return this.note(out, 300 + Math.random() * 300, t, 0.1, 0.07, 'sine', 1.8);
    }
  }

  private compose(): void {
    const context = this.context!;
    if (context.state !== 'running' || !this.musicOn) {
      this.nextBeat = context.currentTime + 0.2;
      return;
    }
    const chords = [0, 3, -2, 1];
    while (this.nextBeat < context.currentTime + 0.3) {
      const bar = Math.floor(this.beat / 8);
      const root = chords[bar % 4]!;
      const place = this.beat % 8;
      if (place === 0) {
        for (const s of [root - 5, root, root + 2]) this.note(this.tune!, pitch(s), this.nextBeat, 2.6, 0.22, 'sine');
      }
      if (Math.random() < (place % 2 ? 0.35 : 0.7)) {
        this.at = Math.max(1, Math.min(10, this.at + Math.floor(Math.random() * 5) - 2));
        const f = pitch(this.at);
        this.note(this.tune!, f, this.nextBeat, 0.9, 0.34, 'triangle');
        this.note(this.tune!, f * 4, this.nextBeat, 0.12, 0.05, 'sine');
      }
      this.beat++;
      this.nextBeat += 0.32;
    }
  }

  dispose(): void {
    clearInterval(this.timer);
    void this.context?.close();
    this.context = null;
  }
}

export const sound = new Sound();

export function say(text: string): void {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const words = new SpeechSynthesisUtterance(
    text.replace(/−|-(?=\d)/g, 'minus ').replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/(\d+)\/(\d+)/g, '$1 over $2').replace(/√/g, 'the square root of ').replace(/²/g, ' squared').replace(/³/g, ' cubed'),
  );
  words.rate = 0.95;
  words.lang = 'en-NZ';
  speechSynthesis.speak(words);
}

export const hush = (): void => {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
};

// Zero-dependency procedural Web Audio API sound engines for both games

export class TrainAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private motorOsc1: OscillatorNode | null = null;
  private motorOsc2: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private clackTimer = 0;
  private initialized = false;

  unlock() {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer for air brake hiss & track clacks
      const bufSize = this.ctx.sampleRate * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // WAP-7 3-phase IGBT traction inverter hum
      this.motorGain = this.ctx.createGain();
      this.motorGain.gain.value = 0;
      const motorFilter = this.ctx.createBiquadFilter();
      motorFilter.type = 'bandpass';
      motorFilter.frequency.value = 420;
      motorFilter.Q.value = 1.8;

      this.motorOsc1 = this.ctx.createOscillator();
      this.motorOsc1.type = 'sawtooth';
      this.motorOsc1.frequency.value = 120;
      this.motorOsc2 = this.ctx.createOscillator();
      this.motorOsc2.type = 'triangle';
      this.motorOsc2.frequency.value = 240;

      this.motorOsc1.connect(motorFilter);
      this.motorOsc2.connect(motorFilter);
      motorFilter.connect(this.motorGain);
      this.motorGain.connect(this.masterGain);
      this.motorOsc1.start();
      this.motorOsc2.start();

      // Gentle ambient breeze/station bed
      const ambSrc = this.ctx.createBufferSource();
      ambSrc.buffer = this.noiseBuffer;
      ambSrc.loop = true;
      const ambFilter = this.ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 260;
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.04;
      ambSrc.connect(ambFilter);
      ambFilter.connect(this.ambientGain);
      this.ambientGain.connect(this.masterGain);
      ambSrc.start();

      // Horn setup (dual tone)
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      const hornFilter = this.ctx.createBiquadFilter();
      hornFilter.type = 'lowpass';
      hornFilter.frequency.value = 1400;
      this.hornGain.connect(hornFilter);
      hornFilter.connect(this.masterGain);

      this.hornOscA = this.ctx.createOscillator();
      this.hornOscA.type = 'sawtooth';
      this.hornOscB = this.ctx.createOscillator();
      this.hornOscB.type = 'sawtooth';
      this.hornOscA.connect(this.hornGain);
      this.hornOscB.connect(this.hornGain);
      this.hornOscA.start();
      this.hornOscB.start();

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
    if (muted && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  updateMotion(speedKmh: number, throttlePct: number, dt: number) {
    if (!this.initialized || !this.ctx || !this.motorGain || !this.motorOsc1 || !this.motorOsc2) return;
    const now = this.ctx.currentTime;
    const absSpeed = Math.abs(speedKmh);

    // Classic WAP-7 3-phase inverter pitch steps
    const pitch = 90 + Math.min(absSpeed * 3.8, 420) + throttlePct * 1.1;
    this.motorOsc1.frequency.setTargetAtTime(pitch, now, 0.12);
    this.motorOsc2.frequency.setTargetAtTime(pitch * 1.498, now, 0.12);
    const vol = absSpeed > 0.5 || throttlePct > 5 ? Math.min(0.11, 0.02 + (throttlePct / 100) * 0.06 + (absSpeed / 130) * 0.04) : 0.008;
    this.motorGain.gain.setTargetAtTime(vol, now, 0.12);

    // Rhythmic broad-gauge rail joint clack-clack
    if (absSpeed > 3) {
      const interval = Math.max(0.18, 13.0 / Math.max(absSpeed, 4));
      this.clackTimer += dt;
      if (this.clackTimer >= interval) {
        this.clackTimer -= interval;
        this.playTrackClack(Math.min(1, absSpeed / 70));
      }
    }
  }

  private playTrackClack(intensity: number) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.085].forEach((offset, idx) => {
      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = idx === 0 ? 520 : 460;
      filter.Q.value = 3.2;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.14 * intensity, now + offset + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain!);
      src.start(now + offset);
      src.stop(now + offset + 0.08);
    });
  }

  setHorn(mode: 'low' | 'high' | null) {
    if (!this.initialized) this.unlock();
    if (!this.ctx || !this.hornGain || !this.hornOscA || !this.hornOscB) return;
    const now = this.ctx.currentTime;
    if (!mode || this.muted) {
      this.hornGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    // Authentic Indian Railways twin-tone pneumatic chords (WAP-7 iconic LT/HT)
    const f1 = mode === 'low' ? 185 : 311;
    const f2 = mode === 'low' ? 233 : 392;
    this.hornOscA.frequency.setTargetAtTime(f1, now, 0.02);
    this.hornOscB.frequency.setTargetAtTime(f2, now, 0.02);
    this.hornGain.gain.setTargetAtTime(0.32, now, 0.04);
  }

  playBrakeHiss(duration = 0.7) {
    if (!this.initialized) this.unlock();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  playDoorChime(opening: boolean) {
    if (!this.initialized) this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = opening ? [523, 659] : [659, 440];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.14);
      g.gain.linearRampToValueAtTime(0.16, now + i * 0.14 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.25);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.28);
    });
    this.playBrakeHiss(0.45);
  }

  playAnnouncement(hindiText: string, englishText: string, lang: 'both' | 'hi' | 'en' = 'both', onCaption?: (text: string, l: 'hi' | 'en' | null) => void) {
    if (!this.initialized) this.unlock();
    // Play iconic Indian Railways 4-note station chime
    if (this.ctx && this.masterGain && !this.muted) {
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 659.25];
      notes.forEach((f, i) => {
        const osc = this.ctx!.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = f;
        const g = this.ctx!.createGain();
        g.gain.setValueAtTime(0.001, now + i * 0.22);
        g.gain.linearRampToValueAtTime(0.22, now + i * 0.22 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.22 + 0.55);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(now + i * 0.22);
        osc.stop(now + i * 0.22 + 0.6);
      });
    }

    const speakSeq = async () => {
      const canSpeak = !this.muted && typeof window !== 'undefined' && 'speechSynthesis' in window;
      if (canSpeak) window.speechSynthesis.cancel();

      const speakOne = (text: string, voiceLang: string, code: 'hi' | 'en') =>
        new Promise<void>((resolve) => {
          onCaption?.(text, code);
          if (!canSpeak) {
            window.setTimeout(resolve, 3600);
            return;
          }
          try {
            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = voiceLang;
            utter.rate = 0.96;
            const voices = window.speechSynthesis.getVoices();
            const match = voices.find((v) => v.lang.toLowerCase().startsWith(code === 'hi' ? 'hi' : 'en-in'))
              || voices.find((v) => v.lang.toLowerCase().startsWith(code === 'hi' ? 'hi' : 'en'));
            if (match) utter.voice = match;
            let settled = false;
            const done = () => {
              if (!settled) {
                settled = true;
                resolve();
              }
            };
            utter.onend = done;
            utter.onerror = done;
            window.speechSynthesis.speak(utter);
            window.setTimeout(done, 6500);
          } catch {
            window.setTimeout(resolve, 3000);
          }
        });

      await new Promise((r) => window.setTimeout(r, 950));
      if (lang === 'both' || lang === 'hi') {
        await speakOne(hindiText, 'hi-IN', 'hi');
      }
      if (lang === 'both' || lang === 'en') {
        await speakOne(englishText, 'en-IN', 'en');
      }
      onCaption?.('', null);
    };

    void speakSeq();
  }

  dispose() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}

export class PlowAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private scrapeGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private lastPopTime = 0;

  unlock() {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.4;
      this.masterGain.connect(this.ctx.destination);

      // Soft snow-scraping noise bed
      const bufSize = this.ctx.sampleRate * 1.5;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const scrapeSrc = this.ctx.createBufferSource();
      scrapeSrc.buffer = noiseBuf;
      scrapeSrc.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.8;
      this.scrapeGain = this.ctx.createGain();
      this.scrapeGain.gain.value = 0;
      scrapeSrc.connect(filter);
      filter.connect(this.scrapeGain);
      this.scrapeGain.connect(this.masterGain);
      scrapeSrc.start();

      // Cozy pickup truck engine purr
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.03;
      const engFilter = this.ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 240;
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 58;
      this.engineOsc.connect(engFilter);
      engFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();

      this.initialized = true;
    } catch {
      // unavailable
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.4, this.ctx.currentTime, 0.04);
    }
  }

  updateDriving(speedNorm: number, plowing: boolean, drifting: boolean) {
    if (!this.initialized || !this.ctx || !this.scrapeGain || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    const pitch = 52 + speedNorm * 68 + (drifting ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(pitch, now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.02 + speedNorm * 0.06, now, 0.08);
    const scrapeTarget = plowing ? 0.08 + speedNorm * 0.14 : drifting ? 0.06 * speedNorm : 0;
    this.scrapeGain.gain.setTargetAtTime(scrapeTarget, now, 0.06);
  }

  playSnowPop(multiplier: number) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPopTime < 0.075) return;
    this.lastPopTime = now;

    // Playful ascending pentatonic marimba pop
    const scale = [392, 440, 493.88, 587.33, 659.25, 783.99, 880, 987.77];
    const idx = Math.min(scale.length - 1, Math.max(0, Math.floor(multiplier - 1)));
    const freq = scale[idx] * (0.97 + Math.random() * 0.06);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.08);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playDriftCash(combo: number) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = combo >= 3 ? [523, 659, 784, 1046] : [523, 659, 784];
    notes.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.055);
      g.gain.linearRampToValueAtTime(0.18, now + i * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.3);
    });
  }

  playTruckHorn() {
    if (!this.initialized) this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [330, 415].forEach((f) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      const flt = this.ctx!.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 1100;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.03);
      g.gain.setValueAtTime(0.14, now + 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.42);
    });
  }

  playUpgradeChime() {
    if (!this.initialized) this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.2, now + i * 0.07 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.35);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.38);
    });
  }

  dispose() {
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}

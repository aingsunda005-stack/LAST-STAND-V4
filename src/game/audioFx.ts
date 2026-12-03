type ActiveMusicTrack = 'none' | 'intro' | 'loading' | 'first_blood' | 'lobby';

class SoundController {
  private ctx: AudioContext | null = null;
  private _muted = false;
  public masterVolume = 0.85;
  public musicVolume = 0.55;
  public sfxVolume = 0.85;

  private musicInterval: number | null = null;
  private activeTrack: ActiveMusicTrack = 'none';
  private musicStep = 0;
  private musicDuckScale = 1.0;

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(val: boolean) {
    this._muted = val;
    if (val) {
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (this._muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public applyVolumes(master: number, music: number, sfx: number): void {
    this.masterVolume = Math.max(0, Math.min(1, master));
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
  }

  public playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gain = 0.08,
    isMusic = false,
    slideToFreq?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const duck = isMusic ? this.musicDuckScale : 1.0;
    const volScale = this.masterVolume * (isMusic ? this.musicVolume : this.sfxVolume) * duck;
    const effectiveGain = gain * volScale;
    if (effectiveGain <= 0.0005) return;

    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideToFreq && slideToFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, ctx.currentTime + duration);
    }
    amp.gain.setValueAtTime(effectiveGain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  private clearMusicInterval(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public stopAllMusic(): void {
    this.activeTrack = 'none';
    this.musicDuckScale = 1.0;
    this.clearMusicInterval();
  }

  public fadeOutMusic(durationMs = 650, onDone?: () => void): void {
    const startScale = this.musicDuckScale;
    const steps = 10;
    let tick = 0;
    const timer = window.setInterval(() => {
      tick += 1;
      this.musicDuckScale = Math.max(0, startScale * (1 - tick / steps));
      if (tick >= steps) {
        window.clearInterval(timer);
        this.stopAllMusic();
        onDone?.();
      }
    }, Math.max(25, Math.round(durationMs / steps)));
  }

  public startIntroMusic(): void {
    if (this.activeTrack === 'intro') return;
    this.stopAllMusic();
    this.activeTrack = 'intro';
    this.musicDuckScale = 1.0;
    this.musicStep = 0;
    const droneNotes = [73.42, 87.31, 82.41, 65.41];
    const shimmerNotes = [293.66, 329.63, 392.0, 440.0];

    this.musicInterval = window.setInterval(() => {
      if (this.activeTrack !== 'intro' || this._muted || this.musicVolume <= 0.01) return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      const d = droneNotes[Math.floor(this.musicStep / 2) % droneNotes.length];
      this.playTone(d, 0.9, 'sawtooth', 0.022, true);
      const s = shimmerNotes[this.musicStep % shimmerNotes.length];
      this.playTone(s, 0.65, 'sine', 0.016, true);
      this.musicStep += 1;
    }, 640);
  }

  public stopIntroMusic(): void {
    if (this.activeTrack === 'intro') this.stopAllMusic();
  }

  public startLoadingAmbient(): void {
    if (this.activeTrack === 'loading') return;
    this.stopAllMusic();
    this.activeTrack = 'loading';
    this.musicDuckScale = 1.0;
    this.musicStep = 0;
    const pulse = [92.5, 92.5, 110, 98];

    this.musicInterval = window.setInterval(() => {
      if (this.activeTrack !== 'loading' || this._muted || this.musicVolume <= 0.01) return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      const n = pulse[this.musicStep % pulse.length];
      this.playTone(n, 0.55, 'triangle', 0.025, true);
      if (this.musicStep % 4 === 0) {
        this.playTone(660, 0.14, 'sine', 0.01, true);
      }
      this.musicStep += 1;
    }, 580);
  }

  public stopLoadingAmbient(): void {
    if (this.activeTrack === 'loading') this.stopAllMusic();
  }

  public startFirstBloodMusic(): void {
    if (this.activeTrack === 'first_blood') return;
    this.stopAllMusic();
    this.activeTrack = 'first_blood';
    this.musicDuckScale = 1.0;
    this.musicStep = 0;
    const bass = [73.42, 73.42, 87.31, 73.42, 65.41, 73.42, 98.0, 82.41];
    const lead = [293.66, 349.23, 329.63, 261.63];

    this.musicInterval = window.setInterval(() => {
      if (this.activeTrack !== 'first_blood' || this._muted || this.musicVolume <= 0.01) return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      const b = bass[this.musicStep % bass.length];
      this.playTone(b, 0.36, 'sawtooth', 0.028, true);
      if (this.musicStep % 2 === 0) {
        this.playTone(55, 0.12, 'sine', 0.04, true, 36);
      }
      if (this.musicStep % 4 === 0) {
        const l = lead[(this.musicStep / 4) % lead.length];
        this.playTone(l, 0.72, 'triangle', 0.02, true);
      }
      this.musicStep += 1;
    }, 420);
  }

  public stopFirstBloodMusic(): void {
    if (this.activeTrack === 'first_blood') this.stopAllMusic();
  }

  public startLobbyMusic(): void {
    if (this.activeTrack === 'lobby') return;
    this.stopAllMusic();
    this.activeTrack = 'lobby';
    this.musicDuckScale = 1.0;
    this.musicStep = 0;
    const bassNotes = [110, 110, 130.81, 146.83, 110, 110, 98.0, 123.47];
    const padNotes = [220, 261.63, 293.66, 329.63];

    this.musicInterval = window.setInterval(() => {
      if (this.activeTrack !== 'lobby' || this._muted || this.musicVolume <= 0.01) return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      const b = bassNotes[this.musicStep % bassNotes.length];
      this.playTone(b, 0.42, 'triangle', 0.032, true);
      if (this.musicStep % 2 === 0) {
        const p = padNotes[(this.musicStep / 2) % padNotes.length];
        this.playTone(p, 0.85, 'sine', 0.022, true);
      }
      this.musicStep += 1;
    }, 520);
  }

  public stopLobbyMusic(): void {
    if (this.activeTrack === 'lobby') this.stopAllMusic();
  }

  public unlockAudio(): void {
    this.ensureContext();
  }

  public playIntroLogoSound(): void {
    this.playTone(62, 0.7, 'sawtooth', 0.08, false, 110);
    setTimeout(() => this.playTone(220, 0.5, 'triangle', 0.06, false, 440), 220);
    setTimeout(() => this.playTone(587.33, 0.65, 'sine', 0.075), 540);
  }

  public playLoginButtonSound(): void {
    this.playTone(460, 0.055, 'triangle', 0.065);
    setTimeout(() => this.playTone(680, 0.07, 'sine', 0.05), 35);
  }

  public playAuthSuccessSound(): void {
    this.playTone(440, 0.12, 'triangle', 0.075);
    setTimeout(() => this.playTone(554.37, 0.14, 'triangle', 0.075), 80);
    setTimeout(() => this.playTone(659.25, 0.18, 'triangle', 0.085), 160);
    setTimeout(() => this.playTone(880, 0.28, 'sine', 0.09), 240);
  }

  public playClick(): void {
    this.playTone(540, 0.05, 'triangle', 0.045);
  }

  public playPurchase(): void {
    this.playTone(523.25, 0.09, 'triangle', 0.07);
    setTimeout(() => this.playTone(659.25, 0.09, 'triangle', 0.07), 70);
    setTimeout(() => this.playTone(783.99, 0.16, 'triangle', 0.08), 140);
  }

  public playEmoteChime(): void {
    this.playTone(440, 0.1, 'sine', 0.06);
    setTimeout(() => this.playTone(587.33, 0.14, 'triangle', 0.065), 80);
  }

  public playJump(): void {
    this.playTone(320, 0.14, 'triangle', 0.1);
    setTimeout(() => this.playTone(210, 0.22, 'sine', 0.08), 55);
  }

  public playParachuteOpen(): void {
    this.playTone(180, 0.09, 'sawtooth', 0.06);
    setTimeout(() => this.playTone(440, 0.18, 'triangle', 0.09), 60);
  }

  public playLand(): void {
    this.playTone(115, 0.16, 'triangle', 0.11);
  }

  public playZoneWarning(): void {
    this.playTone(620, 0.12, 'square', 0.04);
    setTimeout(() => this.playTone(760, 0.16, 'square', 0.04), 140);
  }

  public playWinnerFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.24, 'triangle', 0.09), idx * 110);
    });
  }

  public playGunshot(heavy = false): void {
    this.playTone(heavy ? 110 : 175, heavy ? 0.14 : 0.08, 'sawtooth', heavy ? 0.11 : 0.075);
    setTimeout(() => this.playTone(heavy ? 68 : 95, 0.07, 'square', 0.05), 18);
  }

  public playReload(): void {
    this.playTone(280, 0.06, 'triangle', 0.05);
    setTimeout(() => this.playTone(420, 0.07, 'triangle', 0.06), 120);
  }

  public playHitmarker(): void {
    this.playTone(980, 0.045, 'triangle', 0.06);
  }
}

export const audioFx = new SoundController();

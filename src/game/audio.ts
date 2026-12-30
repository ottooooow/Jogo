/**
 * Áudio procedural via Web Audio API (sem arquivos MP3 externos).
 * Inclui batimento cardíaco pela tensão, giz riscando, caixinha de música
 * desafinada, coleta/instalação de peças, erro barulhento e vitória/derrota.
 */

export class AudioPesadelo {
  private ctx: AudioContext | null = null;
  private mutado = false;
  private timerBatida = 0;
  private timerCaixinha = 2.8;
  private gainGiz: GainNode | null = null;
  private filtroGiz: BiquadFilterNode | null = null;
  private indiceNota = 0;

  private readonly notasCaixinha = [523.25, 493.88, 392.0, 369.99, 440.0, 349.23, 311.13, 392.0];

  public desbloquear(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.iniciarLoopGiz();
  }

  public setMutado(m: boolean): void {
    this.mutado = m;
    if (this.gainGiz && this.ctx) {
      this.gainGiz.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  public isMutado(): boolean {
    return this.mutado;
  }

  private iniciarLoopGiz(): void {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (Math.sin(i * 0.015) > 0.1 ? 0.8 : 0.25);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filtro = this.ctx.createBiquadFilter();
    filtro.type = 'bandpass';
    filtro.frequency.value = 1800;
    filtro.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filtro);
    filtro.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();

    this.filtroGiz = filtro;
    this.gainGiz = gain;
  }

  public atualizar(dt: number, tensao: number, ativo: boolean): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (!ativo || this.mutado) {
      this.gainGiz?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    if (this.gainGiz && this.filtroGiz) {
      const alvoVol = tensao > 0.15 ? (tensao - 0.15) * 0.095 : 0;
      this.gainGiz.gain.setTargetAtTime(alvoVol, now, 0.08);
      this.filtroGiz.frequency.setTargetAtTime(1400 + tensao * 1600, now, 0.1);
    }

    if (tensao > 0.12) {
      const intervalo = 0.95 - tensao * 0.56;
      this.timerBatida -= dt;
      if (this.timerBatida <= 0) {
        this.tocarBatidaCoracao(0.12 + tensao * 0.26);
        this.timerBatida = intervalo;
      }
    }

    this.timerCaixinha -= dt;
    if (this.timerCaixinha <= 0) {
      this.tocarNotaCaixinha();
      this.timerCaixinha = 2.6 + Math.random() * 1.9;
    }
  }

  private tocarBatidaCoracao(volume: number): void {
    if (!this.ctx || this.mutado) return;
    const t = this.ctx.currentTime;
    const pulso = (offset: number, freq: number, vol: number) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + offset);
      osc.frequency.exponentialRampToValueAtTime(34, t + offset + 0.14);
      gain.gain.setValueAtTime(0.001, t + offset);
      gain.gain.linearRampToValueAtTime(vol, t + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.18);
    };
    pulso(0, 74, volume);
    pulso(0.15, 62, volume * 0.7);
  }

  private tocarNotaCaixinha(): void {
    if (!this.ctx || this.mutado) return;
    const t = this.ctx.currentTime;
    const freqBase = this.notasCaixinha[this.indiceNota % this.notasCaixinha.length];
    this.indiceNota++;
    const freq = freqBase * (1 + (Math.random() - 0.5) * 0.032);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.028, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 1.35);
    osc.connect(gain);
    gain.connect(this.ctx!.destination);
    osc.start(t);
    osc.stop(t + 1.4);
  }

  public tocarPasso(agachado: boolean): void {
    if (!this.ctx || this.mutado || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const pitch = (agachado ? 105 : 145) * (0.92 + Math.random() * 0.16);
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.07);
    gain.gain.setValueAtTime(agachado ? 0.028 : 0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public tocarPulo(): void {
    if (!this.ctx || this.mutado || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.13);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public tocarPegarPeca(): void {
    if (!this.ctx || this.mutado || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const notas = [440, 660];
    notas.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.07);
      g.gain.setValueAtTime(0.09, t + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.07 + 0.16);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t + idx * 0.07);
      osc.stop(t + idx * 0.07 + 0.18);
    });
  }

  public tocarAcertoTeste(): void {
    if (!this.ctx || this.mutado || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.09);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public tocarErroBarulho(): void {
    if (!this.ctx || this.mutado || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.25);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public tocarPecaInstalada(): void {
    if (!this.ctx || this.mutado || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [392, 523.25, 659.25].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.08);
      g.gain.setValueAtTime(0.1, t + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.08 + 0.22);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t + idx * 0.08);
      osc.stop(t + idx * 0.08 + 0.24);
    });
  }

  public tocarAvisoAtaque(): void {
    if (!this.ctx || this.mutado || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.36);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.085, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.44);
  }

  public tocarDano(): void {
    if (!this.ctx || this.mutado || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.28);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.35);
  }

  public tocarVitoria(): void {
    if (!this.ctx || this.mutado || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.12);
      g.gain.setValueAtTime(0.12, t + idx * 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.12 + 0.4);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t + idx * 0.12);
      osc.stop(t + idx * 0.12 + 0.42);
    });
  }

  public tocarCliqueCamera(): void {
    if (!this.ctx || this.mutado || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.06);
    gain.gain.setValueAtTime(0.04, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public descartar(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

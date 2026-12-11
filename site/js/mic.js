// Microfone com supressão de ruído (navegador + RNNoise em WebAssembly) e efeito de voz plugável.
import { prepararCtx, criarEfeito } from './efeitos.js';
let ctxGlobal = null;
export function audioCtx() {
  if (!ctxGlobal) ctxGlobal = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000, latencyHint: 'interactive' });
  if (ctxGlobal.state === 'suspended') ctxGlobal.resume();
  return ctxGlobal;
}
export class Microfone {
  constructor() { this.efeitoId = 'natural'; this.ruidoIA = localStorage.getItem('dub_ruidoIA') !== '0'; }
  async abrir() {
    if (this.stream) return this;
    const ctx = this.ctx = audioCtx(); await prepararCtx(ctx);
    this.bruto = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    this.fonte = ctx.createMediaStreamSource(this.bruto);
    this.pre = ctx.createGain();
    this.pos = ctx.createGain();
    this.analisador = ctx.createAnalyser(); this.analisador.fftSize = 512;
    this.destino = ctx.createMediaStreamDestination();
    this.pos.connect(this.analisador); this.pos.connect(this.destino);
    await this.montarRuido();
    this.setEfeito(this.efeitoId);
    this.stream = this.destino.stream;
    return this;
  }
  async montarRuido() {
    try { this.fonte.disconnect(); } catch { }
    if (this.rn) { try { this.rn.disconnect(); this.rn.destroy?.(); } catch { } this.rn = null; }
    if (this.ruidoIA) {
      try {
        const m = await import('/vendor/ruido.js');
        if (!Microfone.wasm) Microfone.wasm = await m.loadRnnoise({ url: '/vendor/rnnoise.wasm', simdUrl: '/vendor/rnnoise_simd.wasm' });
        if (!Microfone.workletOk) { await this.ctx.audioWorklet.addModule('/vendor/rnnoise-worklet.js'); Microfone.workletOk = true; }
        this.rn = new m.RnnoiseWorkletNode(this.ctx, { wasmBinary: Microfone.wasm, maxChannels: 1 });
        this.fonte.connect(this.rn).connect(this.pre); this.rnAtivo = true; return;
      } catch (e) { console.warn('RNNoise indisponível, usando só o filtro do navegador', e); this.rnAtivo = false; }
    }
    this.fonte.connect(this.pre);
  }
  async setRuidoIA(v) { this.ruidoIA = v; localStorage.setItem('dub_ruidoIA', v ? '1' : '0'); if (this.fonte) await this.montarRuido(); }
  setEfeito(id) {
    this.efeitoId = id; if (!this.ctx) return;
    try { this.pre.disconnect(); } catch { }
    this.efeito?.desligar();
    this.efeito = criarEfeito(this.ctx, id);
    this.pre.connect(this.efeito.entrada); this.efeito.saida.connect(this.pos);
  }
  nivel() { if (!this.analisador) return 0; const a = new Uint8Array(this.analisador.fftSize); this.analisador.getByteTimeDomainData(a); let m = 0; for (const v of a) m = Math.max(m, Math.abs(v - 128)); return m / 128; }
  monitor(on) { if (on) { this.mon ||= this.ctx.createGain(); this.mon.gain.value = .9; this.pos.connect(this.mon).connect(this.ctx.destination); } else if (this.mon) { try { this.pos.disconnect(this.mon); this.mon.disconnect(); } catch { } } }
  gravador() {
    const tipos = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
    const mimeType = tipos.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
    return new MediaRecorder(this.stream, mimeType ? { mimeType, audioBitsPerSecond: 64000 } : undefined);
  }
  fechar() { this.bruto?.getTracks().forEach(t => t.stop()); this.stream = null; this.efeito?.desligar(); }
}

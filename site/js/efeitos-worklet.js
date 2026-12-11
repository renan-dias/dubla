// Processadores de áudio próprios: mudança de tom granular e redutor de bits (8 bits).
class PitchShift extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'ratio', defaultValue: 1, minValue: 0.25, maxValue: 4 }]; }
  constructor() { super(); this.N = 4096; this.buf = new Float32Array(this.N); this.w = 0; this.fase = 0; this.janela = 1024; }
  process(inputs, outputs, params) {
    const inp = inputs[0][0], out = outputs[0][0]; if (!out) return true;
    const ratio = params.ratio[0]; const N = this.N, J = this.janela, buf = this.buf;
    for (let i = 0; i < out.length; i++) {
      buf[this.w] = inp ? inp[i] : 0;
      // duas cabeças de leitura defasadas meia janela, com crossfade senoidal
      this.fase = (this.fase + (1 - ratio) + J) % J;
      let s = 0;
      for (let k = 0; k < 2; k++) {
        const d = (this.fase + k * J / 2) % J; const pos = (this.w - d - 64 + N * 2) % N;
        const i0 = Math.floor(pos), f = pos - i0; const a = buf[i0 % N], b = buf[(i0 + 1) % N];
        const g = Math.sin(Math.PI * d / J); s += (a + (b - a) * f) * g * g;
      }
      out[i] = s; this.w = (this.w + 1) % N;
    }
    for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
    return true;
  }
}
class Bitcrusher extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'bits', defaultValue: 5 }, { name: 'reducao', defaultValue: 8 }]; }
  constructor() { super(); this.h = 0; this.c = 0; }
  process(inputs, outputs, params) {
    const inp = inputs[0][0], out = outputs[0][0]; if (!out) return true;
    const passo = Math.pow(0.5, params.bits[0]), red = Math.max(1, params.reducao[0] | 0);
    for (let i = 0; i < out.length; i++) { if (this.c++ % red === 0) this.h = passo * Math.floor((inp ? inp[i] : 0) / passo + 0.5); out[i] = this.h; }
    for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
    return true;
  }
}
registerProcessor('pitch-shift', PitchShift);
registerProcessor('bitcrusher', Bitcrusher);

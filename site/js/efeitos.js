// Cadeias de efeitos de voz com Web Audio. Usadas na chamada de voz e na gravação das falas.
const prontos = new WeakMap();
export async function prepararCtx(ctx) {
  if (!prontos.has(ctx)) prontos.set(ctx, ctx.audioWorklet.addModule('/js/efeitos-worklet.js'));
  await prontos.get(ctx);
}
function impulso(ctx, seg, decai) {
  const n = Math.floor(ctx.sampleRate * seg), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decai); }
  return b;
}
function curva(k) { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return c; }
const filtro = (ctx, type, f, q = 0.7, g = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b; };
const ganho = (ctx, v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
const tom = (ctx, r) => { const n = new AudioWorkletNode(ctx, 'pitch-shift', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] }); n.parameters.get('ratio').value = r; return n; };
const distorcao = (ctx, k) => { const w = ctx.createWaveShaper(); w.curve = curva(k); w.oversample = '2x'; return w; };
const reverb = (ctx, seg, dec) => { const c = ctx.createConvolver(); c.buffer = impulso(ctx, seg, dec); return c; };
function cadeia(...nos) { for (let i = 0; i < nos.length - 1; i++) nos[i].connect(nos[i + 1]); return nos; }
function anel(ctx, freq) { // modulação em anel: multiplica a voz por uma senoide
  const g = ganho(ctx, 0), o = ctx.createOscillator(); o.frequency.value = freq; o.connect(g.gain); o.start(); return { in: g, out: g, osc: o };
}

export function criarEfeito(ctx, id) {
  const entrada = ganho(ctx, 1), saida = ganho(ctx, 1), oscs = [];
  const seco = (v) => { const g = ganho(ctx, v); entrada.connect(g).connect(saida); };
  switch (id) {
    case 'radio': cadeia(entrada, filtro(ctx, 'highpass', 500), filtro(ctx, 'lowpass', 3200), filtro(ctx, 'peaking', 1500, 1, 6), distorcao(ctx, 3), ganho(ctx, .8), saida); break;
    case 'eco': { seco(1); const d = ctx.createDelay(1); d.delayTime.value = .32; const fb = ganho(ctx, .42); const w = ganho(ctx, .55); entrada.connect(d); d.connect(fb).connect(d); d.connect(w).connect(saida); break; }
    case 'grave': cadeia(entrada, tom(ctx, .78), filtro(ctx, 'lowshelf', 220, .7, 5), ganho(ctx, 1.1), saida); break;
    case 'telefone': { const c = ctx.createDynamicsCompressor(); cadeia(entrada, filtro(ctx, 'highpass', 400), filtro(ctx, 'lowpass', 3000), distorcao(ctx, 6), c, ganho(ctx, .9), saida); break; }
    case 'megafone': cadeia(entrada, filtro(ctx, 'highpass', 700), filtro(ctx, 'peaking', 2000, 1.2, 9), distorcao(ctx, 40), filtro(ctx, 'lowpass', 4200), ganho(ctx, .55), saida); break;
    case 'esquilo': cadeia(entrada, tom(ctx, 1.65), filtro(ctx, 'highshelf', 3000, .7, 3), saida); break;
    case 'caverna': { seco(.6); cadeia(entrada, reverb(ctx, 3.8, 1.6), ganho(ctx, .9), saida); const d = ctx.createDelay(1); d.delayTime.value = .45; const fb = ganho(ctx, .3); entrada.connect(d); d.connect(fb).connect(d); d.connect(ganho(ctx, .3)).connect(saida); break; }
    case 'robo': { const a = anel(ctx, 55); oscs.push(a.osc); const d = ctx.createDelay(.1); d.delayTime.value = .011; const fb = ganho(ctx, .55);
      cadeia(entrada, filtro(ctx, 'highpass', 200), a.in); a.out.connect(d); d.connect(fb).connect(d); a.out.connect(saida); d.connect(ganho(ctx, .7)).connect(saida); break; }
    case 'monstro': cadeia(entrada, tom(ctx, .6), distorcao(ctx, 18), filtro(ctx, 'lowpass', 2400), filtro(ctx, 'lowshelf', 180, .7, 6), ganho(ctx, .8), saida); break;
    case 'alien': { const p = tom(ctx, 1.28); const a = anel(ctx, 420); oscs.push(a.osc); entrada.connect(p); p.connect(ganho(ctx, .6)).connect(saida); p.connect(a.in); a.out.connect(ganho(ctx, .6)).connect(saida);
      const d = ctx.createDelay(.1); d.delayTime.value = .02; const lfo = ctx.createOscillator(); lfo.frequency.value = 3; const lg = ganho(ctx, .006); lfo.connect(lg).connect(d.delayTime); lfo.start(); oscs.push(lfo); p.connect(d).connect(ganho(ctx, .5)).connect(saida); break; }
    case 'fantasma': { const p = tom(ctx, 1.12); const trem = ganho(ctx, .7); const lfo = ctx.createOscillator(); lfo.frequency.value = 6; const lg = ganho(ctx, .3); lfo.connect(lg).connect(trem.gain); lfo.start(); oscs.push(lfo);
      cadeia(entrada, filtro(ctx, 'highpass', 350), p, trem); trem.connect(ganho(ctx, .5)).connect(saida); trem.connect(reverb(ctx, 4.5, 2.2)).connect(ganho(ctx, 1)).connect(saida);
      const d = ctx.createDelay(1); d.delayTime.value = .27; const fb = ganho(ctx, .45); trem.connect(d); d.connect(fb).connect(d); d.connect(ganho(ctx, .35)).connect(saida); break; }
    case 'oitobits': { const b = new AudioWorkletNode(ctx, 'bitcrusher', { outputChannelCount: [1] }); b.parameters.get('bits').value = 4; b.parameters.get('reducao').value = 10;
      cadeia(entrada, tom(ctx, 1.18), filtro(ctx, 'highpass', 300), b, filtro(ctx, 'lowpass', 5000), ganho(ctx, .7), saida); break; }
    case 'coral': { seco(.7); const rv = reverb(ctx, 1.8, 2.5); rv.connect(ganho(ctx, .5)).connect(saida);
      for (const [r, dt, g] of [[.94, .021, .5], [1.06, .033, .5], [.5, .015, .35], [1.12, .047, .3], [.89, .057, .3]]) { const p = tom(ctx, r); const d = ctx.createDelay(.2); d.delayTime.value = dt; const gg = ganho(ctx, g); cadeia(entrada, p, d, gg); gg.connect(saida); gg.connect(rv); } break; }
    case 'demonio': { const rv = reverb(ctx, 2.8, 2); for (const [r, g] of [[.55, .9], [.8, .45]]) { const p = tom(ctx, r); cadeia(entrada, p, distorcao(ctx, 12), ganho(ctx, g), filtro(ctx, 'lowpass', 2600)).at(-1).connect(saida); p.connect(rv); }
      rv.connect(ganho(ctx, .6)).connect(saida); break; }
    default: entrada.connect(saida);
  }
  return { entrada, saida, desligar() { try { entrada.disconnect(); } catch { } oscs.forEach(o => { try { o.stop(); } catch { } }); } };
}

// Análise de áudio no navegador: separar voz x fundo, marcar falas automaticamente e (opcional) transcrever.
let ctxA = null;
const ctxAnalise = () => (ctxA ||= new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 44100 }));

export async function decodificar(arquivoOuUrl) {
  const ab = arquivoOuUrl instanceof Blob ? await arquivoOuUrl.arrayBuffer() : await (await fetch(arquivoOuUrl)).arrayBuffer();
  return await ctxAnalise().decodeAudioData(ab);
}

// WAV PCM 16 bits (mono ou estéreo) com reamostragem simples
export function wav(canais, srIn, srOut = srIn) {
  const n = Math.floor(canais[0].length * srOut / srIn), nc = canais.length;
  const buf = new ArrayBuffer(44 + n * nc * 2), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * nc * 2, true); str(8, 'WAVE'); str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true);
  v.setUint32(24, srOut, true); v.setUint32(28, srOut * nc * 2, true); v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * nc * 2, true);
  let o = 44; const r = srIn / srOut;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const s = Math.max(-1, Math.min(1, canais[c][Math.floor(i * r)] || 0)); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
  return new Blob([buf], { type: 'audio/wav' });
}
const canaisDe = (ab) => Array.from({ length: ab.numberOfChannels }, (_, i) => ab.getChannelData(i));

// --- Separação por IA (MDX-Net em ONNX, roda no navegador; modelo baixado do Hugging Face uma vez e guardado em cache) ---
export async function separarIA(arquivo, aoProgresso) {
  const m = await import('/vendor/separacao.js');
  const sep = m.createSeparator('UVR-MDX-NET-Voc_FT', { common: { onProgress: (p) => aoProgresso?.(p), logLevel: 'warn' }, mdx: { executionProviders: ['webgpu', 'wasm'] } });
  aoProgresso?.({ stage: 'loading-model', fraction: 0 });
  await sep.loadModel();
  const url = URL.createObjectURL(arquivo);
  const stems = await sep.separate(url);
  URL.revokeObjectURL(url);
  // a biblioteca devolve primeiro a faixa secundária (Instrumental) e depois a primária (Vocals) — conferido em teste
  const [a, b] = stems;
  const [fundo, voz] = await Promise.all([decodificar(a), decodificar(b)]);
  return { voz, fundo, metodo: 'ia-mdx' };
}

// --- Alternativa rápida: cancelamento do canal central (voz costuma estar mixada no centro) ---
export async function separarRapido(ab) {
  const sr = ab.sampleRate, n = ab.length;
  const L = ab.getChannelData(0), R = ab.numberOfChannels > 1 ? ab.getChannelData(1) : L;
  let corr = 0, eL = 0, eR = 0; for (let i = 0; i < n; i += 7) { corr += L[i] * R[i]; eL += L[i] * L[i]; eR += R[i] * R[i]; }
  const mono = corr / Math.sqrt(eL * eR + 1e-9) > 0.985;
  const off = new OfflineAudioContext(2, n, sr);
  const src = off.createBufferSource(); src.buffer = ab;
  // lado = (L-R)/2 mantém o que é estéreo (música, ambiente); graves e agudos do meio são preservados por filtros
  const split = off.createChannelSplitter(2), merge = off.createChannelMerger(2);
  src.connect(split);
  const inv = off.createGain(); inv.gain.value = -1;
  const lado = off.createGain(); lado.gain.value = 0.7;
  split.connect(lado, 0); split.connect(inv, 1); inv.connect(lado);
  const meio = off.createGain(); meio.gain.value = 0.5; split.connect(meio, 0); split.connect(meio, 1);
  const grave = off.createBiquadFilter(); grave.type = 'lowpass'; grave.frequency.value = 160; meio.connect(grave);
  const agudo = off.createBiquadFilter(); agudo.type = 'highpass'; agudo.frequency.value = 9000; meio.connect(agudo);
  const g2 = off.createGain(); g2.gain.value = 0.8; grave.connect(g2); agudo.connect(g2);
  const ladoInv = off.createGain(); ladoInv.gain.value = -1; lado.connect(ladoInv);
  lado.connect(merge, 0, 0); ladoInv.connect(merge, 0, 1); g2.connect(merge, 0, 0); g2.connect(merge, 0, 1);
  merge.connect(off.destination); src.start();
  const fundo = await off.startRendering();
  // estimativa da voz: meio na faixa da fala
  const off2 = new OfflineAudioContext(1, n, sr); const s2 = off2.createBufferSource(); s2.buffer = ab;
  const hp = off2.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180; const lp = off2.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4000;
  s2.connect(hp).connect(lp).connect(off2.destination); s2.start();
  const voz = await off2.startRendering();
  return { voz, fundo, metodo: mono ? 'centro-mono' : 'centro', aviso: mono ? 'O áudio deste vídeo é mono: o cancelamento central não consegue separar a voz. Use a separação por IA.' : null };
}

// --- Marcação automática: detecção de atividade de voz + sugestão de quem fala (agrupamento por timbre) ---
export function marcarAuto(voz, nPers = 2, opc = {}) {
  const sr = voz.sampleRate, x = voz.getChannelData(0), hop = Math.round(sr * 0.02), win = hop * 2;
  const nF = Math.floor((x.length - win) / hop); if (nF < 10) return [];
  const en = new Float32Array(nF);
  for (let f = 0; f < nF; f++) { let s = 0; const o = f * hop; for (let i = 0; i < win; i++) s += x[o + i] * x[o + i]; en[f] = 10 * Math.log10(s / win + 1e-10); }
  const ord = [...en].sort((a, b) => a - b); const piso = ord[Math.floor(nF * 0.15)], topo = ord[Math.floor(nF * 0.97)];
  const lim = piso + Math.max(6, (topo - piso) * (opc.sens ?? 0.35)), limBaixo = lim - 4;
  // histerese
  const fala = new Uint8Array(nF); let on = false;
  for (let f = 0; f < nF; f++) { if (!on && en[f] > lim) on = true; else if (on && en[f] < limBaixo) on = false; fala[f] = on ? 1 : 0; }
  let segs = []; let ini = -1;
  for (let f = 0; f <= nF; f++) { if (f < nF && fala[f]) { if (ini < 0) ini = f; } else if (ini >= 0) { segs.push([ini, f]); ini = -1; } }
  const t = (f) => f * hop / sr;
  segs = segs.map(([a, b]) => [t(a) - 0.08, t(b) + 0.12]);
  // une pausas curtas e descarta ruídos
  const unidos = []; for (const s of segs) { const u = unidos.at(-1); if (u && s[0] - u[1] < (opc.pausa ?? 0.35)) u[1] = s[1]; else unidos.push([...s]); }
  let res = unidos.filter(s => s[1] - s[0] >= 0.35);
  // quebra falas longas (> 7 s) no ponto mais silencioso
  const out = [];
  for (const s of res) {
    const st = [s]; while (st.length) { const [a, b] = st.pop(); if (b - a <= 7) { out.push([a, b]); continue; }
      const fa = Math.floor((a + 2) * sr / hop), fb = Math.floor((b - 2) * sr / hop); let mi = fa; for (let f = fa; f < fb; f++) if (en[f] < en[mi]) mi = f; const tm = t(mi); st.push([tm + .05, b], [a, tm - .05]); }
  }
  out.sort((a, b) => a[0] - b[0]);
  // características de timbre por fala: tom médio (autocorrelação) + brilho
  const feats = out.map(([a, b]) => tracos(x, sr, a, b));
  const grupos = kmeans(feats, Math.min(nPers, out.length));
  return out.map(([a, b], i) => ({ id: 'f' + Math.random().toString(36).slice(2, 8), ini: +Math.max(0, a).toFixed(2), fim: +b.toFixed(2), grupo: grupos[i], texto: '' }));
}
function tracos(x, sr, a, b) {
  const i0 = Math.floor(a * sr), i1 = Math.min(x.length, Math.floor(b * sr)); const N = 1024; const tons = [], brilhos = [];
  for (let o = i0; o + N < i1; o += N) {
    let e = 0; for (let i = 0; i < N; i++) e += x[o + i] * x[o + i]; if (e / N < 1e-5) continue;
    let best = 0, lag = 0; for (let l = Math.floor(sr / 400); l < Math.floor(sr / 70); l++) { let s = 0; for (let i = 0; i < N - l; i += 2) s += x[o + i] * x[o + i + l]; if (s > best) { best = s; lag = l; } }
    if (lag && best / e > 0.3) tons.push(sr / lag);
    let zc = 0; for (let i = 1; i < N; i++) if ((x[o + i] >= 0) !== (x[o + i - 1] >= 0)) zc++; brilhos.push(zc / N);
  }
  const med = (v) => v.length ? v.sort((p, q) => p - q)[Math.floor(v.length / 2)] : 0;
  return [Math.log2((med(tons) || 150) / 100) * 2, med(brilhos) * 20];
}
function kmeans(pts, k) {
  if (k <= 1 || !pts.length) return pts.map(() => 0);
  const ord = pts.map((p, i) => [p[0], i]).sort((a, b) => a[0] - b[0]);
  let cent = Array.from({ length: k }, (_, j) => [...pts[ord[Math.floor((j + .5) * ord.length / k)][1]]]);
  let lab = pts.map(() => 0);
  for (let it = 0; it < 25; it++) {
    lab = pts.map(p => { let m = 0, d = Infinity; cent.forEach((c, j) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2; if (dd < d) { d = dd; m = j; } }); return m; });
    cent = cent.map((c, j) => { const g = pts.filter((_, i) => lab[i] === j); return g.length ? [g.reduce((s, p) => s + p[0], 0) / g.length, g.reduce((s, p) => s + p[1], 0) / g.length] : c; });
  }
  return lab;
}

// --- Transcrição opcional (Whisper tiny no navegador via transformers.js; ~40 MB na primeira vez) ---
export async function transcrever(voz, falas, aoProgresso) {
  const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1');
  const asr = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', { progress_callback: (p) => p.status === 'progress' && aoProgresso?.(p.progress / 100 * 0.5) });
  const sr = 16000, src = voz.getChannelData(0), r = voz.sampleRate / sr;
  for (let i = 0; i < falas.length; i++) {
    const f = falas[i]; const a = Math.floor(f.ini * voz.sampleRate), b = Math.floor(f.fim * voz.sampleRate);
    const n = Math.floor((b - a) / r); const seg = new Float32Array(n); for (let j = 0; j < n; j++) seg[j] = src[a + Math.floor(j * r)] || 0;
    try { const out = await asr(seg, { chunk_length_s: 30 }); f.texto = (out.text || '').trim(); } catch (e) { console.warn(e); }
    aoProgresso?.(0.5 + 0.5 * (i + 1) / falas.length);
  }
  return falas;
}

// Forma de onda resumida para desenhar a linha do tempo
export function picos(ab, n = 2000) {
  const x = ab.getChannelData(0), passo = Math.max(1, Math.floor(x.length / n)), p = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = 0; const o = i * passo; for (let j = 0; j < passo; j += 4) m = Math.max(m, Math.abs(x[o + j] || 0)); p[i] = m; }
  return p;
}
export { canaisDe };

// Tela (vídeo próprio ou YouTube) + mesa de som sincronizada pelo relógio do Web Audio.
import { audioCtx } from './mic.js';

let ytApi = null;
function carregarYT() {
  return (ytApi ||= new Promise((ok) => { if (window.YT?.Player) return ok(window.YT); window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s); }));
}
export function idYouTube(url) {
  const m = String(url || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([a-zA-Z0-9_-]{11})/); return m ? m[1] : (/^[a-zA-Z0-9_-]{11}$/.test(url) ? url : null);
}

export class Tela {
  constructor(el, cena) { this.el = el; this.cena = cena; this.yt = !!cena.youtube_id && !cena.video_url; }
  async carregar() {
    this.el.querySelectorAll('video,.yt').forEach(n => n.remove());
    if (this.yt) {
      const YT = await carregarYT(); const div = document.createElement('div'); div.className = 'yt'; const alvo = document.createElement('div'); div.appendChild(alvo); this.el.prepend(div);
      await new Promise((ok) => {
        this.player = new YT.Player(alvo, { videoId: this.cena.youtube_id, playerVars: { controls: 0, disablekb: 1, modestbranding: 1, rel: 0, playsinline: 1, iv_load_policy: 3, fs: 0 },
          events: { onReady: () => { this.player.mute(); this.player.setVolume(100); ok(); } } });
        setTimeout(ok, 12000);
      });
      this.duracao = this.player?.getDuration?.() || this.cena.duracao;
    } else {
      const v = this.video = document.createElement('video'); v.playsInline = true; v.muted = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = this.cena.video_url;
      this.el.prepend(v);
      await new Promise((ok) => { v.onloadedmetadata = ok; v.onerror = ok; setTimeout(ok, 15000); });
      this.duracao = v.duration || this.cena.duracao;
    }
    return this;
  }
  get tempo() { return this.yt ? (this.player?.getCurrentTime?.() || 0) : (this.video?.currentTime || 0); }
  seek(t) { if (this.yt) this.player?.seekTo(t, true); else if (this.video) this.video.currentTime = t; }
  play() { if (this.yt) this.player?.playVideo(); else this.video?.play().catch(() => { }); }
  pause() { if (this.yt) this.player?.pauseVideo(); else this.video?.pause(); }
  taxa(r) { if (!this.yt && this.video) this.video.playbackRate = r; }
  // áudio original do vídeo: só usado quando não há trilha de fundo separada (YouTube ou vídeo sem separação)
  somOriginal(on, vol = 100) { if (this.yt) { if (!this.player) return; on ? this.player.unMute() : this.player.mute(); this.player.setVolume(vol); } else if (this.video) { this.video.muted = !on; this.video.volume = vol / 100; } }
  destruir() { try { this.player?.destroy(); } catch { } this.video?.pause(); }
}

const cacheBuf = new Map();
export async function buffer(url) {
  if (!url) return null;
  if (!cacheBuf.has(url)) cacheBuf.set(url, fetch(url).then(r => { if (!r.ok) throw new Error('baixar ' + r.status); return r.arrayBuffer(); }).then(ab => audioCtx().decodeAudioData(ab)).catch(e => { cacheBuf.delete(url); console.warn('áudio', url, e); return null; }));
  return cacheBuf.get(url);
}

// Toca um trecho [desde, ate] com: vídeo mudo + fundo separado + falas gravadas + voz original nos papéis sem dono.
export class Mixagem {
  constructor(tela, cena) { this.tela = tela; this.cena = cena; this.nos = []; this.timers = []; }
  async preparar({ fundo = true, vozOriginal = true } = {}) {
    this.fundoBuf = fundo && this.cena.fundo_url ? await buffer(this.cena.fundo_url) : null;
    this.vozBuf = vozOriginal && this.cena.voz_url ? await buffer(this.cena.voz_url) : null;
    return this;
  }
  // linhas: [{buf, ini, fim, ofs, ganho}]; originais: [{ini, fim}] trechos onde a voz original deve soar
  tocar({ desde, ate, linhas = [], originais = [], atraso = 0.15, quandoCtx, aoFim, volFundo = 1, duck = true }) {
    this.parar();
    const ctx = audioCtx(); const T = quandoCtx ?? ctx.currentTime + atraso; this.T = T; this.desde = desde; this.ate = ate;
    const mestre = ctx.createGain(); mestre.connect(ctx.destination); this.nos.push(mestre);
    const fonte = (buf, quando, ofs, dur, g = 1) => { if (!buf) return null; const s = ctx.createBufferSource(); s.buffer = buf; const gg = ctx.createGain(); gg.gain.value = g; s.connect(gg).connect(mestre);
      const q = Math.max(quando, ctx.currentTime); const o = ofs + (q - quando); if (o >= buf.duration) return null; s.start(q, Math.max(0, o), dur ? Math.max(0.01, dur - (q - quando)) : undefined); this.nos.push(s, gg); return gg; };
    if (this.fundoBuf) fonte(this.fundoBuf, T, desde, ate - desde, volFundo);
    if (this.vozBuf && originais.length) {
      const g = fonte(this.vozBuf, T, desde, ate - desde, 0);
      if (g) for (const o of originais) { const a = Math.max(o.ini, desde), b = Math.min(o.fim, ate); if (b <= a) continue; g.gain.setValueAtTime(0, T + a - desde - 0.03); g.gain.linearRampToValueAtTime(1, T + a - desde); g.gain.setValueAtTime(1, T + b - desde); g.gain.linearRampToValueAtTime(0, T + b - desde + 0.06); }
    }
    for (const l of linhas) { if (!l.buf || l.fim < desde || l.ini > ate) continue; const quando = T + (l.ini - desde); fonte(l.buf, quando, l.ofs, Math.min(l.buf.duration, (ate - l.ini) + l.ofs + 1), l.ganho ?? 1.4); }
    // sem trilha separada: usa o som do próprio vídeo e abaixa durante as falas (ducking)
    const semFundo = !this.fundoBuf;
    this.tela.seek(desde);
    const ini = () => {
      this.tela.play(); this.tela.somOriginal(semFundo, 100);
      if (semFundo && duck) {
        const cues = linhas.filter(l => l.buf);
        const passo = () => { const t = this.tempo(); const dentro = cues.some(l => t >= l.ini - 0.1 && t <= l.fim + 0.1); this.tela.somOriginal(true, dentro ? 6 : 100); };
        this.timers.push(setInterval(passo, 100));
      }
    };
    const ms = Math.max(0, (T - ctx.currentTime) * 1000);
    this.timers.push(setTimeout(ini, ms));
    // correção de deriva do vídeo em relação ao relógio de áudio
    this.timers.push(setInterval(() => {
      const esperado = this.tempo(); if (ctx.currentTime < T) return; const real = this.tela.tempo; const d = real - esperado;
      if (Math.abs(d) > (this.tela.yt ? 0.45 : 0.25)) this.tela.seek(esperado + 0.05); else if (!this.tela.yt) this.tela.taxa(d > 0.06 ? 0.97 : d < -0.06 ? 1.03 : 1);
    }, 400));
    this.timers.push(setTimeout(() => { this.parar(); aoFim?.(); }, ms + (ate - desde) * 1000 + 150));
    return T;
  }
  tempo() { const ctx = audioCtx(); return this.desde + Math.max(0, ctx.currentTime - this.T); }
  parar() { this.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); this.timers = []; for (const n of this.nos) { try { n.stop?.(); } catch { } try { n.disconnect(); } catch { } } this.nos = []; this.tela.pause(); this.tela.taxa?.(1); this.tela.somOriginal(false); }
}

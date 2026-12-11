// Chamada de voz em malha (WebRTC P2P). Sinalização pelo nosso backend (polling), STUN público e gratuito.
// Sem servidor TURN: em redes muito restritas (algumas redes móveis/corporativas) a conexão direta pode falhar.
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
export class ChamadaVoz {
  constructor({ eu, enviar, mic, aoMudar }) { this.eu = eu; this.enviar = enviar; this.mic = mic; this.aoMudar = aoMudar; this.peers = new Map(); this.ligada = false; this.mudo = false; this.volumes = {}; this.silenciados = {}; }
  async ligar() { await this.mic.abrir(); if (!this.envio) this.envio = new MediaStream(this.mic.stream.getAudioTracks().map(t => t.clone())); this.ligada = true; this.aplicarMudo(); }
  desligar() { this.ligada = false; for (const id of [...this.peers.keys()]) this.fechar(id); }
  setMudo(v) { this.mudo = v; this.aplicarMudo(); }
  // a chamada usa uma cópia da trilha: mutar/pausar a chamada não silencia a gravação
  aplicarMudo() { this.envio?.getAudioTracks().forEach(t => t.enabled = !this.mudo && !this.pausada); }
  pausar(v) { this.pausada = v; this.aplicarMudo(); } // durante a gravação de uma fala
  // participantes = ids com voz ligada e presentes
  sincronizar(participantes) {
    if (!this.ligada) return;
    const alvo = new Set(participantes.filter(j => j !== this.eu));
    for (const id of [...this.peers.keys()]) if (!alvo.has(id)) this.fechar(id);
    for (const id of alvo) if (!this.peers.has(id) && this.eu < id) this.criar(id, true);
  }
  criar(id, iniciador) {
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const p = { pc, audio: new Audio(), nivel: 0, iniciador, criado: Date.now() }; p.audio.autoplay = true; p.audio.playsInline = true;
    this.peers.set(id, p);
    this.envio.getAudioTracks().forEach(t => pc.addTrack(t, this.envio));
    pc.ontrack = (ev) => { p.audio.srcObject = ev.streams[0]; p.audio.volume = this.silenciados[id] ? 0 : (this.volumes[id] ?? 1); p.audio.play().catch(() => { }); this.medir(id, ev.streams[0]); this.aoMudar?.(); };
    pc.onconnectionstatechange = () => {
      this.aoMudar?.();
      if (pc.connectionState === 'failed') { this.fechar(id); if (this.eu < id) setTimeout(() => this.ligada && !this.peers.has(id) && this.criar(id, true), 2500); }
    };
    if (iniciador) this.oferecer(id);
    return p;
  }
  async juntarIce(pc) {
    if (pc.iceGatheringState === 'complete') return;
    await new Promise(ok => { const f = () => pc.iceGatheringState === 'complete' && ok(); pc.addEventListener('icegatheringstatechange', f); setTimeout(ok, 2500); });
  }
  async oferecer(id) {
    const p = this.peers.get(id); if (!p) return;
    await p.pc.setLocalDescription(await p.pc.createOffer()); await this.juntarIce(p.pc);
    this.enviar(id, { tipo: 'offer', sdp: p.pc.localDescription.sdp });
  }
  async receber(de, d) {
    if (!this.ligada) return;
    try {
      if (d.tipo === 'offer') {
        if (this.peers.has(de)) this.fechar(de);
        const p = this.criar(de, false);
        await p.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
        await p.pc.setLocalDescription(await p.pc.createAnswer()); await this.juntarIce(p.pc);
        this.enviar(de, { tipo: 'answer', sdp: p.pc.localDescription.sdp });
      } else if (d.tipo === 'answer') {
        const p = this.peers.get(de); if (p && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp });
      }
    } catch (e) { console.warn('sinal', e); }
  }
  medir(id, stream) {
    try { const ctx = this.mic.ctx; const a = ctx.createAnalyser(); a.fftSize = 256; ctx.createMediaStreamSource(stream).connect(a); const b = new Uint8Array(256);
      const p = this.peers.get(id); if (p) p.analisador = a; p && (p.ler = () => { a.getByteTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v - 128)); return m / 128; }); } catch { }
  }
  falando(id) { const p = this.peers.get(id); return p?.ler ? p.ler() > 0.08 : false; }
  estado(id) { return this.peers.get(id)?.pc.connectionState || null; }
  setVolume(id, v) { this.volumes[id] = v; const p = this.peers.get(id); if (p) p.audio.volume = this.silenciados[id] ? 0 : v; }
  silenciar(id, v) { this.silenciados[id] = v; this.setVolume(id, this.volumes[id] ?? 1); }
  fechar(id) { const p = this.peers.get(id); if (!p) return; try { p.pc.close(); } catch { } p.audio.srcObject = null; this.peers.delete(id); this.aoMudar?.(); }
  // reconecta pares travados (sem resposta)
  vigiar() { for (const [id, p] of this.peers) if (p.iniciador && p.pc.connectionState !== 'connected' && Date.now() - p.criado > 12000) { this.fechar(id); this.criar(id, true); } }
}

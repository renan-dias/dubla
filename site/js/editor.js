// Estúdio de cenas: enviar vídeo/YouTube, separar voz x fundo, marcar falas (manual ou automático) e salvar.
import { topo, api, $, $$, esc, fmtT, convidado, aviso, ICONE, sessao } from './comum.js';
import { Tela, idYouTube, buffer } from './motor.js';
import { audioCtx } from './mic.js';
import * as A from './analise.js';
import { upload } from '/vendor/blob.js';

const CORES = ['#e8b04b', '#4fa3d9', '#e05a47', '#7bc96f', '#b07be0', '#e07bb4', '#4fd1c5', '#f08a3c'];
const uid = () => Math.random().toString(36).slice(2, 8);
const E = { cena: null, arquivo: null, mix: null, voz: null, fundo: null, picos: null, sel: null, zoom: 60, scroll: 0, pendente: {}, meu: true };
const s = await topo('/editor');
const params = new URLSearchParams(location.search);

// ---------- início: escolher a fonte ----------
function telaInicial() {
  $('#inicio').innerHTML = `<div class="centro"><div class="letreiro"><span class="lampadas"></span><h1 style="font-size:clamp(2rem,5vw,3.4rem)">ESTÚDIO DE CENAS</h1></div>
    <p style="margin:18px auto;max-width:640px">Monte uma cena para dublar: envie um vídeo, cole um link do YouTube ou copie uma cena da biblioteca. Depois defina os personagens e marque as falas.</p></div>
    <div class="grade g3" style="margin-top:20px">
      <label class="painel fonte-op"><h2>Enviar do PC</h2><p class="mut">MP4, WebM ou MOV até 80 MB e 3 minutos. A voz original é separada da trilha de fundo aqui no seu navegador.</p><input type="file" id="arq" accept="video/*" class="oculto"><span class="btn ouro">Escolher vídeo</span></label>
      <div class="painel fonte-op"><h2>Link do YouTube</h2><p class="mut">O YouTube não libera o áudio para separação: no jogo, o som original é abaixado durante as falas. A marcação é manual.</p><input id="yt" placeholder="https://youtube.com/watch?v=..."><button class="btn ouro" id="bYt" style="margin-top:8px">Usar este vídeo</button></div>
      <a class="painel fonte-op" href="/biblioteca" style="text-decoration:none;color:inherit"><h2>Da biblioteca</h2><p class="mut">Escolha uma cena pública e use "Editar uma cópia" para criar sua versão.</p><span class="btn">Abrir biblioteca</span></a>
    </div>
    <div class="painel" style="margin-top:20px"><h3>Minhas cenas</h3><div id="minhas" class="grade g4"><p class="mut">Carregando...</p></div></div>`;
  $('#arq').onchange = (ev) => { const f = ev.target.files[0]; if (f) novaDeArquivo(f); };
  $('#bYt').onclick = () => { const id = idYouTube($('#yt').value.trim()); if (!id) return aviso('Link do YouTube inválido.', true); abrir({ titulo: 'Cena do YouTube', fonte: 'youtube', youtube_id: id, personagens: persPadrao(), falas: [] }); };
  api('/api/cenas?minhas=1&chave=' + convidado().chave).then(r => { $('#minhas').innerHTML = r.cenas.length ? r.cenas.map(c => `<a class="cartaz" href="/editor?id=${c.id}" style="text-decoration:none;color:inherit"><div class="capa" style="background-image:url('${esc(c.thumb || '/img/poster.jpg')}')"></div><div class="info"><b>${esc(c.titulo)}</b><span class="peq mut">${c.nfalas} falas ${c.publica ? '· pública' : ''}</span></div></a>`).join('') : '<p class="mut">Nenhuma cena ainda.</p>'; });
}
const persPadrao = () => [{ id: 'p' + uid(), nome: 'Personagem 1', cor: CORES[0] }, { id: 'p' + uid(), nome: 'Personagem 2', cor: CORES[1] }];

async function novaDeArquivo(f) {
  if (f.size > 80 * 1024 * 1024) return aviso('Vídeo muito grande (máx. 80 MB). Corte um trecho menor.', true);
  E.arquivo = f; const url = URL.createObjectURL(f);
  await abrir({ titulo: f.name.replace(/\.[^.]+$/, '').slice(0, 60), fonte: 'upload', video_url: url, personagens: persPadrao(), falas: [] });
  if ((E.tela.duracao || 0) > 185) aviso('O vídeo tem mais de 3 minutos: as partidas ficam melhores com 30 a 90 segundos.', true, 6000);
  try { E.mix = await A.decodificar(f); E.picos = A.picos(E.mix); desenhar(); } catch (e) { aviso('Não consegui ler o áudio deste vídeo no navegador.', true); }
  painelSeparacao();
}

async function abrir(cena, meu = true) {
  E.cena = cena; E.meu = meu; $('#inicio').classList.add('oculto'); $('#ed').classList.remove('oculto');
  $('#titulo').value = cena.titulo || ''; $('#creditos').value = cena.creditos || ''; $('#publica').checked = !!cena.publica;
  $('#fonteSelo').textContent = { upload: 'Vídeo enviado', youtube: 'YouTube', biblioteca: 'Biblioteca' }[cena.fonte] || '';
  E.tela = new Tela($('#tela'), cena); await E.tela.carregar(); E.cena.duracao = E.tela.duracao || cena.duracao || 60;
  if (E.tela.video) { E.tela.video.muted = false; E.tela.video.addEventListener('ended', () => pausar()); }
  desenharPers(); painelSeparacao(); ajustarCanvas(); desenhar(); laco();
  if (cena.voz_url) buffer(cena.voz_url).then(b => { if (b) { E.voz = b; E.picos = A.picos(b); desenhar(); } });
  if (cena.fundo_url) buffer(cena.fundo_url).then(b => { E.fundo = b; });
}

// ---------- separação ----------
function painelSeparacao() {
  const c = E.cena; const el = $('#pSep');
  if (c.fonte === 'youtube') { el.innerHTML = `<h3 style="margin:0">Voz e trilha de fundo</h3><p class="peq mut">Vídeos do YouTube tocam dentro do player do YouTube, que não libera o áudio para o jogo. Por isso não dá para separar a voz: na partida, o som original fica abaixado (quase mudo) durante cada fala e volta ao normal entre as falas. Para separar de verdade, baixe um vídeo que você tenha direito de usar e envie pelo PC.</p>`; $('#bAuto').disabled = true; $('#bTrans').disabled = true; return; }
  const feito = E.fundo || c.fundo_url;
  el.innerHTML = `<h3 style="margin:0">Voz e trilha de fundo</h3>
    <p class="peq mut">Tira as vozes originais e mantém música e efeitos, para a dublagem cair por cima. ${feito ? `<b style="color:var(--verde)">Separação pronta (${esc(E.metodo || c.separacao || 'ok')}).</b>` : ''}</p>
    ${E.arquivo ? `<div class="linha"><button class="btn ouro" id="bIA">Separar com IA (melhor)</button><button class="btn" id="bRap">Separação rápida</button></div>
    <p class="peq mut" style="margin-top:6px">IA: modelo MDX-Net (UVR) rodando no seu navegador, ~67 MB baixados na primeira vez; leva de 1 a 5 minutos por minuto de vídeo, mais rápido em PC com placa de vídeo. Rápida: cancela o canal central do estéreo, instantânea, mas deixa resíduos e não funciona em áudio mono.</p>` : (c.fonte === 'biblioteca' ? '' : '<p class="peq mut">Para separar de novo, envie o vídeo outra vez.</p>')}
    <div class="progresso oculto" id="progSep" style="margin-top:8px"><i></i></div><div class="peq mono" id="sepMsg"></div>`;
  $('#bIA')?.addEventListener('click', () => separar('ia'));
  $('#bRap')?.addEventListener('click', () => separar('rapida'));
}
async function separar(tipo) {
  if (!E.mix) return aviso('O áudio ainda não foi lido.', true);
  const prog = $('#progSep'), msg = $('#sepMsg'); prog.classList.remove('oculto'); $$('#pSep button').forEach(b => b.disabled = true);
  const t0 = performance.now();
  try {
    let r;
    if (tipo === 'ia') {
      r = await A.separarIA(E.arquivo, (p) => { const etapa = { 'loading-model': 'Baixando/carregando o modelo', demixing: 'Separando as vozes', 'writing-output': 'Montando as trilhas' }[p.stage] || p.stage;
        const base = { 'loading-model': 0, demixing: 0.1, 'writing-output': 0.95 }[p.stage] ?? 0; const peso = { 'loading-model': 0.1, demixing: 0.85, 'writing-output': 0.05 }[p.stage] ?? 0;
        prog.firstElementChild.style.width = ((base + peso * (p.fraction || 0)) * 100) + '%'; msg.textContent = `${etapa}${p.totalChunks ? ` (${p.chunk}/${p.totalChunks})` : ''}...`; });
    } else { msg.textContent = 'Cancelando o canal central...'; prog.firstElementChild.style.width = '50%'; r = await A.separarRapido(E.mix); if (r.aviso) aviso(r.aviso, true, 8000); }
    E.voz = r.voz; E.fundo = r.fundo; E.metodo = r.metodo; E.picos = A.picos(r.voz);
    E.pendente.fundo = A.wav(A.canaisDe(r.fundo), r.fundo.sampleRate, 32000);
    E.pendente.voz = A.wav([r.voz.getChannelData(0)], r.voz.sampleRate, 16000);
    prog.firstElementChild.style.width = '100%'; msg.textContent = `Pronto em ${((performance.now() - t0) / 1000).toFixed(0)} s. Use "Ouvir: só o fundo" para conferir.`;
    $('#ouvir').value = 'fundo'; desenhar(); setTimeout(painelSeparacao, 2500);
  } catch (e) { console.error(e); msg.textContent = ''; aviso('A separação falhou: ' + e.message + (tipo === 'ia' ? ' — tente a separação rápida.' : ''), true, 8000); $$('#pSep button').forEach(b => b.disabled = false); }
}

// ---------- personagens ----------
function desenharPers() {
  const c = E.cena; $('#persLista').innerHTML = c.personagens.map((p, i) => `<div class="pers-ed"><input type="color" value="${p.cor}" data-cor="${i}"><input value="${esc(p.nome)}" data-nome="${i}" maxlength="30"><span class="peq mut" style="white-space:nowrap">${c.falas.filter(f => f.p === p.id).length} falas</span><button class="btn peq icone" data-rm="${i}" title="Remover">✕</button></div>`).join('');
  $$('[data-cor]').forEach(el => el.oninput = () => { c.personagens[+el.dataset.cor].cor = el.value; desenhar(); });
  $$('[data-nome]').forEach(el => el.oninput = () => { c.personagens[+el.dataset.nome].nome = el.value; desenhar(); });
  $$('[data-rm]').forEach(el => el.onclick = () => { if (c.personagens.length <= 1) return aviso('A cena precisa de pelo menos um personagem.', true); const p = c.personagens.splice(+el.dataset.rm, 1)[0]; c.falas = c.falas.filter(f => f.p !== p.id); desenharPers(); ajustarCanvas(); desenhar(); });
}
$('#bAddPers').onclick = () => { const c = E.cena; if (c.personagens.length >= 16) return; c.personagens.push({ id: 'p' + uid(), nome: 'Personagem ' + (c.personagens.length + 1), cor: CORES[c.personagens.length % CORES.length] }); desenharPers(); ajustarCanvas(); desenhar(); };

// ---------- marcação automática / transcrição ----------
$('#sens').oninput = (ev) => $('#sensV').textContent = ev.target.value + '%';
$('#bAuto').onclick = () => {
  const base = E.voz || E.mix; if (!base) return aviso('Envie um vídeo (ou separe a voz) antes da marcação automática.', true);
  if (!E.voz) aviso('Sem separação, a detecção usa o áudio completo (música pode virar fala). Separe a voz para um resultado melhor.', false, 6000);
  if (E.cena.falas.length && !confirm('Substituir as falas atuais pelas marcações automáticas?')) return;
  const ps = E.cena.personagens; const r = A.marcarAuto(base, ps.length, { sens: +$('#sens').value / 100 });
  E.cena.falas = r.map(f => ({ id: f.id, p: ps[f.grupo % ps.length].id, ini: f.ini, fim: f.fim, texto: '' }));
  aviso(`${r.length} falas marcadas. Revise quem fala cada uma.`); desenharPers(); desenhar();
};
$('#bTrans').onclick = async () => {
  const base = E.voz || E.mix; if (!base || !E.cena.falas.length) return aviso('Marque as falas primeiro.', true);
  const prog = $('#progAuto'); prog.classList.remove('oculto'); $('#bTrans').disabled = true;
  try { await A.transcrever(base, E.cena.falas, (x) => prog.firstElementChild.style.width = (x * 100) + '%'); aviso('Transcrição pronta (texto no idioma original; ajuste ou traduza à vontade).'); selecionar(E.sel); }
  catch (e) { aviso('Transcrição indisponível: ' + e.message, true); } finally { $('#bTrans').disabled = false; setTimeout(() => prog.classList.add('oculto'), 1500); }
};

// ---------- reprodução ----------
let fonteAudio = null, tocando = false;
function tocar() {
  const ctx = audioCtx(); const modo = $('#ouvir').value; const t = E.tela.tempo;
  if (modo !== 'original' && !E.tela.yt) { const buf = modo === 'fundo' ? E.fundo : E.voz; E.tela.somOriginal(false); if (buf) { fonteAudio = ctx.createBufferSource(); fonteAudio.buffer = buf; fonteAudio.connect(ctx.destination); fonteAudio.start(ctx.currentTime + 0.05, t); } }
  else E.tela.somOriginal(true, 100);
  E.tela.play(); tocando = true; $('#bPlay').innerHTML = ICONE.pause;
}
function pausar() { E.tela.pause(); try { fonteAudio?.stop(); } catch { } fonteAudio = null; tocando = false; $('#bPlay').innerHTML = ICONE.play; }
$('#bPlay').innerHTML = ICONE.play; $('#bPlay').onclick = () => tocando ? pausar() : tocar();
$('#ouvir').onchange = () => { if (tocando) { pausar(); tocar(); } };
function irPara(t) { const tocava = tocando; if (tocava) pausar(); E.tela.seek(Math.max(0, Math.min(E.cena.duracao, t))); if (tocava) setTimeout(tocar, 60); desenhar(); }

// ---------- linha do tempo ----------
const cv = $('#cv'), g = cv.getContext('2d'); const ONDA = 56, REG = 18, FAIXA = 34;
function ajustarCanvas() { const dpr = devicePixelRatio || 1; const h = REG + ONDA + E.cena.personagens.length * FAIXA + 8; cv.style.height = h + 'px'; cv.width = cv.clientWidth * dpr; cv.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); }
addEventListener('resize', () => { if (E.cena) { ajustarCanvas(); desenhar(); } });
$('#zoom').oninput = (ev) => { E.zoom = +ev.target.value; desenhar(); };
const xDe = (t) => (t - E.scroll) * E.zoom; const tDe = (x) => x / E.zoom + E.scroll;
function desenhar() {
  if (!E.cena) return; const W = cv.clientWidth, H = parseFloat(cv.style.height); const c = E.cena;
  g.fillStyle = '#0b0a0f'; g.fillRect(0, 0, W, H);
  // régua
  g.fillStyle = '#16131b'; g.fillRect(0, 0, W, REG); g.fillStyle = '#8d8a83'; g.font = '10px DM Sans';
  const passo = E.zoom > 150 ? 1 : E.zoom > 50 ? 5 : 10;
  for (let t = Math.floor(E.scroll / passo) * passo; xDe(t) < W; t += passo) { const x = xDe(t); g.fillRect(x, REG - 6, 1, 6); g.fillText(fmtT(t).replace(/\.\d$/, ''), x + 3, 11); }
  // forma de onda
  if (E.picos) { g.fillStyle = 'rgba(232,176,75,.55)'; const n = E.picos.length, dur = c.duracao; for (let x = 0; x < W; x++) { const t = tDe(x); if (t < 0 || t > dur) continue; const v = E.picos[Math.floor(t / dur * n)] || 0; const h = Math.min(1, v * 1.6) * (ONDA - 8); g.fillRect(x, REG + ONDA / 2 - h / 2, 1, h || 1); } }
  else { g.fillStyle = '#3a3540'; g.fillText(c.fonte === 'youtube' ? 'YouTube: sem forma de onda (marque ouvindo e usando M)' : 'Forma de onda aparece após ler o áudio', 8, REG + ONDA / 2 + 4); }
  // faixas
  c.personagens.forEach((p, i) => {
    const y = REG + ONDA + i * FAIXA; g.fillStyle = i % 2 ? '#0f0d14' : '#121017'; g.fillRect(0, y, W, FAIXA);
    for (const f of c.falas.filter(f => f.p === p.id)) {
      const x0 = xDe(f.ini), x1 = xDe(f.fim); if (x1 < 0 || x0 > W) continue;
      g.fillStyle = p.cor + (E.sel === f.id ? 'ff' : 'b0'); g.beginPath(); g.roundRect(x0, y + 4, Math.max(3, x1 - x0), FAIXA - 8, 5); g.fill();
      if (E.sel === f.id) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      g.save(); g.beginPath(); g.rect(x0, y, x1 - x0, FAIXA); g.clip(); g.fillStyle = '#111'; g.font = '600 11px DM Sans'; g.fillText(f.texto || p.nome, x0 + 5, y + FAIXA / 2 + 4); g.restore();
    }
    g.fillStyle = p.cor; g.font = '700 10px DM Sans'; g.fillText(p.nome.toUpperCase(), 4, y + 11);
  });
  // cursor
  const xp = xDe(E.tela?.tempo || 0); g.fillStyle = '#ff3b3b'; g.fillRect(xp - 1, 0, 2, H);
  if (E.marcando) { g.fillStyle = 'rgba(255,59,59,.3)'; g.fillRect(xDe(E.marcando.ini), REG + ONDA, xp - xDe(E.marcando.ini), H); }
}
function laco() {
  const t = E.tela?.tempo || 0; $('#tempo').textContent = fmtT(t);
  if (tocando) { const W = cv.clientWidth; const x = xDe(t); if (x > W * 0.85 || x < 0) E.scroll = Math.max(0, t - (W * 0.15) / E.zoom); }
  const f = E.cena?.falas.find(f => t >= f.ini && t <= f.fim); const leg = $('#leg');
  if (f) { const p = E.cena.personagens.find(p => p.id === f.p); leg.innerHTML = `<small style="color:${p?.cor}">${esc(p?.nome || '')}</small>${esc(f.texto || '')}`; leg.classList.remove('oculto'); } else leg.classList.add('oculto');
  desenhar(); requestAnimationFrame(laco);
}
let arr = null;
function pontoDe(ev) { const r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }
function faixaDe(y) { const i = Math.floor((y - REG - ONDA) / FAIXA); return i >= 0 && i < E.cena.personagens.length ? i : -1; }
cv.addEventListener('pointerdown', (ev) => {
  const { x, y } = pontoDe(ev); cv.setPointerCapture(ev.pointerId); const t = tDe(x);
  if (y < REG + ONDA) { irPara(t); arr = { tipo: 'seek' }; return; }
  const i = faixaDe(y); if (i < 0) return; const p = E.cena.personagens[i];
  const f = E.cena.falas.find(f => f.p === p.id && x >= xDe(f.ini) - 6 && x <= xDe(f.fim) + 6);
  if (f) { E.sel = f.id; selecionar(f.id); const borda = Math.abs(x - xDe(f.ini)) < 7 ? 'ini' : Math.abs(x - xDe(f.fim)) < 7 ? 'fim' : null; arr = { tipo: borda || 'mover', f, t0: t, ini: f.ini, fim: f.fim }; }
  else { const nf = { id: 'f' + uid(), p: p.id, ini: t, fim: t + 0.05, texto: '' }; E.cena.falas.push(nf); E.sel = nf.id; arr = { tipo: 'fim', f: nf, novo: true }; }
  desenhar();
});
cv.addEventListener('pointermove', (ev) => {
  const { x, y } = pontoDe(ev); const t = tDe(x);
  if (!arr) { const i = faixaDe(y); const p = E.cena?.personagens[i]; const f = p && E.cena.falas.find(f => f.p === p.id && x >= xDe(f.ini) - 6 && x <= xDe(f.fim) + 6); cv.style.cursor = f ? (Math.abs(x - xDe(f.ini)) < 7 || Math.abs(x - xDe(f.fim)) < 7 ? 'ew-resize' : 'grab') : 'crosshair'; return; }
  if (arr.tipo === 'seek') return irPara(t);
  const f = arr.f, d = E.cena.duracao;
  if (arr.tipo === 'mover') { const dt = t - arr.t0; const len = arr.fim - arr.ini; f.ini = Math.max(0, Math.min(d - len, arr.ini + dt)); f.fim = f.ini + len; const i = faixaDe(y); if (i >= 0) f.p = E.cena.personagens[i].id; }
  if (arr.tipo === 'ini') f.ini = Math.max(0, Math.min(f.fim - 0.15, t));
  if (arr.tipo === 'fim') f.fim = Math.min(d, Math.max(f.ini + 0.15, t));
  f.ini = +f.ini.toFixed(2); f.fim = +f.fim.toFixed(2); selecionar(f.id, true); desenhar();
});
cv.addEventListener('pointerup', () => { if (arr?.novo && arr.f.fim - arr.f.ini < 0.2) { arr.f.fim = Math.min(E.cena.duracao, arr.f.ini + 1.5); selecionar(arr.f.id); } if (arr && arr.tipo !== 'seek') desenharPers(); arr = null; desenhar(); });
cv.addEventListener('wheel', (ev) => { ev.preventDefault(); if (ev.ctrlKey) { E.zoom = Math.max(20, Math.min(400, E.zoom * (ev.deltaY < 0 ? 1.15 : 0.87))); $('#zoom').value = E.zoom; } else E.scroll = Math.max(0, E.scroll + (ev.deltaY + ev.deltaX) / E.zoom); desenhar(); }, { passive: false });

addEventListener('keydown', (ev) => {
  if (!E.cena || ev.target.matches('input,textarea,select')) return;
  if (ev.code === 'Space') { ev.preventDefault(); tocando ? pausar() : tocar(); }
  if ((ev.key === 'Delete' || ev.key === 'Backspace') && E.sel) { E.cena.falas = E.cena.falas.filter(f => f.id !== E.sel); E.sel = null; selecionar(null); desenharPers(); }
  if (ev.key.toLowerCase() === 's' && E.sel) { const f = E.cena.falas.find(f => f.id === E.sel); const t = E.tela.tempo; if (f && t > f.ini + 0.2 && t < f.fim - 0.2) { E.cena.falas.push({ id: 'f' + uid(), p: f.p, ini: +t.toFixed(2), fim: f.fim, texto: '' }); f.fim = +t.toFixed(2); desenharPers(); } }
  if (ev.key.toLowerCase() === 'm' && !ev.repeat && !E.marcando) { E.marcando = { ini: E.tela.tempo }; if (!tocando) tocar(); }
});
addEventListener('keyup', (ev) => {
  if (ev.key.toLowerCase() === 'm' && E.marcando) {
    const fim = E.tela.tempo; const ini = E.marcando.ini; E.marcando = null; if (fim - ini < 0.2) return;
    const atual = E.cena.falas.find(f => f.id === E.sel); const p = atual?.p || E.cena.personagens[0].id;
    const nf = { id: 'f' + uid(), p, ini: +ini.toFixed(2), fim: +fim.toFixed(2), texto: '' }; E.cena.falas.push(nf); E.sel = nf.id; selecionar(nf.id); desenharPers();
  }
});

function selecionar(id, soNumeros) {
  const el = $('#pFala'); const f = E.cena.falas.find(f => f.id === id);
  if (!f) { el.innerHTML = '<h3 style="margin:0">Fala selecionada</h3><p class="mut peq">Clique numa fala da linha do tempo.</p>'; return; }
  if (soNumeros && $('#fIni')) { $('#fIni').value = f.ini; $('#fFim').value = f.fim; return; }
  el.innerHTML = `<h3 style="margin:0">Fala selecionada</h3>
    <label>Quem fala</label><select id="fP">${E.cena.personagens.map(p => `<option value="${p.id}" ${p.id === f.p ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select>
    <div class="linha"><div style="flex:1"><label>Início (s)</label><input type="number" step="0.05" id="fIni" value="${f.ini}"></div><div style="flex:1"><label>Fim (s)</label><input type="number" step="0.05" id="fFim" value="${f.fim}"></div></div>
    <label>Texto de referência (opcional)</label><textarea id="fTxt" rows="2" maxlength="300">${esc(f.texto)}</textarea>
    <div class="linha" style="margin-top:8px"><button class="btn peq" id="fOuvir">${ICONE.play} Ouvir trecho</button><span class="esp"></span><button class="btn peq verm" id="fDel">Apagar</button></div>`;
  $('#fP').onchange = (ev) => { f.p = ev.target.value; desenharPers(); };
  $('#fIni').onchange = (ev) => { f.ini = Math.max(0, Math.min(f.fim - 0.1, +ev.target.value)); };
  $('#fFim').onchange = (ev) => { f.fim = Math.max(f.ini + 0.1, Math.min(E.cena.duracao, +ev.target.value)); };
  $('#fTxt').oninput = (ev) => { f.texto = ev.target.value; };
  $('#fOuvir').onclick = () => { irPara(Math.max(0, f.ini - 0.4)); setTimeout(() => { if (!tocando) tocar(); const fimEm = (f.fim - f.ini + 0.8) * 1000; setTimeout(() => tocando && pausar(), fimEm); }, 120); };
  $('#fDel').onclick = () => { E.cena.falas = E.cena.falas.filter(x => x.id !== f.id); E.sel = null; selecionar(null); desenharPers(); };
}

// ---------- salvar ----------
async function enviar(nome, blob, tipo, prog) {
  const r = await upload(nome, blob, { access: 'public', handleUploadUrl: '/api/upload', contentType: tipo, multipart: blob.size > 8e6, onUploadProgress: (p) => prog?.(p.percentage / 100) });
  return r.url;
}
function capa() {
  return new Promise((ok) => { const v = E.tela.video; if (!v) return ok(null); try { const c = document.createElement('canvas'); c.width = 480; c.height = Math.round(480 * (v.videoHeight || 9) / (v.videoWidth || 16)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); c.toBlob(b => ok(b), 'image/jpeg', 0.8); } catch { ok(null); } });
}
$('#bSalvar').onclick = async () => {
  const c = E.cena; c.titulo = $('#titulo').value.trim() || 'Cena sem título'; c.creditos = $('#creditos').value.trim(); c.publica = $('#publica').checked;
  if (!c.falas.length) return aviso('Marque pelo menos uma fala antes de salvar.', true);
  if (c.publica && !(await sessao())) { aviso('Para publicar na biblioteca, entre com o Google. Salvando como cena privada.', true); c.publica = false; $('#publica').checked = false; }
  const prog = $('#progSalvar'), barra = prog.firstElementChild; prog.classList.remove('oculto'); $('#bSalvar').disabled = true;
  try {
    const pasta = 'u' + uid();
    if (E.arquivo && c.video_url?.startsWith('blob:')) { $('#salvoMsg').textContent = 'Enviando vídeo...'; const ext = (E.arquivo.name.split('.').pop() || 'mp4').toLowerCase(); c.video_url = await enviar(`videos/${pasta}/video.${ext}`, E.arquivo, E.arquivo.type || 'video/mp4', (p) => barra.style.width = p * 70 + '%');
      const th = await capa(); if (th) c.thumb = await enviar(`thumbs/${pasta}.jpg`, th, 'image/jpeg'); }
    if (E.pendente.fundo) { $('#salvoMsg').textContent = 'Enviando trilha de fundo...'; c.fundo_url = await enviar(`audio/${pasta}/fundo.wav`, E.pendente.fundo, 'audio/wav', p => barra.style.width = 70 + p * 20 + '%'); c.separacao = E.metodo; delete E.pendente.fundo; }
    if (E.pendente.voz) { c.voz_url = await enviar(`audio/${pasta}/voz.wav`, E.pendente.voz, 'audio/wav', p => barra.style.width = 90 + p * 8 + '%'); delete E.pendente.voz; }
    const corpo = { ...c, id: E.meu ? c.id : undefined, fonte: c.fonte === 'biblioteca' && !E.meu ? 'biblioteca' : c.fonte };
    const r = await api('/api/cenas', { acao: 'salvar', chave: convidado().chave, cena: corpo });
    c.id = r.id; E.meu = true; barra.style.width = '100%'; history.replaceState(null, '', '/editor?id=' + r.id);
    $('#salvoMsg').innerHTML = `Salva! ${r.publica ? 'Já está na biblioteca pública.' : 'Ela aparece em "Minhas cenas" ao escolher a cena numa sala.'}`; aviso('Cena salva.');
  } catch (e) { console.error(e); aviso('Não consegui salvar: ' + e.message, true); $('#salvoMsg').textContent = ''; }
  finally { $('#bSalvar').disabled = false; setTimeout(() => prog.classList.add('oculto'), 1500); }
};

// ---------- carregar existente ----------
if (params.get('id')) {
  try { const r = await api(`/api/cenas?id=${params.get('id')}&chave=${convidado().chave}`); const c = r.cena;
    const copia = params.get('copia') === '1' || !r.meu;
    if (copia) { c.titulo = c.titulo + (r.meu ? '' : ' (minha versão)'); }
    await abrir(c, !copia); if (copia) aviso('Você está editando uma cópia: ao salvar, ela vira uma cena sua.', false, 6000);
  } catch (e) { aviso('Cena não encontrada.', true); telaInicial(); }
} else telaInicial();

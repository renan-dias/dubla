// Sala de jogo: saguão, elenco, cabine de gravação, estreia (cinema), votação e resultado.
import { topo, api, $, $$, esc, fmtT, convidado, salvarConvidado, modal, aviso, avatarHTML, ICONE, perfil, sessao } from './comum.js';
import { MODOS, EFEITOS, REACOES } from './catalogo.js';
import { REACAO_SVG, NOME_REACAO, AVATARES } from './arte.js';
import { Microfone, audioCtx } from './mic.js';
import { ChamadaVoz } from './voz.js';
import { Tela, Mixagem, buffer } from './motor.js';
import { upload } from '/vendor/blob.js';

const C = new URLSearchParams(location.search).get('c')?.toUpperCase();
const S = { estado: null, versao: 0, pres: {}, eu: null, t: null, off: 0, rtt: 9e9, desbloqueados: ['natural', 'radio', 'eco', 'grave'], faseRender: null };
const mic = new Microfone();
let voz = null;
const sessaoP = topo();

// ---------- entrada ----------
async function entrar() {
  if (!C) { $('#cab').innerHTML = 'Sala sem código. <a href="/">Voltar ao saguão</a>'; return; }
  let cred = null; try { cred = JSON.parse(localStorage.getItem('dub_sala_' + C)); } catch { }
  const s = await sessaoP;
  let nome = convidado().nome || s?.user?.name?.split(' ')[0];
  if (!cred && !nome) nome = await pedirNome();
  try {
    const r = await api('/api/sala', { acao: 'entrar', c: C, nome, avatar: convidado().avatar, jid: cred?.jid, t: cred?.t });
    S.eu = r.jid; S.t = r.t; localStorage.setItem('dub_sala_' + C, JSON.stringify({ jid: r.jid, t: r.t }));
  } catch (e) { $('#cab').innerHTML = `<div><h2>${e.status === 404 ? 'Sala não encontrada' : 'Não deu para entrar'}</h2><p>${esc(e.message)}</p><a class="btn ouro" href="/">Voltar ao saguão</a></div>`; return; }
  perfil().then(p => { if (p) S.desbloqueados = p.desbloqueios; });
  voz = new ChamadaVoz({ eu: S.eu, mic, enviar: (para, dados) => acao('sinal', { para, dados }, true), aoMudar: () => desenharJogadores() });
  loop();
}
function pedirNome() {
  return new Promise(ok => {
    let av = convidado().avatar || 0;
    const m = modal(`<h2>Bem-vindo à sessão ${esc(C)}</h2><label>Seu nome artístico</label><input id="mNome" maxlength="20" placeholder="Ex.: Voz de Trovão">
      <label>Seu personagem</label><div id="mAv" class="linha">${AVATARES.map((a, i) => `<button class="av" data-i="${i}" style="cursor:pointer;padding:0;color:${i === av ? '#e8b04b' : '#555'}">${a}</button>`).join('')}</div>
      <div class="linha" style="margin-top:16px"><span class="esp"></span><button class="btn ouro" id="mOk">Entrar na sala</button></div>`, (m) => {
      m.querySelectorAll('#mAv button').forEach(b => b.onclick = () => { av = +b.dataset.i; m.querySelectorAll('#mAv button').forEach(x => x.style.color = +x.dataset.i === av ? '#e8b04b' : '#555'); });
      const fim = () => { const n = m.querySelector('#mNome').value.trim(); if (!n) return aviso('Escolha um nome.', true); salvarConvidado({ nome: n, avatar: av }); m.remove(); ok(n); };
      m.querySelector('#mOk').onclick = fim; m.querySelector('#mNome').onkeydown = e => e.key === 'Enter' && fim(); m.querySelector('#mNome').focus();
    });
    m.onclick = null;
  });
}

// ---------- comunicação ----------
const agora = () => Date.now() + S.off;
async function acao(nome, dados = {}, silencioso) {
  try {
    const r = await api('/api/sala', { acao: nome, c: C, jid: S.eu, t: S.t, ...dados });
    if (r.estado && r.versao > S.versao) aplicar(r.estado, r.versao);
    return r;
  } catch (e) { if (!silencioso) aviso(e.message, true); throw e; }
}
let sincronizando = false;
async function sincronizar() {
  if (sincronizando) return; sincronizando = true;
  const t0 = Date.now();
  try {
    const r = await fetch(`/api/sala?c=${C}&j=${S.eu}&t=${S.t}&v=${S.versao}`).then(x => x.json());
    const rtt = Date.now() - t0; if (rtt < S.rtt * 1.5 || !S.off) { S.off = r.agora + rtt / 2 - Date.now(); S.rtt = Math.min(S.rtt, rtt); }
    if (r.erro) { if (/não encontrada/.test(r.erro)) { $('#palco').innerHTML = '<div class="painel"><h2>A sala foi encerrada.</h2><a class="btn ouro" href="/">Voltar</a></div>'; } return; }
    S.pres = r.pres || S.pres;
    for (const s of r.sinais || []) voz?.receber(s.de, s.dados);
    if (r.estado) aplicar(r.estado, r.versao); else desenharJogadores();
    if (S.estado && !S.estado.jogadores[S.eu]) { $('#palco').innerHTML = '<div class="painel"><h2>Você saiu desta sala.</h2><a class="btn ouro" href="/">Voltar ao saguão</a></div>'; localStorage.removeItem('dub_sala_' + C); S.parar = true; }
    if (voz?.ligada) { voz.sincronizar(participantesVoz()); voz.vigiar(); }
  } catch (e) { console.warn(e); } finally { sincronizando = false; }
}
async function loop() { while (!S.parar) { await sincronizar(); const f = S.estado?.fase; await new Promise(ok => setTimeout(ok, voz?.ligada || f === 'estreia' || f === 'votacao' ? 900 : 1400)); } }
const participantesVoz = () => S.estado ? Object.values(S.estado.jogadores).filter(j => j.voz?.ligada && S.pres[j.id]).map(j => j.id) : [];

function aplicar(estado, versao) {
  if (versao < S.versao) return;
  const antes = S.estado; S.estado = estado; S.versao = versao;
  const e = estado; const sou = e.host === S.eu;
  if (!e.config.voz && voz?.ligada) { voz.desligar(); acao('voz', { ligada: false, mudo: false }, true); }
  desenharCab(); desenharJogadores(); desenharChat(); desenharVoz();
  const chave = e.fase + ':' + e.rodada + (e.fase === 'estreia' ? ':' + e.estreia.idx : '');
  if (chave !== S.faseRender) { S.faseRender = chave; sairFase(); FASES[e.fase]?.entrar(e, sou); }
  else FASES[e.fase]?.atualizar?.(e, sou, antes);
}
let limpezas = [];
function sairFase() { limpezas.forEach(f => { try { f(); } catch { } }); limpezas = []; }

// ---------- cabeçalho / jogadores / chat / voz ----------
const nomeModo = (id) => MODOS.find(m => m.id === id)?.nome || id;
const FASE_NOME = { saguao: 'Saguão', elenco: 'Escalando o elenco', gravacao: 'Na cabine', estreia: 'Estreia', votacao: 'Votação', resultado: 'Premiação' };
function desenharCab() {
  const e = S.estado; const link = location.origin + '/sala?c=' + e.codigo;
  $('#cab').innerHTML = `<div><h2 style="margin:0">${esc(e.nome)}</h2><div class="peq mut">${FASE_NOME[e.fase]} · Rodada ${e.rodada} · ${nomeModo(e.config.modo)} ${e.publica ? '<span class="selo verde">pública</span>' : '<span class="selo">privada</span>'}</div></div>
    <span class="esp"></span><span class="cod" title="Código da sala">${e.codigo}</span>
    <button class="btn peq" id="btnLink">${ICONE.copiar} Copiar convite</button>
    <button class="btn peq" id="btnQR">QR</button>
    <button class="btn peq" id="btnSairSala" title="Sair da sala">${ICONE.sair}</button>`;
  $('#btnLink').onclick = async () => { try { await navigator.clipboard.writeText(link); aviso('Convite copiado: ' + link); } catch { prompt('Copie o convite:', link); } };
  $('#btnQR').onclick = () => modal(`<h2>Aponte a câmera</h2><div class="centro"><img src="https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=10&data=${encodeURIComponent(link)}" width="280" height="280" alt="QR code do convite" style="border-radius:10px;background:#fff"><p class="mono">${esc(link)}</p></div><div class="linha"><span class="esp"></span><button class="btn" data-fechar>Fechar</button></div>`);
  $('#btnSairSala').onclick = async () => { if (!confirm('Sair da sala?')) return; voz?.desligar(); await acao('sair', {}, true).catch(() => { }); localStorage.removeItem('dub_sala_' + C); location.href = '/'; };
}
function desenharJogadores() {
  const e = S.estado; if (!e) return; const sou = e.host === S.eu;
  const on = e.ordem.filter(j => S.pres[j]).length; $('#nOnline').textContent = `${on}/${e.config.maxJog}`;
  $('#jogadores').innerHTML = e.ordem.map(jid => {
    const j = e.jogadores[jid]; if (!j) return ''; const online = !!S.pres[jid]; const falando = jid === S.eu ? (voz?.ligada && !voz.mudo && mic.nivel() > 0.08) : voz?.falando(jid);
    const st = j.voz?.ligada ? (j.voz.mudo ? ICONE.micOff : ICONE.mic) : '';
    return `<div class="jogador ${online ? '' : 'off'}" data-j="${jid}">${avatarHTML(j, 40).replace('class="av"', `class="av ${falando ? 'falando' : ''}"`)}
      <div style="flex:1;min-width:0"><div class="nome">${esc(j.nome)} ${jid === e.host ? `<span style="display:inline-block;width:16px;vertical-align:-2px" title="Anfitrião">${ICONE.coroa}</span>` : ''}${jid === S.eu ? ' <span class="selo">você</span>' : ''}</div>
      <div class="tags">${online ? (j.espectador ? 'assistindo · entra na próxima rodada' : (e.prontos?.[jid] ? 'terminou de gravar' : 'na sala')) : 'desconectado'}${j.uid ? ' · conta Google' : ''}</div></div>
      <span style="width:18px;color:${j.voz?.mudo ? '#e05a47' : 'var(--verde)'}">${st}</span>
      ${jid !== S.eu && (sou || voz?.peers.has(jid)) ? `<button class="btn peq icone" data-menu="${jid}" title="Opções">⋯</button>` : ''}</div>`;
  }).join('');
  $$('[data-menu]').forEach(b => b.onclick = () => menuJogador(b.dataset.menu));
}
function menuJogador(jid) {
  const e = S.estado, j = e.jogadores[jid], sou = e.host === S.eu; const silenciado = voz?.silenciados[jid];
  modal(`<h3>${esc(j.nome)}</h3>
    ${voz?.peers.has(jid) ? `<label>Volume na chamada</label><input type="range" min="0" max="1" step="0.05" value="${voz.volumes[jid] ?? 1}" id="mVol"><label class="troca" style="margin-top:10px"><input type="checkbox" id="mSil" ${silenciado ? 'checked' : ''}> Silenciar só para mim</label><p class="peq mut">Conexão: ${voz.estado(jid)}</p>` : ''}
    ${sou ? `<div class="linha" style="margin-top:14px"><button class="btn peq" id="mHost">Passar anfitrião</button><button class="btn peq verm" id="mKick">Remover da sala</button></div>` : ''}
    <div class="linha" style="margin-top:14px"><span class="esp"></span><button class="btn" data-fechar>Fechar</button></div>`, (m) => {
    m.querySelector('#mVol')?.addEventListener('input', ev => voz.setVolume(jid, +ev.target.value));
    m.querySelector('#mSil')?.addEventListener('change', ev => voz.silenciar(jid, ev.target.checked));
    m.querySelector('#mHost')?.addEventListener('click', () => { acao('anfitriao', { para: jid }); m.remove(); });
    m.querySelector('#mKick')?.addEventListener('click', () => { if (confirm('Remover ' + j.nome + '?')) { acao('expulsar', { para: jid }); m.remove(); } });
  });
}
let chatN = 0;
function desenharChat() {
  const e = S.estado; if (e.chat.length === chatN) return; chatN = e.chat.length;
  const el = $('#chat'); el.innerHTML = e.chat.map(m => m.sis ? `<div class="sis">${esc(m.txt)}</div>` : `<div><b style="color:${e.jogadores[m.jid]?.cor || '#aaa'}">${esc(e.jogadores[m.jid]?.nome || '?')}:</b> ${esc(m.txt)}</div>`).join(''); el.scrollTop = el.scrollHeight;
}
$('#fChat').onsubmit = (ev) => { ev.preventDefault(); const t = $('#tChat').value.trim(); if (!t) return; $('#tChat').value = ''; acao('chat', { txt: t }); };

function opcoesEfeito(sel) {
  return EFEITOS.map(ef => { const ok = S.desbloqueados.includes(ef.id); return `<option value="${ef.id}" ${ok ? '' : 'disabled'} ${sel === ef.id ? 'selected' : ''}>${ef.nome}${ok ? '' : ' — ' + ef.preco.toLocaleString('pt-BR') + ' pts'}</option>`; }).join('');
}
function desenharVoz() {
  const e = S.estado; const el = $('#painelVoz'); const eu = e.jogadores[S.eu];
  if (!e.config.voz) { el.innerHTML = `<h3 style="margin:0">Chamada de voz</h3><p class="mut peq">O anfitrião desligou a chamada nesta sala.</p>`; return; }
  const lig = !!voz?.ligada;
  const assinatura = [lig, voz?.mudo, mic.efeitoId, mic.ruidoIA, S.desbloqueados.length].join('|'); if (el.dataset.ass === assinatura) return; el.dataset.ass = assinatura;
  el.innerHTML = `<h3 style="margin:0 0 8px">Chamada de voz</h3>
    <div class="voz-bar">${lig ? `<button class="btn peq ${voz.mudo ? 'verm' : ''}" id="vMudo">${voz.mudo ? ICONE.micOff + ' Mudo' : ICONE.mic + ' Microfone aberto'}</button><button class="btn peq" id="vSair">Sair da chamada</button>` : `<button class="btn ouro peq" id="vEntrar">${ICONE.fone} Entrar na chamada</button>`}</div>
    <label>Efeito na voz</label><select id="vEfeito">${opcoesEfeito(mic.efeitoId)}</select>
    <label class="troca" style="margin-top:8px"><input type="checkbox" id="vRuido" ${mic.ruidoIA ? 'checked' : ''}> Filtro de ruído com IA (RNNoise)</label>
    ${lig ? '<div class="vu" id="vVu" style="margin-top:8px"></div>' : ''}<p class="peq mut" style="margin:6px 0 0">Use fones de ouvido para evitar eco. Conexão direta entre navegadores.</p>`;
  $('#vEntrar')?.addEventListener('click', async () => { try { await voz.ligar(); await acao('voz', { ligada: true, mudo: false }); voz.sincronizar(participantesVoz()); el.dataset.ass = ''; desenharVoz(); } catch (err) { aviso('Não consegui acessar o microfone: ' + err.message, true); } });
  $('#vSair')?.addEventListener('click', async () => { voz.desligar(); await acao('voz', { ligada: false, mudo: false }); el.dataset.ass = ''; desenharVoz(); });
  $('#vMudo')?.addEventListener('click', async () => { voz.setMudo(!voz.mudo); await acao('voz', { ligada: true, mudo: voz.mudo }); el.dataset.ass = ''; desenharVoz(); });
  $('#vEfeito').onchange = (ev) => { mic.setEfeito(ev.target.value); };
  $('#vRuido').onchange = (ev) => mic.setRuidoIA(ev.target.checked);
}
setInterval(() => { const vu = $('#vVu'); if (vu) vu.style.setProperty('--v', Math.min(100, mic.nivel() * 160) + '%'); }, 80);
setInterval(() => { if (voz?.ligada) desenharJogadores(); }, 700);

// ---------- escolha de cena ----------
async function escolherCena() {
  const c = convidado();
  const m = modal(`<div class="linha"><h2 style="margin:0">Escolher cena</h2><span class="esp"></span><a class="btn peq" href="/editor" target="_blank">+ Criar/enviar cena</a></div>
    <div class="linha" style="margin:10px 0"><button class="btn peq ouro" data-aba="bib">Biblioteca pública</button><button class="btn peq" data-aba="minhas">Minhas cenas</button><input id="mBusca" placeholder="Buscar..." style="flex:1;min-width:120px"></div>
    <div id="mLista" class="grade g3" style="max-height:60vh;overflow:auto"></div>`, (m) => { m.querySelector('.painel').style.maxWidth = '960px'; });
  let aba = 'bib';
  const carregar = async () => {
    const q = m.querySelector('#mBusca').value;
    const r = await api(aba === 'bib' ? '/api/cenas?q=' + encodeURIComponent(q) : '/api/cenas?minhas=1&chave=' + c.chave);
    m.querySelector('#mLista').innerHTML = r.cenas.length ? r.cenas.map(x => `<div class="cartaz" data-id="${x.id}"><div class="capa" style="background-image:url('${esc(x.thumb || (x.youtube_id ? `https://i.ytimg.com/vi/${x.youtube_id}/hqdefault.jpg` : '/img/poster.jpg'))}')"></div>
      <div class="info"><b>${esc(x.titulo)}</b><span class="peq mut">${x.nfalas} falas · ${Math.round(x.duracao || 0)} s ${x.oficial ? '<span class="selo">oficial</span>' : ''}${x.fonte === 'youtube' ? '<span class="selo verm">YouTube</span>' : ''}</span></div></div>`).join('') : `<p class="mut">Nada por aqui ainda.</p>`;
    m.querySelectorAll('.cartaz').forEach(el => el.onclick = async () => { try { await acao('cena', { cena: el.dataset.id }); m.remove(); } catch { } });
  };
  m.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; m.querySelectorAll('[data-aba]').forEach(x => x.classList.toggle('ouro', x === b)); carregar(); });
  let tm; m.querySelector('#mBusca').oninput = () => { clearTimeout(tm); tm = setTimeout(carregar, 300); };
  carregar();
}
function resumoCena(cena) {
  if (!cena) return `<div class="painel centro"><p class="mut">Nenhuma cena escolhida ainda.</p></div>`;
  const nF = (p) => cena.falas.filter(f => f.p === p).length;
  return `<div class="cartaz" style="cursor:default"><div class="capa" style="background-image:url('${esc(cena.thumb || (cena.youtube_id ? `https://i.ytimg.com/vi/${cena.youtube_id}/hqdefault.jpg` : '/img/poster.jpg'))}')"></div>
    <div class="info"><b>${esc(cena.titulo)}</b><div class="peq mut">${cena.falas.length} falas · ${Math.round((cena.fim ?? cena.duracao) - (cena.ini ?? 0))} s ${cena.fonte === 'youtube' ? '· YouTube (fundo com o som original abaixado nas falas)' : cena.fundo_url ? '· voz original removida, trilha mantida' : ''}</div>
    <div class="linha" style="margin-top:6px">${cena.personagens.map(p => `<span class="selo" style="border-color:${p.cor};color:${p.cor}">${esc(p.nome)} · ${nF(p.id)}</span>`).join('')}</div>${cena.creditos ? `<div class="peq mut" style="margin-top:6px">${esc(cena.creditos)}</div>` : ''}</div></div>`;
}

// ---------- fases ----------
const FASES = {};
FASES.saguao = {
  entrar(e, sou) { this.desenhar(e, sou); },
  atualizar(e, sou) { this.desenhar(e, sou); },
  desenhar(e, sou) {
    const p = $('#palco'); const foco = document.activeElement?.id;
    p.innerHTML = `<div class="grade g2">
      <div class="painel"><h2>Modo de jogo</h2><div class="grade" style="gap:8px">${MODOS.map(m => `<div class="painel modo-op ${e.config.modo === m.id ? 'sel' : ''}" data-modo="${m.id}" style="padding:12px;${sou ? '' : 'cursor:default'}"><b style="font-family:Bebas Neue;font-size:1.3rem;letter-spacing:.05em;color:var(--ouro2)">${m.nome}</b> <span class="selo">${m.min}–${m.max}</span><div class="peq mut">${m.desc}</div></div>`).join('')}</div></div>
      <div><div class="painel"><div class="linha"><h2 style="margin:0">Cena</h2><span class="esp"></span>${sou ? '<button class="btn peq ouro" id="btnCena">Escolher cena</button>' : ''}</div><div style="margin-top:10px">${resumoCena(e.cena)}</div></div>
      <div class="painel" style="margin-top:14px"><h3 style="margin-top:0">Ajustes da sala</h3>
        <label class="troca"><input type="checkbox" id="cfgVoz" ${e.config.voz ? 'checked' : ''} ${sou ? '' : 'disabled'}> Chamada de voz ligada</label>
        <label class="troca" style="margin-top:6px"><input type="checkbox" id="cfgPub" ${e.publica ? 'checked' : ''} ${sou ? '' : 'disabled'}> Sala pública</label>
        <label class="troca" style="margin-top:6px"><input type="checkbox" id="cfgLeg" ${e.config.legendas ? 'checked' : ''} ${sou ? '' : 'disabled'}> Mostrar quem fala na estreia</label>
        <div class="linha"><div style="flex:1"><label>Máx. de jogadores</label><input type="number" id="cfgMax" min="2" max="16" value="${e.config.maxJog}" ${sou ? '' : 'disabled'}></div>
        <div style="flex:1"><label>Tempo de gravação (s)</label><input type="number" id="cfgTempo" min="60" max="900" step="30" value="${e.config.tempoGravacao}" ${sou ? '' : 'disabled'}></div></div>
      </div>
      <div class="painel centro" style="margin-top:14px">${sou ? `<button class="btn ouro grande" id="btnElenco" ${e.cena ? '' : 'disabled'}>Escalar elenco</button><p class="peq mut">Convide a turma com o código <b>${e.codigo}</b> antes de começar.</p>` : `<p>Aguardando o anfitrião <b>${esc(e.jogadores[e.host]?.nome || '')}</b> escolher a cena e começar.</p>`}</div></div></div>`;
    if (!sou) return;
    $$('[data-modo]').forEach(el => el.onclick = () => acao('config', { config: { modo: el.dataset.modo } }));
    $('#btnCena').onclick = escolherCena;
    $('#btnElenco')?.addEventListener('click', () => acao('elenco'));
    $('#cfgVoz').onchange = ev => acao('config', { config: { voz: ev.target.checked } });
    $('#cfgPub').onchange = ev => acao('config', { publica: ev.target.checked });
    $('#cfgLeg').onchange = ev => acao('config', { config: { legendas: ev.target.checked } });
    $('#cfgMax').onchange = ev => acao('config', { config: { maxJog: +ev.target.value } });
    $('#cfgTempo').onchange = ev => acao('config', { config: { tempoGravacao: +ev.target.value } });
    if (foco && $('#' + foco)) $('#' + foco).focus();
  },
};
FASES.elenco = {
  entrar(e, sou) { this.desenhar(e, sou); }, atualizar(e, sou) { this.desenhar(e, sou); },
  desenhar(e, sou) {
    const m = e.config.modo; const ativos = e.ordem.filter(j => S.pres[j] && e.jogadores[j] && !e.jogadores[j].espectador);
    const nF = (p) => e.cena.falas.filter(f => f.p === p).length;
    let corpo = '';
    if (['classico', 'improviso', 'relampago'].includes(m)) {
      corpo = `<p class="mut">Clique em um personagem para pegar (ou soltar). Um jogador pode fazer vários papéis. Papéis sem dono ficam com a voz original.</p><div class="grade g2">${e.cena.personagens.map(p => {
        const dono = e.jogadores[e.elenco[p.id]];
        return `<div class="pers"><span class="bola" style="background:${p.cor}"></span><div style="flex:1"><b>${esc(p.nome)}</b><div class="peq mut">${nF(p.id)} falas</div></div>
        ${dono ? avatarHTML(dono, 32) + `<span class="peq">${esc(dono.nome)}</span>` : '<span class="peq mut">voz original</span>'}
        ${sou ? `<select data-escalar="${p.id}" style="width:auto"><option value="">—</option>${ativos.map(j => `<option value="${j}" ${e.elenco[p.id] === j ? 'selected' : ''}>${esc(e.jogadores[j].nome)}</option>`).join('')}</select>` : `<button class="btn peq ${e.elenco[p.id] === S.eu ? 'ouro' : ''}" data-pegar="${p.id}">${e.elenco[p.id] === S.eu ? 'Soltar' : 'Pegar'}</button>`}</div>`; }).join('')}</div>
        ${sou ? '<div class="linha" style="margin-top:10px"><button class="btn peq" id="btnSortear">Sortear elenco</button></div>' : ''}`;
    } else if (m === 'equipes') {
      const col = (t, nome, cor) => `<div class="painel"><h3 style="color:${cor}">${nome}</h3>${ativos.filter(j => (e.times[j] || 'vermelho') === t).map(j => `<div class="jogador">${avatarHTML(e.jogadores[j], 32)}<span class="nome" style="flex:1">${esc(e.jogadores[j].nome)}</span>${sou || j === S.eu ? `<button class="btn peq" data-time="${j}" data-t="${t === 'vermelho' ? 'azul' : 'vermelho'}">Trocar</button>` : ''}</div>`).join('') || '<p class="mut">Ninguém</p>'}</div>`;
      corpo = `<p class="mut">Cada time dubla a cena inteira, dividindo os papéis entre os integrantes. No fim, todos votam no melhor time.</p><div class="grade g2">${col('vermelho', 'Time Vermelho', '#e05a47')}${col('azul', 'Time Azul', '#4fa3d9')}</div>`;
    } else if (m === 'duelo') {
      corpo = `<p>Todo mundo dubla <b>todos</b> os papéis da cena (${e.cena.falas.length} falas). Depois a sala assiste cada versão e vota na melhor.</p><div class="linha">${ativos.map(j => avatarHTML(e.jogadores[j], 40)).join('')}</div>`;
    } else if (m === 'corrente') {
      corpo = `<p>As falas passam em ordem pela roda: ${ativos.map(j => `<b>${esc(e.jogadores[j].nome)}</b>`).join(' → ')} → ...</p><p class="mut">Cada um só ouve a fala anterior (sem texto e sem o original) e precisa continuar a história. Quem estiver na vez é avisado.</p>`;
    }
    $('#palco').innerHTML = `<div class="painel"><h2>Elenco · ${nomeModo(m)}</h2>${resumoCena(e.cena)}<div style="margin-top:14px">${corpo}</div>
      <div class="linha" style="margin-top:18px">${sou ? '<button class="btn" id="btnVoltar">Voltar</button><span class="esp"></span><button class="btn ouro grande" id="btnIniciar">Luz, câmera, gravação!</button>' : `<p class="mut">Aguardando o anfitrião começar a gravação.</p>`}</div></div>`;
    $$('[data-pegar]').forEach(b => b.onclick = () => acao('pegar', { pers: b.dataset.pegar }));
    $$('[data-escalar]').forEach(s => s.onchange = () => s.value ? acao('pegar', { pers: s.dataset.escalar, para: s.value }) : acao('pegar', { pers: s.dataset.escalar, soltar: true }));
    $$('[data-time]').forEach(b => b.onclick = () => acao('time', { para: b.dataset.time, time: b.dataset.t }));
    $('#btnSortear')?.addEventListener('click', () => acao('sortear'));
    $('#btnVoltar')?.addEventListener('click', () => acao('voltar'));
    $('#btnIniciar')?.addEventListener('click', () => acao('iniciar'));
  },
};
import('./sala-cabine.js').then(m => m.registrar({ FASES, S, acao, mic, agora, voz: () => voz, limpezas: (f) => limpezas.push(f), opcoesEfeito, upload, resumoCena, nomeModo })).then(entrar);

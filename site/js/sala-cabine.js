// Cabine de gravação, estreia no cinema, votação e premiação.
import { $, $$, esc, fmtT, aviso, avatarHTML, ICONE, modal, entrarGoogle, sessao, perfil } from './comum.js';
import { REACOES } from './catalogo.js';
import { REACAO_SVG, NOME_REACAO } from './arte.js';
import { audioCtx } from './mic.js';
import { Tela, Mixagem, buffer } from './motor.js';

export function registrar(X) {
  const { FASES, S, acao, mic } = X;
  const persDe = (cena, id) => cena.personagens.find(p => p.id === id) || { nome: '?', cor: '#aaa' };
  const ordemFalas = (cena) => [...cena.falas].sort((a, b) => a.ini - b.ini);
  S.takes ||= {};

  // monta as linhas gravadas de uma versão (baixa e decodifica)
  async function linhasVersao(e, v, exceto) {
    const g = e.gravacoes[v.id] || {}; const out = [];
    await Promise.all(e.cena.falas.map(async f => { if (f.id === exceto || !g[f.id]) return; const buf = await buffer(g[f.id].url); if (buf) out.push({ buf, ini: f.ini, fim: f.fim, ofs: g[f.id].ofs, jid: g[f.id].jid, fala: f }); }));
    return out;
  }
  const originaisVersao = (e, v) => ['improviso', 'corrente', 'duelo', 'equipes'].includes(e.config.modo) ? [] : e.cena.falas.filter(f => !v.atrib[f.id]).map(f => ({ ini: f.ini, fim: f.fim }));

  // ================= CABINE =================
  FASES.gravacao = {
    entrar(e) {
      const minhas = []; for (const v of e.versoes) for (const f of ordemFalas(e.cena)) if (v.atrib[f.id] === S.eu) minhas.push({ v, f });
      this.minhas = minhas; this.idx = 0; const m = e.config.modo;
      if (!minhas.length) { this.espera(e); return; }
      $('#palco').innerHTML = `<div class="cabine">
        <div class="painel" style="padding:12px">
          <div class="tela letterbox" id="tela"><div class="legenda oculto" id="leg"></div><div class="contagem oculto" id="cont"><div class="num" id="contN">3</div></div></div>
          <div class="roteiro" style="margin-top:12px" id="roteiro"></div>
          <div class="barra-tempo" style="margin-top:10px"><i id="barra"></i></div>
          <div class="linha" style="margin-top:12px">
            <button class="btn" id="bOrig">${ICONE.play} ${m === 'corrente' ? 'Ouvir fala anterior' : 'Ouvir original'}</button>
            <button class="btn verm grande" id="bRec">${ICONE.rec} Gravar</button>
            <button class="btn" id="bTake" disabled>${ICONE.play} Ouvir meu take</button>
            <span class="esp"></span><span id="estado" class="mono"></span>
          </div>
          <div class="grade g2" style="margin-top:6px">
            <div><label>Efeito de voz nesta fala</label><select id="selEf">${X.opcoesEfeito(mic.efeitoId)}</select></div>
            <div><label>Ajuste de sincronia: <span id="ajV">0,00 s</span></label><input type="range" id="ajuste" min="-0.6" max="0.6" step="0.02" value="0" ${m === 'relampago' ? 'disabled' : ''}></div>
          </div>
          <label class="troca" style="margin-top:8px"><input type="checkbox" id="ruido" ${mic.ruidoIA ? 'checked' : ''}> Filtro de ruído com IA (RNNoise) + supressão do navegador</label>
          <div class="vu" id="vu" style="margin-top:8px"></div>
        </div>
        <div class="painel">
          <div class="linha"><h2 style="margin:0">Suas falas</h2><span class="esp"></span><span class="pontos" id="prazo"></span></div>
          <p class="peq mut">${{ classico: 'Grave cada fala no tempo do personagem. Pode regravar quantas vezes quiser.', improviso: 'Improviso: sem roteiro e sem ouvir o original. Invente!', relampago: 'Relâmpago: só um take por fala. Valendo!', duelo: 'Duelo: você dubla todos os papéis.', corrente: 'Corrente: ouça a fala anterior e continue a história.', equipes: 'Equipes: grave as falas do seu time.' }[m]}</p>
          <div class="lista-falas" id="lista"></div>
          <button class="btn ouro grande" id="bPronto" style="width:100%;margin-top:12px">Terminei!</button>
          <h3 style="margin-top:16px">Progresso da sala</h3><div id="progSala" class="grade" style="gap:4px"></div>
        </div></div>`;
      this.tela = new Tela($('#tela'), e.cena); this.mix = new Mixagem(this.tela, e.cena);
      this.pronto = this.tela.carregar().then(() => this.mix.preparar()).catch(err => aviso('Falha ao carregar a cena: ' + err.message, true));
      X.limpezas(() => { this.mix?.parar(); this.tela?.destruir(); this.rec?.state === 'recording' && this.rec.stop(); X.voz()?.pausar(false); });
      $('#bRec').onclick = () => this.gravar(); $('#bOrig').onclick = () => this.ouvirOriginal(); $('#bTake').onclick = () => this.ouvirTake();
      $('#selEf').onchange = (ev) => mic.setEfeito(ev.target.value);
      $('#ruido').onchange = (ev) => mic.setRuidoIA(ev.target.checked);
      $('#ajuste').oninput = (ev) => { $('#ajV').textContent = (+ev.target.value).toFixed(2).replace('.', ',') + ' s'; };
      $('#ajuste').onchange = () => this.reenviarAjuste();
      $('#bPronto').onclick = () => acao('pronto', { pronto: !S.estado.prontos[S.eu] });
      const vu = setInterval(() => { $('#vu')?.style.setProperty('--v', Math.min(100, mic.nivel() * 160) + '%'); const pz = S.estado.prazo; if (pz && $('#prazo')) { const s = Math.max(0, Math.round((pz - X.agora()) / 1000)); $('#prazo').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; } }, 100);
      X.limpezas(() => clearInterval(vu));
      mic.abrir().catch(err => aviso('Libere o microfone para gravar: ' + err.message, true));
      this.selecionar(0); this.atualizar(e);
    },
    espera(e) {
      $('#palco').innerHTML = `<div class="painel centro"><h2>Os dubladores estão na cabine</h2><p class="mut">${e.jogadores[S.eu]?.espectador ? 'Você entrou no meio da rodada: assiste a esta estreia e joga na próxima.' : 'Você não tem falas nesta rodada.'} A estreia começa quando todos terminarem.</p><div id="progSala" class="grade" style="gap:4px;max-width:420px;margin:auto"></div><p class="pontos" id="prazo"></p></div>`;
      const t = setInterval(() => { const pz = S.estado.prazo; if (pz && $('#prazo')) { const s = Math.max(0, Math.round((pz - X.agora()) / 1000)); $('#prazo').textContent = `Tempo restante ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; } }, 500);
      X.limpezas(() => clearInterval(t)); this.minhas = []; this.atualizar(e);
    },
    atualizar(e) {
      const prog = $('#progSala');
      if (prog) {
        const total = {}, feitas = {}; for (const v of e.versoes) for (const [fid, j] of Object.entries(v.atrib)) { total[j] = (total[j] || 0) + 1; if (e.gravacoes[v.id]?.[fid]) feitas[j] = (feitas[j] || 0) + 1; }
        prog.innerHTML = Object.keys(total).map(j => `<div class="jogador">${avatarHTML(e.jogadores[j], 30)}<span style="flex:1">${esc(e.jogadores[j]?.nome || '?')}</span><span class="peq">${feitas[j] || 0}/${total[j]}</span>${e.prontos[j] ? '<span class="selo verde">pronto</span>' : ''}</div>`).join('')
          + (e.host === S.eu ? '<button class="btn peq" id="bForcar" style="margin-top:6px">Começar a estreia agora</button>' : '');
        $('#bForcar')?.addEventListener('click', () => confirm('Começar a estreia mesmo com gente gravando?') && acao('forcarEstreia'));
      }
      if (!this.minhas?.length) return;
      const g = (v, f) => e.gravacoes[v.id]?.[f.id];
      $('#lista').innerHTML = this.minhas.map(({ v, f }, i) => { const p = persDe(e.cena, f.p); const ok = g(v, f); const bloq = this.bloqueada(e, v, f);
        return `<div class="item-fala ${i === this.idx ? 'atual' : ''}" data-i="${i}" style="${bloq ? 'opacity:.5' : ''}"><span class="bola" style="width:10px;height:10px;border-radius:50%;background:${p.cor}"></span>
        <div style="flex:1;min-width:0"><b>${esc(p.nome)}</b>${e.versoes.length > 1 ? ` <span class="selo">${esc(v.nome)}</span>` : ''}<div class="peq mut mono" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${this.textoVisivel(e, f) ? esc(f.texto || '(sem texto)') : (bloq ? 'aguardando a fala anterior' : 'improvise!')}</div></div>
        <span class="peq mono">${fmtT(f.ini)}</span>${ok ? '<span class="ok">✓</span>' : ''}</div>`; }).join('');
      $$('#lista .item-fala').forEach(el => el.onclick = () => this.selecionar(+el.dataset.i));
      const todas = this.minhas.every(({ v, f }) => g(v, f));
      $('#bPronto').textContent = e.prontos[S.eu] ? 'Pronto! (clique para voltar a gravar)' : todas ? 'Terminei! Ir para a estreia' : 'Terminei!';
      $('#bPronto').classList.toggle('verm', !!e.prontos[S.eu]);
      this.atualizarBotoes(e);
    },
    textoVisivel(e, f) { return !['improviso', 'corrente'].includes(e.config.modo) && f.texto; },
    bloqueada(e, v, f) { if (e.config.modo !== 'corrente') return false; const ord = ordemFalas(e.cena); const k = ord.findIndex(x => x.id === f.id); return k > 0 && !e.gravacoes[v.id]?.[ord[k - 1].id]; },
    atualizarBotoes(e) {
      const { v, f } = this.minhas[this.idx]; const ja = e.gravacoes[v.id]?.[f.id];
      const ocupado = !!this.ocupado; const bloq = this.bloqueada(e, v, f);
      $('#bRec').disabled = ocupado || bloq || (e.config.modo === 'relampago' && !!ja) || !!e.prontos[S.eu];
      $('#bRec').innerHTML = `${ICONE.rec} ${ja ? (e.config.modo === 'relampago' ? 'Take feito' : 'Regravar') : 'Gravar'}`;
      $('#bTake').disabled = ocupado || !(ja || S.takes[v.id + f.id]);
      const m = e.config.modo; const ord = ordemFalas(e.cena); const k = ord.findIndex(x => x.id === f.id);
      $('#bOrig').disabled = ocupado || (m === 'improviso') || (m === 'corrente' ? k === 0 || bloq : !(e.cena.voz_url || this.tela?.yt || !e.cena.fundo_url));
    },
    selecionar(i) {
      const e = S.estado; this.idx = i; const { v, f } = this.minhas[i]; const p = persDe(e.cena, f.p);
      $('#roteiro').innerHTML = `<span class="pers" style="color:${p.cor === '#e8b04b' ? '#8a5a00' : p.cor}">${esc(p.nome)}</span><span class="fala">${this.textoVisivel(e, f) ? esc(f.texto) : e.config.modo === 'corrente' ? '(ouça a fala anterior e continue a história)' : '(improvise a fala!)'}</span><span class="peq" style="display:block;text-align:center;opacity:.7">${fmtT(f.ini)} → ${fmtT(f.fim)} · ${(f.fim - f.ini).toFixed(1)} s</span>`;
      const ja = e.gravacoes[v.id]?.[f.id]; $('#ajuste').value = 0; $('#ajV').textContent = '0,00 s'; if (ja) mic.setEfeito(ja.efeito); $('#selEf').innerHTML = X.opcoesEfeito(mic.efeitoId);
      this.tela && this.pronto?.then(() => this.tela.seek(Math.max(0, f.ini - 0.5)));
      this.atualizar(e);
    },
    janela(f) { const c = S.estado.cena; return { desde: Math.max(c.ini ?? 0, f.ini - 2.5, 0), ate: Math.min((c.fim ?? c.duracao) + 0.5, f.fim + 0.7) }; },
    legenda(e, f, txt) { const leg = $('#leg'); const p = persDe(e.cena, f.p); leg.innerHTML = `<small style="color:${p.cor}">${esc(p.nome)}</small>${esc(txt || '')}`; leg.classList.remove('oculto'); },
    progresso(f, desde, ate) {
      const tick = () => { if (!this.mix.timers.length) { $('#barra').style.width = '0'; return; } const t = this.mix.tempo(); $('#barra').style.width = Math.min(100, Math.max(0, (t - f.ini) / (f.fim - f.ini) * 100)) + '%'; requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    },
    async ouvirOriginal() {
      const e = S.estado; const { v, f } = this.minhas[this.idx]; await this.pronto; this.ocupado = true; this.atualizarBotoes(e);
      if (e.config.modo === 'corrente') {
        const ord = ordemFalas(e.cena); const ant = ord[ord.findIndex(x => x.id === f.id) - 1]; const g = e.gravacoes[v.id][ant.id]; const buf = await buffer(g.url);
        const { desde } = this.janela(ant); this.legenda(e, ant, '(fala anterior)');
        this.mix.tocar({ desde, ate: ant.fim + 0.5, linhas: [{ buf, ini: ant.ini, fim: ant.fim, ofs: g.ofs }], aoFim: () => { this.ocupado = false; $('#leg').classList.add('oculto'); this.atualizarBotoes(S.estado); } });
        return;
      }
      const { desde, ate } = this.janela(f); this.legenda(e, f, f.texto);
      this.mix.tocar({ desde, ate, originais: [{ ini: f.ini, fim: f.fim }], duck: false, aoFim: () => { this.ocupado = false; $('#leg').classList.add('oculto'); this.atualizarBotoes(S.estado); } });
      this.progresso(f, desde, ate);
    },
    async ouvirTake() {
      const e = S.estado; const { v, f } = this.minhas[this.idx]; await this.pronto; this.ocupado = true; this.atualizarBotoes(e);
      const loc = S.takes[v.id + f.id]; const g = e.gravacoes[v.id]?.[f.id];
      const buf = loc?.buf || (g && await buffer(g.url)); const ofs = (g?.ofs ?? loc?.ofs) || 0;
      const outras = await linhasVersao(e, v, f.id); const { desde, ate } = this.janela(f);
      this.legenda(e, f, this.textoVisivel(e, f) ? f.texto : '');
      this.mix.tocar({ desde, ate, linhas: [...outras, { buf, ini: f.ini, fim: f.fim, ofs }], originais: originaisVersao(e, v), aoFim: () => { this.ocupado = false; $('#leg').classList.add('oculto'); this.atualizarBotoes(S.estado); } });
      this.progresso(f, desde, ate);
    },
    async gravar() {
      const e = S.estado; const { v, f } = this.minhas[this.idx];
      try { await mic.abrir(); } catch (err) { return aviso('Sem microfone: ' + err.message, true); }
      await this.pronto; this.ocupado = true; this.atualizarBotoes(e);
      X.voz()?.pausar(true);
      const ctx = audioCtx(); const { desde, ate } = this.janela(f);
      const outras = await linhasVersao(e, v, f.id);
      const rec = this.rec = mic.gravador(); const partes = []; let inicioRec = null;
      rec.ondataavailable = (ev) => ev.data.size && partes.push(ev.data);
      rec.onstart = () => { inicioRec = ctx.currentTime; };
      const fim = new Promise(ok => rec.onstop = ok);
      rec.start(250);
      const T = this.mix.tocar({ desde, ate, linhas: outras, originais: originaisVersao(e, v), atraso: 0.4, aoFim: () => rec.state === 'recording' && rec.stop() });
      this.progresso(f, desde, ate);
      // contagem regressiva sincronizada com a entrada da fala
      const cont = $('#cont'), num = $('#contN'); cont.classList.remove('oculto'); $('#estado').innerHTML = '<span class="gravando">● GRAVANDO</span>';
      const ate0 = T + (f.ini - desde);
      const anima = () => { const falta = ate0 - ctx.currentTime; if (falta <= 0) { cont.classList.add('oculto'); this.legenda(e, f, this.textoVisivel(e, f) ? f.texto : 'improvise!'); return; } num.textContent = Math.ceil(falta); num.style.setProperty('--p', ((1 - (falta % 1)) * 100) + '%'); requestAnimationFrame(anima); };
      anima();
      await fim; X.voz()?.pausar(false); cont.classList.add('oculto'); $('#leg').classList.add('oculto');
      const blob = new Blob(partes, { type: rec.mimeType || 'audio/webm' });
      const lat = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
      const ofs = Math.max(0, (T - (inicioRec ?? T)) + (f.ini - desde) + lat);
      $('#estado').textContent = 'enviando take...';
      try {
        const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
        S.takes[v.id + f.id] = { buf, ofs, base: ofs };
        const ext = (rec.mimeType || '').includes('mp4') ? 'm4a' : (rec.mimeType || '').includes('ogg') ? 'ogg' : 'webm';
        const up = await X.upload(`gravacoes/${S.estado.codigo}/${S.estado.rodada}/${v.id}-${f.id}.${ext}`, blob, { access: 'public', handleUploadUrl: '/api/upload', contentType: (rec.mimeType || 'audio/webm').split(';')[0] });
        S.takes[v.id + f.id].url = up.url;
        await acao('gravou', { versao: v.id, fala: f.id, url: up.url, ofs, dur: buf.duration, efeito: mic.efeitoId });
        $('#estado').textContent = 'take salvo ✓';
        // avança para a próxima fala sem gravação
        const gravado = this.idx;
        const prox = this.minhas.findIndex(({ v: vv, f: ff }, i) => i > gravado && !S.estado.gravacoes[vv.id]?.[ff.id] && !S.takes[vv.id + ff.id]);
        if (prox >= 0) setTimeout(() => { if (this.idx === gravado && !this.ocupado) this.selecionar(prox); }, 600);
      } catch (err) { console.error(err); $('#estado').textContent = ''; aviso('Não consegui salvar o take: ' + err.message, true); }
      this.ocupado = false; this.atualizar(S.estado);
    },
    async reenviarAjuste() {
      const e = S.estado; const { v, f } = this.minhas[this.idx]; const g = e.gravacoes[v.id]?.[f.id]; if (!g) return;
      const loc = S.takes[v.id + f.id]; const base = loc?.base ?? g.ofs; const ofs = Math.max(0, base + Number($('#ajuste').value));
      if (loc) loc.ofs = ofs; await acao('gravou', { versao: v.id, fala: f.id, url: g.url, ofs, dur: g.dur, efeito: g.efeito }); aviso('Sincronia ajustada.');
    },
  };

  // ================= ESTREIA (CINEMA) =================
  FASES.estreia = {
    async entrar(e, sou) {
      const v = e.versoes[e.estreia.idx];
      $('#palco').innerHTML = `<div class="cinema-sala"><div class="tela letterbox" id="tela"><div class="sanefa"></div><div class="cortinas" id="cort"></div>
        <div class="titulo-versao" id="tit"><div>${esc(e.cena.titulo)}<div style="font:400 .45em 'DM Sans';letter-spacing:.3em;margin-top:10px;color:var(--marfim)">${e.versoes.length > 1 ? 'VERSÃO ' + (e.estreia.idx + 1) + ' DE ' + e.versoes.length + ' · ' + esc(v.nome).toUpperCase() : 'UMA DUBLAGEM DE ' + esc([...new Set(Object.values(v.atrib))].map(j => e.jogadores[j]?.nome || '').join(', ')).toUpperCase()}</div></div></div>
        <div class="legenda oculto" id="leg"></div><div class="contagem oculto" id="cont"><div class="num" id="contN"></div></div><div id="voam"></div></div>
        <div class="poltronas"></div>
        <div class="barra-reacoes" style="margin-top:10px">${REACOES.map(r => `<button data-r="${r}" title="${NOME_REACAO[r]}">${REACAO_SVG[r]}</button>`).join('')}</div>
        <div class="linha" style="margin-top:10px"><span class="mut peq" id="statusCine">Preparando a projeção...</span><span class="esp"></span>${sou ? '<button class="btn peq" id="bPular">Pular</button>' : ''}</div></div>`;
      $('#bPular')?.addEventListener('click', () => acao('pularExibicao'));
      const tela = new Tela($('#tela'), e.cena); const mix = new Mixagem(tela, e.cena);
      let ativo = true; X.limpezas(() => { ativo = false; mix.parar(); tela.destruir(); });
      this.mix = mix; this.v = v; this.visto = new Set(e.reacoes.map(r => r.t + r.jid));
      $$('.barra-reacoes button').forEach(b => b.onclick = () => { const alvo = this.falandoAgora(); acao('reacao', { tipo: b.dataset.r, alvo }, true).catch(() => { }); this.voar(b.dataset.r); });
      await tela.carregar(); await mix.preparar(); const linhas = await linhasVersao(e, v); if (!ativo) return;
      $('#statusCine').textContent = `${linhas.length} falas gravadas carregadas. A sessão vai começar.`;
      const ctx = audioCtx(); if (ctx.state !== 'running') { $('#statusCine').innerHTML = '<button class="btn ouro peq" id="bSom">Toque para ativar o som</button>'; $('#bSom').onclick = () => { ctx.resume(); $('#statusCine').textContent = 'Som ativado.'; }; }
      const c = e.cena; const ini = c.ini ?? 0, fim = c.fim ?? c.duracao;
      const inicioLocal = e.estreia.inicio - S.off; // ms no relógio deste aparelho
      const contador = $('#cont'), num = $('#contN');
      const passo = () => {
        if (!ativo) return; const falta = (inicioLocal - Date.now()) / 1000;
        if (falta > 0) { if (falta < 3.2) { $('#tit').classList.add('oculto'); contador.classList.remove('oculto'); num.textContent = Math.ceil(falta); num.style.setProperty('--p', ((1 - falta % 1) * 100) + '%'); } requestAnimationFrame(passo); return; }
        contador.classList.add('oculto'); $('#tit').classList.add('oculto'); $('#cort').classList.add('abertas'); if (!$('#bSom')) $('#statusCine').textContent = 'Em cartaz agora · reaja com os botões acima';
        const atrasado = Math.max(0, -falta); const desde = Math.min(fim - 0.5, ini + atrasado);
        mix.tocar({ desde, ate: fim, linhas, originais: originaisVersao(e, v), atraso: 0.05, aoFim: () => { $('#cort').classList.remove('abertas'); $('#leg').classList.add('oculto'); $('#statusCine').textContent = 'Fim! Próxima atração em instantes...'; } });
        this.legendas(e, v);
      };
      requestAnimationFrame(passo);
    },
    falandoAgora() { const e = S.estado; if (!this.mix?.timers.length) return null; const t = this.mix.tempo(); const f = e.cena.falas.find(f => t >= f.ini && t <= f.fim); return f ? this.v.atrib[f.id] || null : null; },
    legendas(e, v) {
      const leg = $('#leg'); const it = setInterval(() => {
        if (!this.mix.timers.length) { clearInterval(it); return; }
        const t = this.mix.tempo(); const f = e.cena.falas.find(f => t >= f.ini - 0.05 && t <= f.fim + 0.1);
        if (!f || !e.config.legendas) { leg.classList.add('oculto'); return; }
        const p = persDe(e.cena, f.p); const j = e.jogadores[v.atrib[f.id]];
        leg.innerHTML = `<small style="color:${p.cor}">${esc(p.nome)} · ${j ? 'voz de ' + esc(j.nome) : 'voz original'}</small>${e.config.modo === 'classico' || e.config.modo === 'relampago' ? esc(f.texto || '') : ''}`; leg.classList.remove('oculto');
      }, 100); X.limpezas(() => clearInterval(it));
    },
    voar(tipo) { const el = document.createElement('div'); el.className = 'reacao-voa'; el.style.left = (8 + Math.random() * 84) + '%'; el.innerHTML = REACAO_SVG[tipo]; $('#voam')?.appendChild(el); setTimeout(() => el.remove(), 2700); },
    atualizar(e) { for (const r of e.reacoes) { const k = r.t + r.jid; if (this.visto.has(k)) continue; this.visto.add(k); if (r.jid !== S.eu) this.voar(r.tipo); } },
  };

  // ================= VOTAÇÃO =================
  FASES.votacao = {
    entrar(e) { this.desenhar(e); const t = setInterval(() => { const s = Math.max(0, Math.round((S.estado.prazo - X.agora()) / 1000)); const el = $('#tVoto'); if (el) el.textContent = s + ' s'; }, 300); X.limpezas(() => clearInterval(t)); },
    atualizar(e) { this.desenhar(e); },
    desenhar(e) {
      const porVersao = ['duelo', 'equipes'].includes(e.config.modo);
      const alvos = porVersao ? e.versoes.map(v => ({ id: v.id, nome: v.nome, membros: v.dono })) : [...new Set(e.versoes.flatMap(v => Object.values(v.atrib)))].filter(j => e.jogadores[j]).map(j => ({ id: j, nome: e.jogadores[j].nome, membros: [j] }));
      const meu = e.votos[S.eu]; const nVotos = Object.keys(e.votos).length;
      $('#palco').innerHTML = `<div class="painel centro"><h2>${porVersao ? 'Qual versão levou a estatueta?' : 'Quem foi o melhor dublador?'}</h2><p class="mut">Não vale votar em si mesmo. <span class="pontos" id="tVoto"></span> · ${nVotos} voto(s)</p>
        <div class="grade g3" style="margin-top:14px">${alvos.map(a => { const proprio = a.membros.includes(S.eu) && (porVersao ? true : a.id === S.eu);
          return `<div class="painel alvo-voto ${meu === a.id ? 'sel' : ''}" data-a="${a.id}" style="${proprio ? 'opacity:.45;cursor:not-allowed' : ''}"><div class="linha" style="justify-content:center">${a.membros.map(j => avatarHTML(e.jogadores[j], 54)).join('')}</div><h3>${esc(a.nome)}</h3>${meu === a.id ? '<span class="selo verde">seu voto</span>' : ''}</div>`; }).join('')}</div></div>`;
      $$('.alvo-voto').forEach(el => el.onclick = () => acao('voto', { alvo: el.dataset.a }));
    },
  };

  // ================= RESULTADO =================
  FASES.resultado = {
    async entrar(e, sou) { this.desenhar(e, sou); },
    atualizar(e, sou) { this.desenhar(e, sou); },
    async desenhar(e, sou) {
      const r = e.resultado; const pl = r.placar; const eu = pl.find(p => p.jid === S.eu); const logado = !!e.jogadores[S.eu]?.uid;
      const nomeAlvo = (a) => r.porVersao ? e.versoes.find(v => v.id === a)?.nome : e.jogadores[a]?.nome;
      const top = pl.slice(0, 3); const ordem = [top[1], top[0], top[2]].filter(Boolean);
      $('#palco').innerHTML = `<div class="painel centro"><h2>E o prêmio vai para...</h2>
        <h1 style="color:var(--ouro2);font-family:Limelight">${r.vencedores.length ? r.vencedores.map(a => esc(nomeAlvo(a))).join(' & ') : 'Todo o elenco!'}</h1>
        <div class="podio">${ordem.map(p => { const lugar = pl.indexOf(p) + 1; return `<div class="deg" style="height:${[0, 170, 130, 100][lugar]}px">${avatarHTML(e.jogadores[p.jid], 46)}<div class="lugar">${lugar}º</div><div class="peq">${esc(p.nome)}</div></div>`; }).join('')}</div>
        <table style="width:100%;border-collapse:collapse;text-align:left;margin-top:10px"><tr class="mut peq"><th>Dublador</th><th>Participação</th><th>Falas</th><th>Reações</th><th>Votos</th><th>Vitória</th><th>Total</th></tr>
        ${pl.map(p => `<tr style="border-top:1px solid var(--borda)"><td>${esc(p.nome)}</td><td>${p.participacao}</td><td>${p.falas}</td><td>${p.reacoes}</td><td>${p.votos}</td><td>${p.vitoria}</td><td class="pontos">${p.total}${p.creditado !== undefined && p.creditado < p.total ? ` <span class="peq mut">(${p.creditado} creditados — teto diário)</span>` : ''}</td></tr>`).join('')}</table>
        <p style="margin-top:14px">${eu ? (logado ? `Você ganhou <b class="pontos">${eu.creditado ?? eu.total} pontos</b> na sua conta. <a href="/camarim">Gastar no Camarim</a>` : `Você fez <b>${eu.total} pontos</b>, mas como convidado eles não ficam salvos. <button class="btn peq" id="bLogin">Entrar com Google</button>`) : ''}</p>
        <div class="barra-reacoes">${REACOES.map(x => `<button data-r="${x}">${REACAO_SVG[x]}</button>`).join('')}</div>
        <div class="linha" style="margin-top:14px;justify-content:center">${sou ? '<button class="btn ouro grande" id="bProx">Próxima rodada</button>' : '<p class="mut">O anfitrião vai abrir a próxima rodada.</p>'}</div></div>`;
      $('#bProx')?.addEventListener('click', () => acao('proxima'));
      $('#bLogin')?.addEventListener('click', entrarGoogle);
      $$('.barra-reacoes button').forEach(b => b.onclick = () => acao('reacao', { tipo: b.dataset.r }, true).catch(() => { }));
      if (logado) perfil(true);
    },
  };
}

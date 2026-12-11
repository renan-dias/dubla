import { sql, schema, json, corpo, id } from './_lib/db.js';
import { usuario, garantirUsuario } from './_lib/auth.js';
import * as J from './_lib/jogo.js';
import { LIMITE_DIARIO } from '../js/catalogo.js';

const PRESENCA_MS = 20000;

async function carregar(c) { const r = await sql`SELECT estado, versao FROM dub_salas WHERE codigo = ${c}`; return r[0] || null; }
async function salvar(c, estado, versao) {
  const r = await sql`UPDATE dub_salas SET estado = ${JSON.stringify(estado)}::jsonb, versao = versao + 1, publica = ${estado.publica}, fase = ${estado.fase}, atualizado = now()
    WHERE codigo = ${c} AND versao = ${versao} RETURNING versao`;
  return r[0]?.versao || null;
}
async function presencas(c) {
  const r = await sql`SELECT jid FROM dub_presenca WHERE sala = ${c} AND visto > now() - interval '20 seconds'`;
  return Object.fromEntries(r.map(x => [x.jid, true]));
}
// Aplica uma mutação com controle otimista de versão (várias pessoas clicando ao mesmo tempo).
async function mutar(c, fn) {
  for (let i = 0; i < 6; i++) {
    const s = await carregar(c); if (!s) throw new Erro(404, 'Sala não encontrada.');
    const e = s.estado; const r = await fn(e);
    if (r === false) return { estado: e, versao: s.versao, semMudanca: true };
    const v = await salvar(c, e, s.versao);
    if (v) return { estado: e, versao: v, extra: r };
    await new Promise(ok => setTimeout(ok, 40 + Math.random() * 120));
  }
  throw new Erro(409, 'Sala ocupada, tente de novo.');
}
class Erro extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const autent = (e, jid, t) => { const j = e.jogadores[jid]; if (!j || j.tok !== t) throw new Erro(403, 'Jogador inválido.'); return j; };
const soHost = (e, jid) => { if (e.host !== jid) throw new Erro(403, 'Só o anfitrião pode fazer isso.'); };

// Transições por tempo: feitas por qualquer cliente que sincroniza (não há servidor rodando sozinho).
function transicoes(e, pres, agora) {
  let mudou = false;
  const ids = J.ativos(e, pres);
  if (e.host && !pres[e.host] && ids.length) { e.host = ids[0]; mudou = true; }
  if (e.fase === 'gravacao') {
    const gravadores = new Set(); for (const v of e.versoes) for (const j of Object.values(v.atrib)) gravadores.add(j);
    const faltam = [...gravadores].filter(j => pres[j] && !e.prontos[j]);
    if ((e.prazo && agora > e.prazo) || (gravadores.size && !faltam.length)) { J.iniciarEstreia(e, agora); mudou = true; }
  } else if (e.fase === 'estreia') {
    if (J.avancarEstreia(e, agora)) mudou = true;
  } else if (e.fase === 'votacao') {
    const eleitores = ids.filter(j => pres[j]);
    if ((e.prazo && agora > e.prazo) || (eleitores.length && eleitores.every(j => e.votos[j]))) { J.finalizar(e); mudou = true; }
  }
  return mudou;
}

async function premiar(e) {
  // grava pontos no banco para quem está logado; teto diário evita farm
  for (const p of e.resultado.placar) {
    const uid = e.jogadores[p.jid]?.uid; if (!uid || p.total <= 0) continue;
    const venceu = p.vitoria > 0 ? 1 : 0;
    const r = await sql`UPDATE dub_usuarios SET
        pontos_hoje = CASE WHEN hoje = CURRENT_DATE THEN pontos_hoje ELSE 0 END, hoje = CURRENT_DATE WHERE id = ${uid} RETURNING pontos_hoje`;
    if (!r[0]) continue;
    const ganho = Math.max(0, Math.min(p.total, LIMITE_DIARIO - r[0].pontos_hoje));
    p.creditado = ganho;
    await sql`UPDATE dub_usuarios SET pontos = pontos + ${ganho}, total = total + ${ganho}, pontos_hoje = pontos_hoje + ${ganho},
      partidas = partidas + 1, vitorias = vitorias + ${venceu} WHERE id = ${uid}`;
  }
  await sql`INSERT INTO dub_partidas (sala, rodada, modo, cena, jogadores, placar) VALUES (${e.codigo}, ${e.rodada}, ${e.config.modo}, ${e.cena?.id || null}, ${e.ordem.length}, ${JSON.stringify(e.resultado.placar)}::jsonb)`;
}

export default async function handler(req, res) {
  try {
    await schema();
    if (req.method === 'GET') return await get(req, res);
    if (req.method === 'POST') return await post(req, res);
    json(res, 405, { erro: 'Método não permitido' });
  } catch (err) {
    if (!(err instanceof Erro)) console.error(err);
    json(res, err.code || 500, { erro: err instanceof Erro ? err.message : 'Erro no servidor' });
  }
}

async function get(req, res) {
  const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  if (q.lista) {
    const r = await sql`SELECT s.codigo, s.estado->>'nome' AS nome, s.fase, s.estado->'config'->>'modo' AS modo, s.estado->'cena'->>'titulo' AS cena,
        (s.estado->'config'->>'maxJog')::int AS max, s.estado->>'host' AS host,
        (SELECT count(*) FROM dub_presenca p WHERE p.sala = s.codigo AND p.visto > now() - interval '20 seconds')::int AS online
      FROM dub_salas s WHERE s.publica AND s.atualizado > now() - interval '30 minutes' ORDER BY s.atualizado DESC LIMIT 40`;
    return json(res, 200, { salas: r.filter(s => s.online > 0), agora: Date.now() });
  }
  const c = String(q.c || '').toUpperCase();
  let s = await carregar(c); if (!s) throw new Erro(404, 'Sala não encontrada.');
  const jid = q.j, t = q.t; let sinais = [];
  if (jid && s.estado.jogadores[jid]?.tok === t) {
    await sql`INSERT INTO dub_presenca (sala, jid) VALUES (${c}, ${jid}) ON CONFLICT (sala, jid) DO UPDATE SET visto = now()`;
    sinais = await sql`DELETE FROM dub_sinais WHERE sala = ${c} AND para = ${jid} RETURNING de, dados`;
  }
  const pres = await presencas(c);
  const agora = Date.now();
  if (transicoes(structuredClone(s.estado), pres, agora)) {
    const r = await mutar(c, e => transicoes(e, pres, agora) ? true : false);
    s = { estado: r.estado, versao: r.versao };
    if (s.estado.fase === 'resultado' && !s.estado.resultado.salvo) {
      const r2 = await mutar(c, e => { if (e.fase !== 'resultado' || e.resultado.salvo) return false; e.resultado.salvo = true; return 'premiar'; });
      if (r2.extra === 'premiar') { await premiar(r2.estado); const r3 = await mutar(c, e => { e.resultado = r2.estado.resultado; return true; }); s = { estado: r3.estado, versao: r3.versao }; }
      else s = { estado: r2.estado, versao: r2.versao };
    }
  }
  if (q.v && Number(q.v) === s.versao && !sinais.length) return json(res, 200, { mesmo: true, versao: s.versao, agora, pres });
  json(res, 200, { estado: J.publico(s.estado), versao: s.versao, agora, pres, sinais });
}

async function post(req, res) {
  const b = await corpo(req);
  const acao = b.acao; const agora = Date.now();
  if (acao === 'criar') {
    const u = await usuario(req); if (u) await garantirUsuario(u);
    let c; for (let i = 0; i < 5; i++) { c = id(5).toUpperCase(); const ex = await carregar(c); if (!ex) break; }
    const e = J.novaSala(c, b.nomeSala, b.publica);
    const jid = 'j' + id(8), tok = id(24);
    e.jogadores[jid] = { id: jid, nome: String(b.nome || 'Dublador').slice(0, 20), cor: J.CORES[0], avatar: b.avatar ?? 0, uid: u?.id || null, foto: u?.avatar || null, tok, voz: { ligada: false, mudo: false } };
    e.ordem.push(jid); e.host = jid;
    if (b.config) Object.assign(e.config, limparConfig(b.config));
    await sql`INSERT INTO dub_salas (codigo, estado, publica, fase) VALUES (${c}, ${JSON.stringify(e)}::jsonb, ${e.publica}, ${e.fase})`;
    await sql`INSERT INTO dub_presenca (sala, jid) VALUES (${c}, ${jid}) ON CONFLICT DO NOTHING`;
    return json(res, 200, { c, jid, t: tok });
  }
  const c = String(b.c || '').toUpperCase();
  if (acao === 'entrar') {
    const u = await usuario(req); if (u) await garantirUsuario(u);
    const pres = await presencas(c);
    const r = await mutar(c, e => {
      if (b.jid && e.jogadores[b.jid]?.tok === b.t) { const j = e.jogadores[b.jid]; if (b.nome) j.nome = String(b.nome).slice(0, 20); if (u) { j.uid = u.id; j.foto = u.avatar; } return { jid: b.jid, t: b.t }; }
      if (u && e.expulsos.includes(u.id)) throw new Erro(403, 'Você foi removido desta sala pelo anfitrião.');
      const online = Object.keys(pres).filter(j => e.jogadores[j]).length;
      if (online >= e.config.maxJog) throw new Erro(403, 'Sala cheia.');
      // reaproveita o mesmo jogador se a conta Google já está na sala
      if (u) { const ex = Object.values(e.jogadores).find(j => j.uid === u.id); if (ex) return { jid: ex.id, t: ex.tok }; }
      const jid = 'j' + id(8), tok = id(24);
      const usadas = new Set(Object.values(e.jogadores).map(j => j.cor));
      e.jogadores[jid] = { id: jid, nome: String(b.nome || 'Dublador').slice(0, 20), cor: J.CORES.find(x => !usadas.has(x)) || J.CORES[e.ordem.length % 16], avatar: b.avatar ?? 0, uid: u?.id || null, foto: u?.avatar || null, tok, voz: { ligada: false, mudo: false },
        espectador: !['saguao', 'elenco'].includes(e.fase) };
      e.ordem.push(jid);
      if (!e.host || !pres[e.host]) e.host = jid;
      e.chat.push({ t: agora, sis: true, txt: e.jogadores[jid].nome + ' entrou na sala.' }); e.chat = e.chat.slice(-40);
      return { jid, t: tok };
    });
    await sql`INSERT INTO dub_presenca (sala, jid) VALUES (${c}, ${r.extra.jid}) ON CONFLICT (sala, jid) DO UPDATE SET visto = now()`;
    return json(res, 200, { ...r.extra, c });
  }
  const jid = b.jid, t = b.t;
  if (acao === 'sinal') {
    const s = await carregar(c); if (!s) throw new Erro(404, 'Sala não encontrada.'); autent(s.estado, jid, t);
    if (!s.estado.jogadores[b.para]) throw new Erro(400, 'Destino inválido.');
    await sql`INSERT INTO dub_sinais (sala, de, para, dados) VALUES (${c}, ${jid}, ${b.para}, ${JSON.stringify(b.dados).slice(0, 20000)}::jsonb)`;
    await sql`DELETE FROM dub_sinais WHERE criado < now() - interval '2 minutes'`;
    return json(res, 200, { ok: true });
  }
  let cenaNova = null;
  if (acao === 'cena') {
    const r = await sql`SELECT * FROM dub_cenas WHERE id = ${b.cena}`; if (!r[0]) throw new Erro(404, 'Cena não encontrada.');
    const x = r[0];
    if (!x.falas?.length) throw new Erro(400, 'Essa cena ainda não tem falas marcadas.');
    cenaNova = { id: x.id, titulo: x.titulo, fonte: x.fonte, video_url: x.video_url, youtube_id: x.youtube_id, fundo_url: x.fundo_url, voz_url: x.voz_url,
      duracao: x.duracao, personagens: x.personagens, falas: x.falas, creditos: x.creditos, thumb: x.thumb, ini: x.falas.length ? Math.max(0, Math.min(...x.falas.map(f => f.ini)) - 1.5) : 0,
      fim: x.falas.length ? Math.min(x.duracao || 9999, Math.max(...x.falas.map(f => f.fim)) + 2) : x.duracao };
    await sql`UPDATE dub_cenas SET jogadas = jogadas + 1 WHERE id = ${x.id}`;
  }
  const pres = await presencas(c); pres[jid] = true;
  const r = await mutar(c, e => {
    const eu = autent(e, jid, t); const ids = J.ativos(e, pres);
    switch (acao) {
      case 'sair': delete e.jogadores[jid]; e.ordem = e.ordem.filter(x => x !== jid); for (const k of Object.keys(e.elenco)) if (e.elenco[k] === jid) delete e.elenco[k];
        if (e.host === jid) e.host = J.ativos(e, pres).find(x => x !== jid) || e.ordem[0] || null; e.chat.push({ t: agora, sis: true, txt: eu.nome + ' saiu.' }); return true;
      case 'config': soHost(e, jid); if (!['saguao', 'elenco'].includes(e.fase)) throw new Erro(400, 'A rodada já começou.');
        Object.assign(e.config, limparConfig(b.config || {})); if (typeof b.publica === 'boolean') e.publica = b.publica; if (b.nomeSala) e.nome = String(b.nomeSala).slice(0, 40); return true;
      case 'cena': soHost(e, jid); if (!['saguao', 'elenco'].includes(e.fase)) throw new Erro(400, 'A rodada já começou.'); e.cena = cenaNova; e.elenco = {}; return true;
      case 'elenco': soHost(e, jid); if (!e.cena) throw new Erro(400, 'Escolha uma cena primeiro.'); e.fase = 'elenco';
        if (!Object.keys(e.elenco).length) J.sortearElenco(e, ids);
        ids.forEach((j, i) => { if (!e.times[j]) e.times[j] = i % 2 ? 'azul' : 'vermelho'; }); return true;
      case 'voltar': soHost(e, jid); if (e.fase !== 'elenco') return false; e.fase = 'saguao'; return true;
      case 'pegar': { if (e.fase !== 'elenco') throw new Erro(400, 'Agora não.'); const p = b.pers; if (!e.cena.personagens.some(x => x.id === p)) throw new Erro(400, 'Personagem inválido.');
        if (b.soltar && e.host === jid) { delete e.elenco[p]; return true; } const alvo = b.para && e.host === jid ? b.para : jid; if (e.elenco[p] === alvo && !b.para) delete e.elenco[p]; else e.elenco[p] = alvo; return true; }
      case 'sortear': soHost(e, jid); J.sortearElenco(e, ids); return true;
      case 'time': { const alvo = e.host === jid && b.para ? b.para : jid; e.times[alvo] = b.time === 'azul' ? 'azul' : 'vermelho'; return true; }
      case 'iniciar': { soHost(e, jid); if (e.fase !== 'elenco') throw new Erro(400, 'Abra o elenco primeiro.');
        const m = J.modo(e); if (ids.length < m.min) throw new Erro(400, `O modo ${m.nome} precisa de pelo menos ${m.min} jogadores.`);
        e.versoes = J.montarVersoes(e, ids); e.gravacoes = Object.fromEntries(e.versoes.map(v => [v.id, {}])); e.prontos = {};
        if (!e.versoes.some(v => Object.keys(v.atrib).length)) throw new Erro(400, 'Ninguém pegou personagem.');
        e.fase = 'gravacao'; e.prazo = agora + (e.config.modo === 'relampago' ? 90 : e.config.tempoGravacao) * 1000 + 3000; e.votos = {}; e.reacoes = []; return true; }
      case 'gravou': { if (e.fase !== 'gravacao') throw new Erro(400, 'A gravação acabou.'); const v = e.versoes.find(x => x.id === b.versao);
        if (!v || v.atrib[b.fala] !== jid) throw new Erro(403, 'Essa fala não é sua.');
        if (e.config.modo === 'relampago' && e.gravacoes[v.id][b.fala]) throw new Erro(400, 'No Relâmpago é um take só!');
        if (!/^https:\/\/[a-z0-9.-]+\.public\.blob\.vercel-storage\.com\//.test(b.url || '')) throw new Erro(400, 'Arquivo inválido.');
        e.gravacoes[v.id][b.fala] = { url: b.url, ofs: Number(b.ofs) || 0, dur: Number(b.dur) || 0, efeito: String(b.efeito || 'natural').slice(0, 20), jid, t: agora };
        delete e.prontos[jid]; return 'gravou'; }
      case 'pronto': if (e.fase !== 'gravacao') return false; e.prontos[jid] = !!(b.pronto ?? true); if (!e.prontos[jid]) delete e.prontos[jid]; return true;
      case 'forcarEstreia': soHost(e, jid); if (e.fase !== 'gravacao') return false; J.iniciarEstreia(e, agora); return true;
      case 'pularExibicao': soHost(e, jid); if (e.fase !== 'estreia') return false; e.estreia.inicio = agora - J.duracaoCena(e.cena) * 1000 - 3000; J.avancarEstreia(e, agora); return true;
      case 'reacao': if (!['estreia', 'resultado', 'votacao'].includes(e.fase) || !J.reacaoValida(b.tipo)) return false;
        if (e.reacoes.filter(x => x.jid === jid && agora - x.t < 1500).length >= 2) return false;
        e.reacoes.push({ t: agora, jid, tipo: b.tipo, alvo: e.jogadores[b.alvo] ? b.alvo : null }); e.reacoes = e.reacoes.slice(-300); return true;
      case 'voto': { if (e.fase !== 'votacao') throw new Erro(400, 'Votação fechada.'); const alvos = J.alvosVoto(e); if (!alvos.includes(b.alvo)) throw new Erro(400, 'Voto inválido.');
        if (b.alvo === jid || e.versoes.find(v => v.id === b.alvo)?.dono.length === 1 && e.versoes.find(v => v.id === b.alvo).dono[0] === jid) throw new Erro(400, 'Não vale votar em si mesmo!');
        if (e.config.modo === 'equipes' && e.versoes.find(v => v.id === b.alvo)?.dono.includes(jid)) throw new Erro(400, 'Vote no outro time!');
        e.votos[jid] = b.alvo; return true; }
      case 'proxima': soHost(e, jid); if (e.fase !== 'resultado') return false; e.historico.push({ rodada: e.rodada, cena: e.cena?.titulo, placar: e.resultado.placar.slice(0, 5) }); e.historico = e.historico.slice(-10); J.limparRodada(e); return true;
      case 'expulsar': { soHost(e, jid); const alvo = e.jogadores[b.para]; if (!alvo || b.para === jid) return false; if (alvo.uid) e.expulsos.push(alvo.uid);
        delete e.jogadores[b.para]; e.ordem = e.ordem.filter(x => x !== b.para); e.chat.push({ t: agora, sis: true, txt: alvo.nome + ' foi removido pelo anfitrião.' }); return true; }
      case 'chat': { const txt = String(b.txt || '').trim().slice(0, 200); if (!txt) return false; e.chat.push({ t: agora, jid, txt }); e.chat = e.chat.slice(-40); return true; }
      case 'voz': eu.voz = { ligada: !!b.ligada, mudo: !!b.mudo }; return true;
      case 'anfitriao': soHost(e, jid); if (!e.jogadores[b.para]) return false; e.host = b.para; return true;
      default: throw new Erro(400, 'Ação desconhecida.');
    }
  });
  if (r.extra === 'gravou') await sql`INSERT INTO dub_gravacoes (sala, rodada, versao, fala, jid, uid, url, efeito, ofs, dur) VALUES (${c}, ${r.estado.rodada}, ${b.versao}, ${b.fala}, ${jid}, ${r.estado.jogadores[jid]?.uid || null}, ${b.url}, ${b.efeito || 'natural'}, ${Number(b.ofs) || 0}, ${Number(b.dur) || 0})`;
  json(res, 200, { ok: true, versao: r.versao, estado: J.publico(r.estado), agora: Date.now() });
}

function limparConfig(c) {
  const o = {};
  if (c.modo && ['classico', 'improviso', 'duelo', 'relampago', 'corrente', 'equipes'].includes(c.modo)) o.modo = c.modo;
  if (c.maxJog) o.maxJog = Math.max(2, Math.min(16, Number(c.maxJog) || 10));
  if (typeof c.voz === 'boolean') o.voz = c.voz;
  if (typeof c.legendas === 'boolean') o.legendas = c.legendas;
  if (c.tempoGravacao) o.tempoGravacao = Math.max(60, Math.min(900, Number(c.tempoGravacao) || 300));
  return o;
}

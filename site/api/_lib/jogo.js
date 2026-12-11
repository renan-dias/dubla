// Regras do jogo (funções puras sobre o estado da sala).
import { MODOS, REACOES } from '../../js/catalogo.js';

export const CORES = ['#e8b04b', '#e05a47', '#4fa3d9', '#7bc96f', '#b07be0', '#e07bb4', '#4fd1c5', '#f08a3c', '#c9c95a', '#8a9bd9', '#d97b7b', '#6fc9a8', '#d9a86f', '#9f7be0', '#7bb4e0', '#e0d07b'];

export function novaSala(codigo, nomeSala, publica) {
  return {
    codigo, nome: (nomeSala || 'Sessão da Meia-Noite').slice(0, 40), publica: !!publica, criado: Date.now(), host: null,
    config: { modo: 'classico', maxJog: 10, voz: true, tempoGravacao: 300, legendas: true },
    jogadores: {}, ordem: [], expulsos: [], cena: null, fase: 'saguao', rodada: 1,
    elenco: {}, times: {}, versoes: [], gravacoes: {}, prontos: {}, prazo: null, estreia: null,
    reacoes: [], votos: {}, resultado: null, chat: [], historico: [],
  };
}

export function publico(e) {
  const c = structuredClone(e);
  for (const j of Object.values(c.jogadores)) delete j.tok;
  return c;
}

export const modo = (e) => MODOS.find(m => m.id === e.config.modo) || MODOS[0];

export function ativos(e, presenca) {
  return e.ordem.filter(j => e.jogadores[j] && !e.jogadores[j].espectador && (presenca ? presenca[j] : true));
}

// Monta as versões (quem grava cada fala) conforme o modo.
export function montarVersoes(e, ids) {
  const falas = e.cena.falas, pers = e.cena.personagens;
  const m = e.config.modo;
  if (m === 'duelo') {
    return ids.map(j => ({ id: 'v_' + j, nome: 'Versão de ' + e.jogadores[j].nome, dono: [j], atrib: Object.fromEntries(falas.map(f => [f.id, j])) }));
  }
  if (m === 'equipes') {
    const times = { vermelho: [], azul: [] };
    ids.forEach((j, i) => { const t = e.times[j] || (i % 2 ? 'azul' : 'vermelho'); times[t].push(j); });
    if (!times.azul.length && times.vermelho.length > 1) times.azul.push(times.vermelho.pop());
    return Object.entries(times).filter(([, js]) => js.length).map(([t, js]) => {
      const porPers = {}; pers.forEach((p, i) => { porPers[p.id] = js[i % js.length]; });
      return { id: 'v_' + t, nome: t === 'vermelho' ? 'Time Vermelho' : 'Time Azul', time: t, dono: js, atrib: Object.fromEntries(falas.map(f => [f.id, porPers[f.p] || js[0]])) };
    });
  }
  if (m === 'corrente') {
    const ord = [...falas].sort((a, b) => a.ini - b.ini);
    return [{ id: 'v_unica', nome: 'A corrente', dono: ids, atrib: Object.fromEntries(ord.map((f, i) => [f.id, ids[i % ids.length]])) }];
  }
  // clássico / improviso / relâmpago: elenco escolhido; papéis sem dono ficam com a voz original
  const atrib = {};
  for (const f of falas) { const j = e.elenco[f.p]; if (j && ids.includes(j)) atrib[f.id] = j; }
  return [{ id: 'v_unica', nome: e.cena.titulo, dono: ids, atrib }];
}

export function sortearElenco(e, ids) {
  const pers = [...e.cena.personagens].sort(() => Math.random() - 0.5);
  const js = [...ids].sort(() => Math.random() - 0.5);
  e.elenco = {};
  pers.forEach((p, i) => { if (js.length) e.elenco[p.id] = js[i % js.length]; });
}

export function duracaoCena(c) { return Math.max(1, (c.fim ?? c.duracao) - (c.ini ?? 0)); }

export function iniciarEstreia(e, agora) {
  e.fase = 'estreia'; e.estreia = { idx: 0, inicio: agora + 6000 }; e.reacoes = []; e.prazo = null;
}

export function avancarEstreia(e, agora) {
  const fimAtual = e.estreia.inicio + duracaoCena(e.cena) * 1000 + 2500;
  if (agora < fimAtual) return false;
  if (e.estreia.idx + 1 < e.versoes.length) { e.estreia = { idx: e.estreia.idx + 1, inicio: agora + 5000 }; return true; }
  const alvos = alvosVoto(e);
  if (alvos.length >= 2) { e.fase = 'votacao'; e.votos = {}; e.prazo = agora + 35000; }
  else finalizar(e);
  return true;
}

export function alvosVoto(e) {
  if (['duelo', 'equipes'].includes(e.config.modo)) return e.versoes.map(v => v.id);
  const set = new Set(); for (const v of e.versoes) for (const j of Object.values(v.atrib)) set.add(j);
  return [...set].filter(j => e.jogadores[j]);
}

// Pontuação: participação + falas gravadas + reações + votos + bônus do vencedor.
export function finalizar(e) {
  const pts = {};
  const add = (j, k, v) => { if (!e.jogadores[j]) return; pts[j] ||= { total: 0, falas: 0, reacoes: 0, votos: 0, vitoria: 0, participacao: 0 }; pts[j][k] += v; pts[j].total += v; };
  const falasPor = {};
  for (const v of Object.values(e.gravacoes)) for (const g of Object.values(v)) falasPor[g.jid] = (falasPor[g.jid] || 0) + 1;
  for (const [j, n] of Object.entries(falasPor)) { add(j, 'participacao', 10); add(j, 'falas', Math.min(30, n * 3)); }
  const reac = {}; for (const r of e.reacoes) if (r.alvo && r.alvo !== r.jid) reac[r.alvo] = (reac[r.alvo] || 0) + 1;
  for (const [j, n] of Object.entries(reac)) add(j, 'reacoes', Math.min(20, n));
  const contagem = {}; for (const a of Object.values(e.votos)) contagem[a] = (contagem[a] || 0) + 1;
  const porVersao = ['duelo', 'equipes'].includes(e.config.modo);
  for (const [a, n] of Object.entries(contagem)) {
    const membros = porVersao ? (e.versoes.find(v => v.id === a)?.dono || []) : [a];
    for (const j of membros) add(j, 'votos', 20 * n);
  }
  const max = Math.max(0, ...Object.values(contagem));
  const vencedores = max > 0 ? Object.keys(contagem).filter(a => contagem[a] === max) : [];
  for (const a of vencedores) { const membros = porVersao ? (e.versoes.find(v => v.id === a)?.dono || []) : [a]; for (const j of membros) add(j, 'vitoria', 30); }
  const placar = Object.entries(pts).map(([jid, p]) => ({ jid, nome: e.jogadores[jid]?.nome, ...p })).sort((a, b) => b.total - a.total);
  e.resultado = { placar, vencedores, contagem, porVersao, salvo: false };
  e.fase = 'resultado'; e.prazo = null;
}

export function limparRodada(e) {
  e.fase = 'saguao'; e.versoes = []; e.gravacoes = {}; e.prontos = {}; e.prazo = null; e.estreia = null; e.reacoes = []; e.votos = {};
  e.resultado = null; e.rodada += 1; for (const j of Object.values(e.jogadores)) j.espectador = false;
}

export const reacaoValida = (t) => REACOES.includes(t);

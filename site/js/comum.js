// Utilidades comuns: API, login Google (Neon Auth), identidade de convidado, avisos e cabeçalho.
import { ICONE, CLAQUETE, avatarHTML } from './arte.js';
export { ICONE, avatarHTML };
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtT = (s) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); return `${m}:${(s % 60).toFixed(1).padStart(4, '0')}`; };

let cfgP = null, authP = null, tokenCache = null, semSessaoAte = 0;
export const config = () => (cfgP ||= fetch('/api/config').then(r => r.json()).catch(() => ({})));
export async function authClient() {
  return (authP ||= (async () => { const c = await config(); if (!c.authUrl) return null; const m = await import('/vendor/auth.js'); return m.createAuthClient(c.authUrl); })().catch(e => { console.warn('auth', e); return null; }));
}
export async function token() {
  if (tokenCache && tokenCache.exp > Date.now() + 30000) return tokenCache.t;
  if (Date.now() < semSessaoAte) return null;
  const a = await authClient(); if (!a) return null;
  try {
    const r = await a.getSession(); if (!r?.data?.user) { semSessaoAte = Date.now() + 60000; return null; }
    let t = r.data.session?.token;
    if (!t || t.split('.').length !== 3) { const c = await config(); const x = await fetch(c.authUrl + '/token', { credentials: 'include' }); t = x.ok ? (await x.json()).token : null; }
    if (!t) return null;
    const exp = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; tokenCache = { t, exp }; return t;
  } catch { return null; }
}
export async function sessao() { const a = await authClient(); if (!a) return null; try { const r = await a.getSession(); return r?.data?.user ? r.data : null; } catch { return null; } }
export async function entrarGoogle() {
  const a = await authClient(); if (!a) return aviso('Login indisponível no momento.', true);
  try {
    const r = await a.signIn.social({ provider: 'google', callbackURL: location.href });
    if (r?.error) throw new Error(r.error.message || r.error.code || 'erro');
  } catch (e) {
    console.warn(e);
    aviso(/callback/i.test(e.message || '') ? 'O login com Google ainda está sendo liberado para este endereço. Por enquanto, jogue como convidado.' : 'Não consegui abrir o login do Google (' + (e.message || 'erro') + '). Você pode jogar como convidado.', true, 7000);
  }
}
export async function sairConta() { const a = await authClient(); try { await a?.signOut(); } catch { } tokenCache = null; location.reload(); }

export async function api(rota, dados, metodo) {
  const h = { 'Content-Type': 'application/json' };
  const t = await token(); if (t) h.Authorization = 'Bearer ' + t;
  const op = dados !== undefined ? { method: metodo || 'POST', headers: h, body: JSON.stringify(dados) } : { headers: h };
  const r = await fetch(rota, op);
  let j = {}; try { j = await r.json(); } catch { }
  if (!r.ok) { const e = new Error(j.erro || 'Erro ' + r.status); e.status = r.status; e.dados = j; throw e; }
  return j;
}

// Convidado: nome/avatar local e uma chave secreta para editar as próprias cenas sem login.
export function convidado() {
  let c = null; try { c = JSON.parse(localStorage.getItem('dub_convidado')); } catch { }
  if (!c?.chave) { c = { nome: '', avatar: Math.floor(Math.random() * 10), chave: crypto.randomUUID() }; localStorage.setItem('dub_convidado', JSON.stringify(c)); }
  return c;
}
export function salvarConvidado(p) { const c = { ...convidado(), ...p }; localStorage.setItem('dub_convidado', JSON.stringify(c)); return c; }

export function aviso(msg, erro = false, ms = 3800) {
  let box = $('#toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'toast' + (erro ? ' erro' : ''); t.textContent = msg; box.appendChild(t); setTimeout(() => t.remove(), ms);
}
export function modal(html, aoAbrir) {
  const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="painel">${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-fechar]')) m.remove(); });
  document.body.appendChild(m); aoAbrir?.(m); return m;
}

let perfilP = null;
export function perfil(forcar) { if (forcar) perfilP = null; return (perfilP ||= token().then(t => t ? api('/api/eu').then(r => r.perfil) : null).catch(() => null)); }

export async function topo(ativo) {
  const el = document.createElement('header'); el.className = 'topo';
  el.innerHTML = `<a class="marca" href="/">${CLAQUETE.replace('class="claquete"', 'class="claquete" style="width:38px;height:34px"')}<b>Dublagem</b></a>
    <nav>${[['/', 'Saguão'], ['/biblioteca', 'Biblioteca'], ['/editor', 'Estúdio de cenas'], ['/camarim', 'Camarim'], ['/creditos', 'Créditos']].map(([h, t]) => `<a href="${h}" class="${ativo === h ? 'ativo' : ''}">${t}</a>`).join('')}</nav>
    <div class="conta" id="conta"><span class="mut peq">...</span></div>`;
  document.body.prepend(el);
  const conta = $('#conta', el);
  const s = await sessao();
  if (s) {
    const p = await perfil();
    conta.innerHTML = `<span class="pontos" title="Pontos para gastar">${p ? p.pontos.toLocaleString('pt-BR') + ' pts' : ''}</span>${s.user.image ? `<img src="${esc(s.user.image)}" alt="" referrerpolicy="no-referrer">` : ''}<button class="btn peq" id="btnSair" title="Sair da conta">${ICONE.sair}</button>`;
    $('#btnSair', el).onclick = sairConta;
  } else {
    conta.innerHTML = `<button class="btn peq" id="btnGoogle"><span style="width:18px;height:18px;display:inline-flex">${ICONE.google}</span> <span class="txt-google">Entrar com Google</span></button>`;
    $('#btnGoogle', el).onclick = entrarGoogle;
  }
  return s;
}
export function rodape() {
  const f = document.createElement('footer'); f.className = 'rodape';
  f.innerHTML = `Dublagem · jogo gratuito de dublagem em grupo · feito para as aulas do Prof. Renan Barbono · <a href="/creditos">créditos e licenças</a>`;
  document.body.appendChild(f);
}

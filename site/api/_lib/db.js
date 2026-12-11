import { neon } from '@neondatabase/serverless';
export const sql = neon(process.env.DATABASE_URL);
let pronto = null;
export function schema() {
  if (!pronto) pronto = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS dub_salas (codigo text PRIMARY KEY, estado jsonb NOT NULL, versao int NOT NULL DEFAULT 1,
      publica boolean NOT NULL DEFAULT false, fase text, atualizado timestamptz NOT NULL DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS dub_presenca (sala text, jid text, visto timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (sala, jid))`;
    await sql`CREATE TABLE IF NOT EXISTS dub_sinais (id bigserial PRIMARY KEY, sala text, de text, para text, dados jsonb, criado timestamptz DEFAULT now())`;
    await sql`CREATE INDEX IF NOT EXISTS dub_sinais_para ON dub_sinais (sala, para)`;
    await sql`CREATE TABLE IF NOT EXISTS dub_usuarios (id text PRIMARY KEY, nome text, email text, avatar text, pontos int NOT NULL DEFAULT 0,
      total int NOT NULL DEFAULT 0, desbloqueios text[] NOT NULL DEFAULT '{}', partidas int NOT NULL DEFAULT 0, vitorias int NOT NULL DEFAULT 0,
      hoje date, pontos_hoje int NOT NULL DEFAULT 0, criado timestamptz DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS dub_cenas (id text PRIMARY KEY, titulo text NOT NULL, dono text, dono_nome text, fonte text NOT NULL,
      video_url text, youtube_id text, fundo_url text, voz_url text, thumb text, duracao real, personagens jsonb NOT NULL DEFAULT '[]',
      falas jsonb NOT NULL DEFAULT '[]', publica boolean NOT NULL DEFAULT false, oficial boolean NOT NULL DEFAULT false, creditos text, licenca text,
      separacao text, jogadas int NOT NULL DEFAULT 0, criado timestamptz DEFAULT now(), atualizado timestamptz DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS dub_gravacoes (id bigserial PRIMARY KEY, sala text, rodada int, versao text, fala text, jid text, uid text,
      url text, efeito text, ofs real, dur real, criado timestamptz DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS dub_partidas (id bigserial PRIMARY KEY, sala text, rodada int, modo text, cena text, jogadores int,
      placar jsonb, criado timestamptz DEFAULT now())`;
  })().catch(e => { pronto = null; throw e; });
  return pronto;
}
export function json(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }
export async function corpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  let s = ''; for await (const c of req) s += c; try { return JSON.parse(s || '{}'); } catch { return {}; }
}
export const id = (n = 10) => { const a = 'abcdefghijkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };

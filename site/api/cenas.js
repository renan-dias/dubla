import { createHash } from 'node:crypto';
import { sql, schema, json, corpo, id } from './_lib/db.js';
import { usuario, garantirUsuario } from './_lib/auth.js';
const hash = (s) => 'g:' + createHash('sha256').update(String(s)).digest('hex').slice(0, 32);
const CAMPOS = 'id, titulo, dono_nome, fonte, video_url, youtube_id, fundo_url, voz_url, thumb, duracao, personagens, falas, publica, oficial, creditos, licenca, separacao, jogadas, criado';

export default async function handler(req, res) {
  try {
    await schema();
    const u = await usuario(req);
    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.id) { const r = await sql`SELECT * FROM dub_cenas WHERE id = ${q.id}`; if (!r[0]) return json(res, 404, { erro: 'Cena não encontrada.' });
        const x = r[0]; const meu = (u && x.dono === u.id) || (q.chave && x.dono === hash(q.chave)); delete x.dono; return json(res, 200, { cena: x, meu: !!meu }); }
      if (q.minhas) {
        const donos = [u?.id, q.chave ? hash(q.chave) : null].filter(Boolean);
        const r = donos.length ? await sql`SELECT id, titulo, fonte, thumb, duracao, publica, jogadas, jsonb_array_length(falas) AS nfalas, atualizado FROM dub_cenas WHERE dono = ANY(${donos}) ORDER BY atualizado DESC LIMIT 60` : [];
        return json(res, 200, { cenas: r });
      }
      const busca = '%' + String(q.q || '').toLowerCase() + '%';
      const r = await sql`SELECT id, titulo, dono_nome, fonte, thumb, duracao, oficial, creditos, licenca, jogadas, youtube_id, jsonb_array_length(falas) AS nfalas,
          jsonb_array_length(personagens) AS npers FROM dub_cenas WHERE publica AND lower(titulo) LIKE ${busca} AND jsonb_array_length(falas) > 0
          ORDER BY oficial DESC, jogadas DESC, criado DESC LIMIT 80`;
      return json(res, 200, { cenas: r });
    }
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido' });
    const b = await corpo(req);
    if (u) await garantirUsuario(u);
    const dono = u ? u.id : (b.chave ? hash(b.chave) : null);
    if (!dono) return json(res, 401, { erro: 'Sem identificação.' });
    if (b.acao === 'salvar') {
      const c = b.cena || {};
      const falas = (Array.isArray(c.falas) ? c.falas : []).slice(0, 400).map(f => ({ id: String(f.id || id(6)).slice(0, 12), p: String(f.p || '').slice(0, 12),
        ini: Math.max(0, Number(f.ini) || 0), fim: Math.max(0, Number(f.fim) || 0), texto: String(f.texto || '').slice(0, 300) })).filter(f => f.fim > f.ini);
      const pers = (Array.isArray(c.personagens) ? c.personagens : []).slice(0, 16).map(p => ({ id: String(p.id).slice(0, 12), nome: String(p.nome || 'Personagem').slice(0, 30), cor: String(p.cor || '#e8b04b').slice(0, 9) }));
      const okUrl = (s) => !s || /^https:\/\/[a-z0-9.-]+\.public\.blob\.vercel-storage\.com\//.test(s) || /^\/biblioteca\//.test(s);
      if (![c.video_url, c.fundo_url, c.voz_url, c.thumb].every(okUrl)) return json(res, 400, { erro: 'Endereço de arquivo inválido.' });
      const yt = c.youtube_id ? String(c.youtube_id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 15) : null;
      const fonte = ['upload', 'youtube', 'biblioteca'].includes(c.fonte) ? c.fonte : 'upload';
      const publica = !!c.publica && !!u; // publicar na biblioteca exige login Google
      if (c.id) {
        const ex = await sql`SELECT dono, oficial FROM dub_cenas WHERE id = ${c.id}`;
        if (ex[0] && ex[0].dono === dono && !ex[0].oficial) {
          await sql`UPDATE dub_cenas SET titulo = ${String(c.titulo || 'Cena sem título').slice(0, 60)}, video_url = ${c.video_url || null}, youtube_id = ${yt}, fundo_url = ${c.fundo_url || null},
            voz_url = ${c.voz_url || null}, thumb = ${c.thumb || null}, duracao = ${Number(c.duracao) || 0}, personagens = ${JSON.stringify(pers)}::jsonb, falas = ${JSON.stringify(falas)}::jsonb,
            publica = ${publica}, creditos = ${String(c.creditos || '').slice(0, 300)}, licenca = ${String(c.licenca || '').slice(0, 80)}, separacao = ${String(c.separacao || '').slice(0, 30)},
            fonte = ${fonte}, atualizado = now() WHERE id = ${c.id}`;
          return json(res, 200, { id: c.id, publica });
        }
      }
      const nid = id(9);
      await sql`INSERT INTO dub_cenas (id, titulo, dono, dono_nome, fonte, video_url, youtube_id, fundo_url, voz_url, thumb, duracao, personagens, falas, publica, creditos, licenca, separacao)
        VALUES (${nid}, ${String(c.titulo || 'Cena sem título').slice(0, 60)}, ${dono}, ${u?.nome || 'Convidado'}, ${fonte}, ${c.video_url || null}, ${yt}, ${c.fundo_url || null}, ${c.voz_url || null},
        ${c.thumb || null}, ${Number(c.duracao) || 0}, ${JSON.stringify(pers)}::jsonb, ${JSON.stringify(falas)}::jsonb, ${publica}, ${String(c.creditos || '').slice(0, 300)}, ${String(c.licenca || '').slice(0, 80)}, ${String(c.separacao || '').slice(0, 30)})`;
      return json(res, 200, { id: nid, publica });
    }
    if (b.acao === 'excluir') {
      await sql`DELETE FROM dub_cenas WHERE id = ${b.id} AND dono = ${dono} AND NOT oficial`;
      return json(res, 200, { ok: true });
    }
    json(res, 400, { erro: 'Ação desconhecida.' });
  } catch (e) { console.error(e); json(res, 500, { erro: 'Erro no servidor' }); }
}

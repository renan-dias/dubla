import { sql, schema, json, corpo } from './_lib/db.js';
import { usuario, garantirUsuario } from './_lib/auth.js';
import { EFEITOS, GRATIS, nivel, LIMITE_DIARIO } from '../js/catalogo.js';
const perfil = (r) => ({ id: r.id, nome: r.nome, email: r.email, avatar: r.avatar, pontos: r.pontos, total: r.total, partidas: r.partidas, vitorias: r.vitorias,
  desbloqueios: [...new Set([...GRATIS, ...(r.desbloqueios || [])])], nivel: nivel(r.total), hoje: r.hoje && new Date(r.hoje).toDateString() === new Date().toDateString() ? r.pontos_hoje : 0, limiteDiario: LIMITE_DIARIO });
export default async function handler(req, res) {
  try {
    await schema();
    const q = req.query || {};
    if (req.method === 'GET' && q.ranking) {
      const r = await sql`SELECT nome, avatar, total, vitorias, partidas FROM dub_usuarios WHERE total > 0 ORDER BY total DESC LIMIT 20`;
      return json(res, 200, { ranking: r.map(x => ({ ...x, nivel: nivel(x.total) })) });
    }
    const u = await usuario(req);
    if (!u) return json(res, 401, { erro: 'Entre com o Google para guardar pontos e efeitos.', convidado: true, desbloqueios: GRATIS });
    let r = await garantirUsuario(u);
    if (req.method === 'POST') {
      const b = await corpo(req);
      if (b.acao === 'comprar') {
        const ef = EFEITOS.find(e => e.id === b.efeito); if (!ef) return json(res, 400, { erro: 'Efeito inexistente.' });
        if (GRATIS.includes(ef.id) || r.desbloqueios.includes(ef.id)) return json(res, 200, { perfil: perfil(r) });
        const up = await sql`UPDATE dub_usuarios SET pontos = pontos - ${ef.preco}, desbloqueios = array_append(desbloqueios, ${ef.id})
          WHERE id = ${u.id} AND pontos >= ${ef.preco} AND NOT (${ef.id} = ANY(desbloqueios)) RETURNING *`;
        if (!up[0]) return json(res, 400, { erro: `Faltam ${ef.preco - r.pontos} pontos para liberar ${ef.nome}.` });
        return json(res, 200, { perfil: perfil(up[0]), liberado: ef.id });
      }
      if (b.acao === 'nome') { const n = String(b.nome || '').trim().slice(0, 20); if (n) r = (await sql`UPDATE dub_usuarios SET nome = ${n} WHERE id = ${u.id} RETURNING *`)[0]; return json(res, 200, { perfil: perfil(r) }); }
      return json(res, 400, { erro: 'Ação desconhecida.' });
    }
    json(res, 200, { perfil: perfil(r) });
  } catch (e) { console.error(e); json(res, 500, { erro: 'Erro no servidor' }); }
}

// Semeia a biblioteca pública com os clipes oficiais (domínio público / Creative Commons).
// Uso: node --env-file=.env.local scripts/semear.mjs
import { readFileSync } from 'node:fs';
import { sql, schema } from '../api/_lib/db.js';
await schema();
const lista = JSON.parse(readFileSync(new URL('../../biblioteca-proc/semente.json', import.meta.url)));
for (const c of lista) {
  const id = 'of-' + c.slug, b = `/biblioteca/${c.slug}`;
  const pers = c.pers.map(([id, nome, cor]) => ({ id, nome, cor }));
  const falas = c.falas.map(([p, ini, fim, texto], i) => ({ id: 'f' + (i + 1), p, ini, fim, texto }));
  await sql`INSERT INTO dub_cenas (id, titulo, dono, dono_nome, fonte, video_url, fundo_url, voz_url, thumb, duracao, personagens, falas, publica, oficial, creditos, licenca, separacao)
    VALUES (${id}, ${c.titulo}, 'oficial', 'Biblioteca Dublagem', 'biblioteca', ${b + '/video.mp4'}, ${b + '/fundo.m4a'}, ${b + '/voz.m4a'}, ${b + '/thumb.jpg'}, ${c.dur},
      ${JSON.stringify(pers)}::jsonb, ${JSON.stringify(falas)}::jsonb, true, true, ${c.creditos}, ${c.licenca}, 'demucs-htdemucs')
    ON CONFLICT (id) DO UPDATE SET titulo = EXCLUDED.titulo, video_url = EXCLUDED.video_url, fundo_url = EXCLUDED.fundo_url, voz_url = EXCLUDED.voz_url, thumb = EXCLUDED.thumb,
      duracao = EXCLUDED.duracao, personagens = EXCLUDED.personagens, falas = EXCLUDED.falas, creditos = EXCLUDED.creditos, licenca = EXCLUDED.licenca, atualizado = now()`;
  console.log('ok', id, falas.length, 'falas');
}

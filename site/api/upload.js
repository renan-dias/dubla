import { handleUpload } from '@vercel/blob/client';
import { json, corpo } from './_lib/db.js';
// Gera tokens de upload direto do navegador para o Vercel Blob (sem passar o arquivo pela função).
const REGRAS = {
  videos: { tipos: ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/x-matroska'], max: 80 * 1024 * 1024 },
  audio: { tipos: ['audio/wav', 'audio/x-wav', 'audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp4'], max: 40 * 1024 * 1024 },
  gravacoes: { tipos: ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav', 'audio/mpeg'], max: 4 * 1024 * 1024 },
  thumbs: { tipos: ['image/jpeg', 'image/webp', 'image/png'], max: 600 * 1024 },
};
export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido' });
  try {
    const body = await corpo(req);
    const r = await handleUpload({
      body, request: req,
      onBeforeGenerateToken: async (pathname) => {
        const pasta = pathname.split('/')[0]; const regra = REGRAS[pasta];
        if (!regra || pathname.includes('..')) throw new Error('Pasta não permitida');
        return { allowedContentTypes: regra.tipos, maximumSizeInBytes: regra.max, addRandomSuffix: true, cacheControlMaxAge: 31536000 };
      },
    });
    json(res, 200, r);
  } catch (e) { json(res, 400, { erro: e.message }); }
}

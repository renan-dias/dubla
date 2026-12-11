import { createRemoteJWKSet, jwtVerify } from 'jose';
import { sql } from './db.js';
let jwks = null;
// Verifica o JWT emitido pelo Neon Auth (Better Auth gerenciado). Nunca confiamos no cliente para o id do usuário.
export async function usuario(req) {
  const h = req.headers['authorization'] || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!tok || !process.env.NEON_AUTH_JWKS_URL) return null;
  try {
    jwks ||= createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
    const { payload } = await jwtVerify(tok, jwks);
    if (!payload.sub) return null;
    return { id: String(payload.sub), email: payload.email || null, nome: payload.name || (payload.email || '').split('@')[0] || 'Dublador', avatar: payload.image || payload.picture || null };
  } catch { return null; }
}
export async function garantirUsuario(u) {
  const r = await sql`INSERT INTO dub_usuarios (id, nome, email, avatar) VALUES (${u.id}, ${u.nome}, ${u.email}, ${u.avatar})
    ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, avatar = COALESCE(EXCLUDED.avatar, dub_usuarios.avatar) RETURNING *`;
  return r[0];
}

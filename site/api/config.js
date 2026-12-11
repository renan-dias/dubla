// Configuração pública do cliente (nada secreto aqui: o endereço do Neon Auth é público por natureza).
export default function handler(req, res) {
  res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'public, max-age=300');
  res.end(JSON.stringify({ authUrl: process.env.NEON_AUTH_BASE_URL || process.env.VITE_NEON_AUTH_URL || null }));
}

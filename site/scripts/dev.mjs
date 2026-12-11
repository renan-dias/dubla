// Servidor local (estático + /api) — node scripts/dev.mjs  (lê .env.local). Porta 3000: localhost já é liberado no Neon Auth.
import http from 'http'; import fs from 'fs'; import path from 'path';
if (fs.existsSync('.env.local')) for (const l of fs.readFileSync('.env.local', 'utf8').split('\n')) { const m = l.match(/^([A-Z_0-9]+)="?(.*?)"?$/); if (m) process.env[m[1]] ??= m[2]; }
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.wasm': 'application/wasm' };
const apis = {};
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const n = u.pathname.slice(5); req.query = Object.fromEntries(u.searchParams);
    try { apis[n] ??= (await import(`../api/${n}.js`)).default; } catch (e) { console.error(e); res.statusCode = 404; return res.end(); }
    try { return await apis[n](req, res); } catch (e) { console.error(e); res.statusCode = 500; return res.end('erro'); }
  }
  let f = path.join(process.cwd(), decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  const tam = fs.statSync(f).size; res.setHeader('Content-Type', TIPOS[path.extname(f)] || 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Accept-Ranges', 'bytes');
  const r = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (r) { const a = +r[1] || 0, b = r[2] ? +r[2] : tam - 1; res.statusCode = 206; res.setHeader('Content-Range', `bytes ${a}-${b}/${tam}`); res.setHeader('Content-Length', b - a + 1); return fs.createReadStream(f, { start: a, end: b }).pipe(res); }
  res.setHeader('Content-Length', tam); fs.createReadStream(f).pipe(res);
}).listen(+process.env.PORTA || 3000, () => console.log('dev em http://localhost:' + (process.env.PORTA || 3000)));

// Service worker mínimo (instalável); sem cache agressivo para não servir versões velhas do jogo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

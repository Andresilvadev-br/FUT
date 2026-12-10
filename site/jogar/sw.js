/* BRASFC V2 no navegador: abre sem internet e se atualiza sozinho.
 * O jogo é um arquivo só (index.html). Ao abrir, sai na hora da cópia guardada; em paralelo o service worker
 * confere no site se há uma versão nova e, se houver, guarda e avisa a página ("Versão nova pronta · Reiniciar"). */
const CACHE = 'brasfc-jogo-v1';  // o nome fica: o jogo dentro do cache é trocado pelo próprio service worker
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

const versionOf = text => (/const APP_VERSION = ["']([^"']+)["']/.exec(text) || [])[1] || '';
let pending = Promise.resolve();

async function refresh(cache) {
  try {
    const response = await fetch('./', { cache: 'no-cache' });
    if (!response.ok) return;
    const fresh = await response.clone().text();
    // Lê uma cópia própria: a resposta guardada que vai para a página não pode ser lida duas vezes.
    const stored = await cache.match('./');
    const old = stored ? await stored.text() : '';
    if (fresh === old) return;
    await cache.put('./', response);
    if (!old) return;
    for (const client of await self.clients.matchAll({ type: 'window' })) client.postMessage({ type: 'nova-versao', version: versionOf(fresh) });
  } catch { /* sem internet: fica a cópia guardada */ }
}

// A página pergunta, depois de carregar, qual versão está guardada: o aviso não se perde se chegar antes dela escutar.
self.addEventListener('message', event => {
  if (event.data?.type !== 'versao') return;
  event.waitUntil((async () => {
    await pending;
    const cached = await (await caches.open(CACHE)).match('./');
    const version = cached ? versionOf(await cached.text()) : '';
    event.source?.postMessage({ type: 'versao', version });
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL('./', self.location).pathname)) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match('./');
      const update = pending = refresh(cache);
      if (cached) { event.waitUntil(update); return cached; }
      await update;
      return (await cache.match('./')) || fetch(request);
    })());
    return;
  }
  event.respondWith(caches.match(request).then(hit => hit || fetch(request)));
});

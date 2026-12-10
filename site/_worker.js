const releasesUrl = 'https://api.github.com/repos/Andresilvadev-br/FUT/releases';
const freshSeconds = 300;
const lastValidSeconds = 30 * 24 * 60 * 60;
const retrySeconds = 60;
const gameFiles = new Set([
  'brasfc-v2-setup.exe',
  'brasfc-v2.exe',
  'brasfc-v2-windows-x64.zip',
  'brasfc-v2.html',
  'brasfc-v2.apk',
]);

async function readDownloads() {
  let total = 0;
  let page = 1;
  const counted = new Set();
  const signal = AbortSignal.timeout(8000);
  while (page) {
    const response = await fetch(`${releasesUrl}?per_page=100&page=${page}`, {
      signal,
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'BRASFC-V2-download-counter',
      },
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    const releases = await response.json();
    if (!Array.isArray(releases)) throw new Error('Invalid release list');
    for (const release of releases) {
      if (release.draft) continue;
      if (!Array.isArray(release.assets)) throw new Error('Invalid release assets');
      for (const asset of release.assets) {
        if (!gameFiles.has(asset.name.toLowerCase()) || counted.has(asset.id)) continue;
        if (!Number.isSafeInteger(asset.id) || !Number.isSafeInteger(asset.download_count) || asset.download_count < 0) {
          throw new Error('Invalid asset count');
        }
        total += asset.download_count;
        counted.add(asset.id);
      }
    }
    const next = response.headers.get('Link')?.match(/<([^>]+)>\s*;\s*rel="next"/)?.[1];
    if (!next) break;
    const nextPage = Number(new URL(next).searchParams.get('page'));
    if (!Number.isSafeInteger(nextPage) || nextPage <= page) throw new Error('Invalid next page');
    page = nextPage;
  }
  if (!Number.isSafeInteger(total)) throw new Error('Invalid download total');
  return { total, updatedAt: Date.now() };
}

async function cachedDownloads(url, context) {
  const cache = caches.default;
  const lastKey = new Request(new URL('/api/downloads-cache-v1', url));
  const retryKey = new Request(new URL('/api/downloads-retry-v1', url));
  let last;
  try {
    last = await (await cache.match(lastKey))?.json();
    if (last && Date.now() - last.updatedAt < freshSeconds * 1000) return last;
    if (await cache.match(retryKey)) return last;
  } catch {
    // A cache failure does not prevent a live API request.
  }

  try {
    const latest = await readDownloads();
    context.waitUntil(cache.put(lastKey, Response.json(latest, {
      headers: { 'Cache-Control': `public, max-age=${lastValidSeconds}` },
    })).catch(() => {}));
    return latest;
  } catch {
    context.waitUntil(cache.put(retryKey, new Response('retry', {
      headers: { 'Cache-Control': `public, max-age=${retrySeconds}` },
    })).catch(() => {}));
    return last;
  }
}

const format = new Intl.NumberFormat('pt-BR');
function badge(snapshot) {
  const label = 'downloads';
  const value = snapshot ? format.format(snapshot.total) : 'indisponível';
  const labelWidth = 76;
  const valueWidth = 18 + 8 * value.length;
  const width = labelWidth + valueWidth;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="24" role="img" aria-label="${label}: ${value}">
  <title>${label}: ${value}</title>
  <rect width="${width}" height="24" rx="5" fill="#25331b"/>
  <path d="M${labelWidth} 0H${width - 5}Q${width} 0 ${width} 5V19Q${width} 24 ${width - 5} 24H${labelWidth}Z" fill="#d3fa70"/>
  <g font-family="Verdana, sans-serif" font-size="11" text-anchor="middle" dominant-baseline="central">
    <text x="${labelWidth / 2}" y="12" fill="#f5f9ec">${label}</text>
    <text x="${labelWidth + valueWidth / 2}" y="12" fill="#182010" font-weight="bold">${value}</text>
  </g>
</svg>`;
}


const releaseFiles = new Set(['BRASFC-V2-Setup.exe', 'BRASFC-V2.exe', 'BRASFC-V2.apk']);
const releaseBase = 'https://github.com/Andresilvadev-br/FUT/releases/latest/download/';
function attachmentHeaders(name, length) {
  const headers = new Headers({
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': 'attachment; filename="' + name + '"',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (length != null) headers.set('Content-Length', String(length));
  return headers;
}
function unavailable(status = 503) {
  return new Response('Download indisponível no momento. Tente novamente em instantes.', {
    status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
async function downloadFile(request, env, pathname) {
  const name = pathname.slice('/download/'.length);
  if (!releaseFiles.has(name)) return unavailable(404);
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const head = request.method === 'HEAD';
  // Once configured, R2 serves the last fully synchronized official release.
  if (env.BRASFC_DOWNLOADS) {
    try {
      const manifestObject = await env.BRASFC_DOWNLOADS.get('latest.json');
      const manifest = await manifestObject?.json();
      if (manifest && /^v[0-9][0-9A-Za-z.-]*$/.test(manifest.tag) && Array.isArray(manifest.files)) {
        if (!manifest.files.includes(name)) return unavailable(404);
        const key = 'releases/' + manifest.tag + '/' + name;
        const object = head ? await env.BRASFC_DOWNLOADS.head(key) : await env.BRASFC_DOWNLOADS.get(key);
        if (object) return new Response(head ? null : object.body, { headers: attachmentHeaders(name, object.size) });
      }
    } catch {
      // Keep downloads available through the fixed upstream while storage is unavailable.
    }
  }
  // The browser never follows a GitHub redirect; the Worker streams the asset.
  try {
    const upstream = await fetch(releaseBase + name, { method: request.method, redirect: 'follow' });
    if (!upstream.ok) return unavailable(upstream.status === 404 ? 404 : 503);
    if (/text\/html/i.test(upstream.headers.get('Content-Type') || '')) return unavailable();
    return new Response(head ? null : upstream.body, {
      headers: attachmentHeaders(name, upstream.headers.get('Content-Length')),
    });
  } catch {
    return unavailable();
  }
}

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/download/')) return downloadFile(request, env, url.pathname);
    const image = url.pathname === '/api/downloads.svg';
    if (!image && url.pathname !== '/api/downloads') return env.ASSETS.fetch(request);
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });

    const snapshot = await cachedDownloads(url, context);
    const remaining = snapshot ? freshSeconds - Math.floor((Date.now() - snapshot.updatedAt) / 1000) : 0;
    const headers = {
      'Cache-Control': remaining > 0 ? `public, max-age=${remaining}` : 'no-cache',
      'Content-Type': image ? 'image/svg+xml; charset=utf-8' : 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    };
    const body = image ? badge(snapshot) : JSON.stringify(snapshot ? { ...snapshot, stale: remaining <= 0 } : { error: 'downloads_unavailable' });
    return new Response(request.method === 'HEAD' ? null : body, { status: image || snapshot ? 200 : 503, headers });
  },
};

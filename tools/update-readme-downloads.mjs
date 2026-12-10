import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const gameFiles = new Set([
  'brasfc-v2-setup.exe',
  'brasfc-v2.exe',
  'brasfc-v2-windows-x64.zip',
  'brasfc-v2.html',
  'brasfc-v2.apk',
]);
const formatter = new Intl.NumberFormat('pt-BR');

export function countDownloads(pages) {
  if (!Array.isArray(pages) || !pages.length || !pages.every(Array.isArray)) {
    throw new Error('A API não retornou as páginas de releases.');
  }

  const counted = new Set();
  let total = 0;
  for (const release of pages.flat()) {
    if (release.draft) continue;
    if (!Array.isArray(release.assets)) throw new Error('Lista de arquivos da release inválida.');
    for (const asset of release.assets) {
      if (!gameFiles.has(asset.name.toLowerCase()) || counted.has(asset.id)) continue;
      if (!Number.isSafeInteger(asset.id) || !Number.isSafeInteger(asset.download_count) || asset.download_count < 0) {
        throw new Error(`Contagem inválida para ${asset.name}.`);
      }
      counted.add(asset.id);
      total += asset.download_count;
    }
  }
  if (!Number.isSafeInteger(total)) throw new Error('Total de downloads inválido.');
  return total;
}

export function renderDownloadsSvg(total) {
  const value = formatter.format(total);
  const size = Math.min(44, Math.floor(218 / value.length));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="248" height="94" viewBox="0 0 248 94" role="img" aria-labelledby="downloads-title">
  <title id="downloads-title">BRASFC V2 · ${value} downloads</title>
  <defs>
    <linearGradient id="background" x2="1" y2="1">
      <stop stop-color="#192618"/>
      <stop offset="1" stop-color="#10160e"/>
    </linearGradient>
  </defs>
  <rect x=".5" y=".5" width="247" height="93" rx="14" fill="url(#background)" stroke="#3b4e31"/>
  <rect x="17.5" y="21.5" width="51" height="51" rx="12" fill="#22331c" stroke="#425c35"/>
  <path d="M43 34v16m-7-7 7 7 7-7m-17 9v5a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-5" fill="none" stroke="#d3fa70" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <g font-family="Inter, system-ui, -apple-system, 'Segoe UI', sans-serif">
    <text x="86" y="34" fill="#bac9b2" font-size="11" font-weight="650" letter-spacing="2">DOWNLOADS</text>
    <text x="84" y="72" fill="#d3fa70" font-size="${size}" font-weight="800" letter-spacing="-1.2">${value}</text>
  </g>
</svg>
`;
}

if (import.meta.main) {
  const total = countDownloads(JSON.parse(readFileSync(0, 'utf8')));
  const directory = new URL('../.github/assets/', import.meta.url);
  mkdirSync(directory, { recursive: true });
  writeFileSync(new URL('downloads.svg', directory), renderDownloadsSvg(total));
  console.log(`Downloads oficiais do BRASFC V2: ${formatter.format(total)}`);
}

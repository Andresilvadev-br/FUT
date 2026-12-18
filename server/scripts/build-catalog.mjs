// Gera as partes do banco online a partir do banco completo do jogo e confere que o recorte gera exatamente a mesma
// carreira que o banco completo (várias combinações de países, sementes e clubes).
// Uso: node scripts/build-catalog.mjs [<catalogo.json>] <pasta-de-saida>   (sem catálogo: o banco que vem no jogo)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { stub, assemble } from '../src/catalog.js';

const require = createRequire(import.meta.url);
require('../../src/motor-brasfc.js');
require('../../src/engine.js');
const V2 = globalThis.V2;

export function buildParts(full, { verify = [] } = {}) {
  const humans = code => Object.values(full.clubs).filter(c => c.country === code && !c.guest);
  const codes = Object.keys(full.leagues).filter(code => humans(code).length);
  // Convidados de cada país: os clubes que viram "guest" quando o país NÃO é escolhido.
  const guests = {};
  const probe = sel => V2.createCareer(full, sel, [{ name: 'Sonda', clubId: humans(sel[0])[0].id }], 'banco');
  for (const st of [probe([codes[0]]), probe([codes[1]])]) for (const club of Object.values(st.clubs)) if (club.guest && !guests[club.id]) guests[club.id] = full.clubs[club.id];
  const stubs = Object.fromEntries(Object.entries(full.clubs).map(([id, club]) => [id, stub(club)]));
  const base = { name: full.name, version: full.version, source: full.source, leagues: full.leagues, states: full.states, nations: full.nations,
    ...(full.sponsors ? { sponsors: full.sponsors } : {}), reserves: Object.fromEntries(Object.entries(full.reserves || {}).map(([id, c]) => [id, stub(c)])), stubs, guests };
  const perCountry = Object.fromEntries(codes.map(code => [code, Object.fromEntries(Object.values(full.clubs).filter(c => c.country === code).map(c => [c.id, c]))]));
  // Conferência: o recorte montado gera a mesma carreira que o banco completo.
  for (const sel of verify.filter(sel => sel.every(c => perCountry[c]))) {
    const piece = assemble(base, Object.fromEntries(sel.map(c => [c, perCountry[c]])));
    for (const [seed, pick] of [['s1', 0], ['s2', 7]]) {
      const coaches = [{ name: 'A', clubId: humans(sel[0])[pick % humans(sel[0]).length].id }];
      if (JSON.stringify(V2.createCareer(full, sel, coaches, seed)) !== JSON.stringify(V2.createCareer(piece, sel, coaches, seed))) throw Error('Recorte diferente do banco completo em ' + sel.join('+') + ' / ' + seed);
    }
  }
  const manifest = { version: full.version, name: full.name, countries: codes.map(code => ({ code, name: full.leagues[code].name || code, clubs: humans(code).length, divisions: full.leagues[code].divisions.map(({number,name}) => ({number,name})) })) };
  return { base, perCountry, manifest, guests: Object.keys(guests).length };
}
export const gz = value => gzipSync(JSON.stringify(value), { level: 9 });
export const fullCatalog = file => (file ? JSON.parse(readFileSync(file, 'utf8')) : V2.defaultCatalog());

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), outDir = args.pop(), input = args[0];
  if (!outDir) throw Error('uso: node scripts/build-catalog.mjs [<catalogo.json>] <pasta>');
  const full = fullCatalog(input);
  const { base, perCountry, manifest, guests } = buildParts(full, { verify: [[Object.keys(full.leagues)[0]], ['BRA'], ['ENG'], ['BRA', 'ARG'], ['ESP', 'ITA', 'GER'], ['POR', 'FRA']] });
  mkdirSync(outDir, { recursive: true });
  const put = (name, value) => { const data = gz(value); writeFileSync(`${outDir}/${name}.json.gz`, data); return data.length; };
  let total = put('base', base);
  for (const code of Object.keys(perCountry)) total += put('pais-' + code, perCountry[code]);
  writeFileSync(`${outDir}/manifest.json`, JSON.stringify(manifest));
  console.log('versão', full.version, '·', manifest.countries.length, 'países ·', (total / 1e6).toFixed(1), 'MB comprimidos · convidados', guests);
}

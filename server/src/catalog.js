// Banco de dados das carreiras online. O banco completo do jogo (Brasfoot Next, 42 MB) não cabe na memória de um
// Durable Object (128 MB) depois de lido. Mas uma carreira só usa:
//  - os clubes completos dos países escolhidos;
//  - os "convidados" (os melhores clubes de cada outro país, que jogam as copas continentais);
//  - um resumo dos demais clubes (país, divisão, força e técnico), usado para as vagas continentais e o mercado de técnicos.
// Os convidados de cada país não dependem dos países escolhidos, então o banco é guardado em partes no R2 e o servidor
// monta só o recorte da carreira. O teste e o script de publicação conferem que o recorte gera exatamente a mesma
// carreira que o banco completo.
export const stub = club => ({ id: club.id, name: club.name, country: club.country, division: club.division, strength: club.strength,
  ...(club.coach ? { coach: club.coach } : {}), ...(club.guest ? { guest: true } : {}), players: [] });

// base: { name, version, source, leagues, states, nations, sponsors?, reserves, stubs: {id: stub}, guests: {id: clube completo} }
// countries: { CODE: { id: clube completo } } só dos países escolhidos.
export function assemble(base, countries) {
  const clubs = {};
  for (const [id, club] of Object.entries(base.stubs)) clubs[id] = base.guests[id] || club;
  for (const list of Object.values(countries)) for (const [id, club] of Object.entries(list)) clubs[id] = club;
  const out = { name: base.name, version: base.version, source: base.source, leagues: base.leagues, states: base.states, nations: base.nations, reserves: base.reserves, clubs };
  if (base.sponsors) out.sponsors = base.sponsors;
  return out;
}

export const catalogKey = (version, part) => `catalogo/${version}/${part}.json.gz`;

export async function readGz(bucket, key) {
  const obj = await bucket.get(key);
  if (!obj) return null;
  return JSON.parse(await new Response(obj.body.pipeThrough(new DecompressionStream('gzip'))).text());
}
// Carrega do R2 o recorte de uma carreira.
export async function loadCatalog(bucket, version, selected) {
  const base = await readGz(bucket, catalogKey(version, 'base'));
  if (!base) throw Error('Banco online não publicado: ' + version);
  const countries = {};
  for (const code of selected) {
    const list = await readGz(bucket, catalogKey(version, 'pais-' + code));
    if (!list) throw Error('País fora do banco online: ' + code);
    countries[code] = list;
  }
  return assemble(base, countries);
}

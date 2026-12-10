'use strict';

const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { resolve } = require('node:path');

async function load(root, archives) {
  require(resolve(root, 'src/engine.js'));
  require(resolve(root, 'src/packs.js'));
  return { api: V2, importer: V2Packs, pack: await V2Packs.fromFiles(archives) };
}

async function main() {
  const [data, baseline] = process.argv.slice(2);
  assert.ok(data && baseline, 'Uso: node tools/audit-roster-positions.cjs <diretório-dos-ZIPs> <worktree-anterior>');
  const manifest = JSON.parse(await readFile(resolve(data, 'index.json'), 'utf8'));
  const archives = await Promise.all(manifest.chunks
    .filter(({ file }) => file.startsWith('clubs-') || file === 'data.zip')
    .map(async ({ file }) => new Blob([await readFile(resolve(data, file))])));
  const before = await load(baseline, archives);
  const { api, importer, pack } = await load(__dirname + '/..', archives);
  const metrics = { source: manifest.commit, version: manifest.manifest.version,
    clubs: Object.keys(pack.catalog.clubs).length, reserves: Object.keys(pack.catalog.reserves).length,
    rows: { players: 0, youth: 0 }, changed: { players: 0, youth: 0 }, bySource: {}, correctedFlank: 0,
    correctExplicitFlankBefore: 0, preferredSideBefore: 0, preferredSideAfter: 0, unknownSource: 0, transitions: {} };
  const sectors = { GK: 'GOL', FB: 'DEF', CB: 'DEF', MF: 'MEI', FW: 'ATA' };
  const decoder = new TextDecoder();
  const legacyOrder = { GOL: ['GOL'], DEF: ['ZAG', 'LD', 'ZAG', 'LE'], MEI: ['VOL', 'MC', 'MEI', 'MC'], ATA: ['ATA', 'PD', 'ATA', 'PE'] };
  for (const storage of ['clubs', 'reserves']) for (const club of Object.values(pack.catalog[storage])) {
    const previous = before.pack.catalog[storage][club.id];
    for (const [field, path, suffix] of [['players', 'squad.csv', ''], ['youth', 'youth.csv', ':academy']]) {
      const csv = pack.files['clubs/' + club.id + '/' + path];
      if (!csv) continue;
      const current = new Map((club[field] || []).map(p => [p.id, p]));
      const prior = new Map((previous?.[field] || []).map(p => [p.id, p]));
      const counts = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };
      const oldShape = new Map(field === 'players' ? previous.players.map(player => {
        const options = legacyOrder[player.position], index = counts[player.position]++;
        return [player.id, player.pos || options[index % options.length]];
      }) : []);
      importer.csvRows(decoder.decode(csv)).slice(0, 90).forEach((row, i) => {
        const id = club.id + suffix + ':j' + i;
        const player = current.get(id), old = prior.get(id);
        assert.ok(player && old, id);
        assert.equal(player.name, old.name, id);
        assert.equal(player.skill, old.skill, id);
        assert.equal(player.nat, old.nat, id);
        const expectedSector = sectors[row.position];
        if (!expectedSector) metrics.unknownSource++;
        else if (player.position !== expectedSector) metrics.sectorChanged = (metrics.sectorChanged || 0) + 1;
        assert.equal(api.coarseOf[player.pos], player.position, id);
        const expectedSide = { L: 'E', R: 'D' }[row.side];
        const oldRole = old.pos || oldShape?.get(id);
        metrics.rows[field]++;
        if (oldRole !== player.pos) {
          metrics.changed[field]++;
          const key = row.position + ': ' + (oldRole || 'sem detalhe') + ' → ' + player.pos;
          metrics.transitions[key] = (metrics.transitions[key] || 0) + 1;
        }
        if (expectedSide) {
          if (before.api.attributes(oldRole ? { ...old, pos: oldRole } : old).side === expectedSide) metrics.preferredSideBefore++;
          assert.equal(api.attributes(player).side, expectedSide, id);
          metrics.preferredSideAfter++;
        }
        const traits = [row.trait1, row.trait2];
        const wing = row.position === 'FW' && traits.includes('dribbling') && !traits.includes('heading');
        if (expectedSide && (wing || row.position === 'FB')) {
          const expectedRole = (wing ? 'P' : 'L') + expectedSide;
          assert.equal(player.pos, expectedRole, id);
          if (oldRole === expectedRole) metrics.correctExplicitFlankBefore++;
          else metrics.correctedFlank++;
        }
        const category = metrics.bySource[row.position] ||= {};
        category[player.pos] = (category[player.pos] || 0) + 1;
      });
    }
  }
  console.log(JSON.stringify(metrics, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });

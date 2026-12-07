// Monta partidas de referência com as funções do próprio motor (M = módulo original ou pacote).
export function casos(M) {
  const forms = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2', '4-2-2-2', '3-4-3'];
  const team = (id, level, k) => {
    const rng = M.createRng(M.deriveSeed(7, id));
    const pos = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'ZAG', 'LD', 'LD', 'LE', 'LE', 'VOL', 'VOL', 'MC', 'MC', 'MC', 'MEI', 'MEI', 'PD', 'PE', 'ATA', 'ATA', 'ATA'];
    const players = pos.map((p, i) => {
      const { attributes } = M.generateAttributes(p, level + rng.int(-6, 6), rng);
      return { id: id + i, name: 'J' + i, shortName: 'J' + i, number: i + 1, position: p, age: 25, overall: M.computeOverall(attributes, p), potential: 70, condition: 100, attributes };
    });
    const formation = forms[k % forms.length];
    const lineup = M.bestEleven(formation, players);
    return { id, name: id, short: id, colors: { primary: '#111', secondary: '#eee' }, players, tactic: { formation, lineup, bench: M.bestBench(players, lineup), mentality: M.MENTALITIES[k % 5], style: M.STYLES[k % 7] } };
  };
  return Array.from({ length: 12 }, (_, k) => ({ home: team('H' + k, 50 + k * 3, k), away: team('A' + k, 70 - k * 2, k + 3), seed: 1000 + k, ai: { home: true, away: true } }));
}
export function resumo(M, c) {
  const r = M.simulateMatch(c);
  return { hg: r.homeGoals, ag: r.awayGoals, n: r.events.length, ev: r.events.map(e => e.tick + e.type + (e.player || '')).join(','), st: r.stats, ratings: Object.values(r.players).map(p => p.rating) };
}

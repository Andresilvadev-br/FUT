// Cartão de cada treinador para a Central Online: o essencial da carreira (clube, competição, posição, forma e
// próximo jogo) calculado no servidor a cada gravação. A Central mostra todas as carreiras com um único pedido,
// sem baixar o estado do jogo.
const outcome = (result, id) => result.winner === id ? 'V' : result.winner ? 'D' : 'E';

export function coachCards(V2, game) {
  if (!game?.coaches) return [];
  const fixtures = game.complete ? [] : [...(V2.cupFixtures?.(game, true) || []), ...(game.fixtures || [])];
  return game.coaches.map(coach => {
    const club = coach?.clubId ? game.clubs?.[coach.clubId] : null;
    if (!club) return null;
    const league = game.leagues?.[club.country + '-' + club.division];
    let rank = 0, size = 0, points = 0, games = 0;
    if (league?.table) {
      const rows = V2.sortTable(league.table, game.clubs, league.rulesEdition);
      rank = rows.findIndex(row => row.id === club.id) + 1; size = rows.length;
      const row = rows[rank - 1];
      if (row) { points = row.points; games = row.games; }
    }
    const form = (game.results || []).filter(r => r.home === club.id || r.away === club.id).slice(-5).map(r => outcome(r, club.id));
    const next = fixtures.filter(f => f.week >= game.week && (f.home === club.id || f.away === club.id)).sort((a, b) => a.week - b.week)[0];
    const rivalId = next && (next.home === club.id ? next.away : next.home);
    const rival = rivalId && (game.clubs?.[rivalId] || game.nations?.[rivalId]);
    const comp = next ? (next.cup ? game.cups?.[next.comp]?.name : game.leagues?.[next.comp]?.name) : '';
    const rivalCoach = rivalId ? game.coaches.findIndex(c => c?.clubId === rivalId) : -1;
    return {
      clubId: club.id, club: club.name, color: club.color || null, country: club.country, division: club.division,
      league: league?.name || '', rank, size, points, games, budget: Math.round(club.budget || 0), form,
      next: next ? { week: next.week, home: next.home === club.id, rivalId, rival: rival?.name || rivalId, rivalColor: rival?.color || null, comp: comp || '', stage: next.stage || '', rivalCoach } : null,
    };
  });
}

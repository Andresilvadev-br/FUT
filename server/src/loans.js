// Quitação feita pela liga: zera os empréstimos bancários dos clubes de treinador; o caixa não muda. Clubes do
// computador ficam como estão. Devolve os nomes dos clubes quitados.
export function forgiveCoachLoans(game) {
  const cleared = [];
  for (const coach of game.coaches || []) {
    const club = coach.clubId && game.clubs[coach.clubId];
    if (!club?.loans?.length) continue;
    club.loans = [];
    cleared.push(club.name);
    (game.news ||= []).unshift({ week: game.week, text: club.name + ': empréstimos bancários quitados pela organização da liga, sem desconto no caixa.' });
  }
  return cleared;
}

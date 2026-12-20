// Imagens da carreira (escudos, uniformes e escudos das seleções). Elas vêm do banco em PNG base64 e nunca mudam
// durante a carreira, mas eram ~70% do estado (4,9 MB comprimidos numa carreira só com o Brasil) e o servidor as
// regravava a cada clique. Agora ficam num arquivo à parte, baixado uma vez e guardado no aparelho; o estado oficial
// (e o hash que os aparelhos conferem) não as contém. O motor não lê imagem nenhuma.
const KEYS = ['crest', 'kit', 'kit2', 'kit3'];
const isImage = value => typeof value === 'string' && value.startsWith('data:image/');

// Tira as imagens do estado (no lugar) e devolve { [id]: { crest, kit, kit2, kit3 } }. Vazio se já estava sem.
export function stripMedia(game) {
  const media = {};
  const take = (id, holder) => {
    for (const key of KEYS) if (isImage(holder?.[key])) { (media[id] ||= {})[key] = holder[key]; delete holder[key]; }
  };
  for (const [id, club] of Object.entries(game.clubs || {})) take(id, club);
  for (const [id, club] of Object.entries(game.nations || {})) take(club?.id || id, club);
  for (const [id, club] of Object.entries(game.reserves || {})) take(club?.id || id, club);
  if (game.nationCrests && typeof game.nationCrests === 'object') {
    for (const [code, crest] of Object.entries(game.nationCrests)) if (isImage(crest)) (media['sel:' + code] ||= {}).crest ||= crest;
    if (Object.values(game.nationCrests).some(isImage)) game.nationCrests = {};
  }
  return media;
}
export const hasMedia = media => Object.keys(media).length > 0;

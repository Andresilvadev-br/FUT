# Posições reais dos jogadores

O banco do Brasfoot Next só traz o grupo de cada atleta (GK, CB, FB, MF, FW), o pé e duas características.
Estes scripts geram `src/posicoes-fonte.js`, com a posição principal e as secundárias de quem dá para identificar
em fonte pública. Rode numa pasta de trabalho, nesta ordem:

1. `python3 linhas.py <pasta do brasfoot-next/database>`: lê `squad.csv` e `youth.csv` → `rows.json`.
2. `python3 wikidata.py rotulo` e depois `python3 wikidata.py alternativo`: acha cada nome no Wikidata.
3. `python3 rotulos.py`: nomes dos itens de posição do Wikidata → `labels.json`.
4. `python3 casar.py`: aceita o item só com o mesmo ano de nascimento (±1); entre homônimos, desempata pela nacionalidade → `matches.json`.
5. `python3 fichas.py en` e `python3 fichas.py pt`: lê o campo de posição da ficha (infobox) de cada artigo → `ib_en.json`, `ib_pt.json`.
6. `python3 busca_direta.py`: para quem não casou, abre o artigo com o nome do banco (redirecionamentos cobrem a grafia sem acento) e confere o ano de nascimento da ficha → `direct.json`.
7. `python3 elencos.py` e `python3 casar_elencos.py`: elenco atual das páginas dos clubes da Série A e B (G, Z, LD, LE, V, M, A) → `squads.json`.
8. `python3 decidir.py` e `python3 gerar_js.py`: combina as fontes e grava `src/posicoes-fonte.js`.

Ordem de confiança no jogo: `src/posicoes-reais.js` (conferida à mão, por clube) → `src/posicoes-fonte.js` →
regra automática do importador (`src/packs.js`), usada só por quem não aparece em nenhuma fonte.

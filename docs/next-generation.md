# Ultra Pitch 2D · Next Generation: relatório de entrega

A atualização Next Generation foi entregue em 15 etapas, da versão 2.7.0 à 2.21.0. Cada etapa saiu numa versão própria,
validada antes de publicar. O motor de partidas continua sendo a autoridade: a animação só lê os eventos dele (recebe uma
cópia de cada um) e nunca muda placar, minuto ou desfecho. O equilíbrio da simulação não foi alterado.

## As 15 etapas

| # | Etapa | Versão | O que foi entregue |
|---|---|---|---|
| 1 | Auditoria e correções | 2.7.0 | Auditoria automática com o motor real (`tools/audit-ultrapitch.cjs`): a bola não some mais nas bolas paradas, lançamentos com altura, ninguém mais rápido que um arranque e botões que não se empilham. |
| 2 | Ultra Stadium | 2.8.0 | 20 arquiteturas modulares em 5 famílias (modesto, popular, clássico, europeu, arena), com centenas de combinações. |
| 3 | Living World | 2.9.0 | 15 entornos: estacionamento que enche e esvazia, carros sem colisão, bilheterias, catracas com fila, lanchonetes, ônibus, metrô, ambulantes e policiamento. |
| 4 | Melhorias do estádio | 2.10.0 | 20 categorias de melhoria em 4 grupos, com níveis, custo, manutenção e efeito; obras visíveis (guindaste, andaimes, tapume, setor interditado). |
| 5 | Football Intelligence | 2.11.0 | Movimento sem bola: apoio, infiltração, ultrapassagem, cobertura, marcação e linha defensiva que sobe e recua junta. |
| 6 | Football Motion | 2.12.0 | 33 famílias de jogada (23 de finalização e 10 de ligação). |
| 7 | Ultra Celebration | 2.13.0 | 15 comemorações, reações de quem sofreu o gol, apito final com vencedor e vencido, taça e volta olímpica em final decidida. |
| 8 | Ultra Crowd | 2.14.0 | Torcida que chega aos poucos, mosaico em etapas, bandeirões, ola, avalanche, sinalizadores, vaias, abandono na goleada e saída no fim. |
| 9 | Living Touchline | 2.15.0 | Bandeirinhas na linha de impedimento, 8 fotógrafos com flash, 8 seguranças, cinegrafista no trilho e 2 médicos. |
| 10 | Ultra Cinematic | 2.16.0 | Abertura da transmissão: tomada aérea, selo AO VIVO, ônibus com batedores, escalações na entrada e replays em 3 ângulos. |
| 11 | Ultra Atmosphere | 2.17.0 | Jogos de manhã, fim de tarde que escurece com refletores acendendo, chuva variável, gramado molhando e gastando, neblina. |
| 12 | Ultra Performance | 2.18.0 | Cache de camadas, MultiView 21% mais leve em memória e painéis fora da tela que não desenham. |
| 13 | Validação e testes | 2.19.0 | `tools/validate-nextgen.cjs` (validação completa com relatório) e jogo noturno 14 vezes mais leve. |
| 14 | Regras e compatibilidade | 2.20.0 | `tests/nextgen-rules.test.cjs`: regras do projeto e saves antigos conferidos automaticamente. |
| 15 | Entrega | 2.21.0 | Este relatório e o aviso de atualização concluída. |

Depois da entrega, a versão 2.22.0 trouxe a tela **Next Generation em movimento**: um capítulo por etapa, com o
estádio ao vivo mostrando cada novidade. Ela abre sozinha uma vez e depois fica no menu e no aviso da atualização.

Entre as etapas 9 e 10 também saíram os hotfixes 2.15.1 a 2.15.8, com ritmo de quadros, resolução adaptativa e
gravação em segundo plano.

## Números reais

Todos estes números são conferidos em teste (`tests/nextgen-rules.test.cjs`), não só declarados:

- 20 arquiteturas de estádio, 4 por família, em 5 famílias.
- 15 entornos (cenários ao redor do estádio).
- 20 categorias de melhoria do estádio: as 6 de sempre e 14 novas.
- 33 famílias de jogada: 23 de finalização e 10 de ligação.
- 15 comemorações.

## Problemas encontrados e corrigidos

- A bola sumia e reaparecia no ponto de escanteio, tiro de meta, falta e saída de bola (2.7.0).
- Jogadores chegavam a 25 m/s na arrumação das bolas paradas (2.7.0).
- Botões do mesmo time ficavam um em cima do outro por vários segundos (2.7.0).
- No iPhone, a lista de etapas do aviso Next Generation não rolava (2.8.0).
- Quem recebia a bola seguia a intenção que tinha sem a bola (2.11.0).
- Cruzamento ou tabelinha sem cruzador ou garçom deixavam passos vazios (2.12.0).
- O mosaico ficava escondido pela beirada do telhado em estádios cobertos (2.14.0).
- A luz de fim de tarde acendia cedo demais e o gramado não gastava, por um teste errado do apito final (corrigido antes da 2.17.0).
- Os refletores noturnos custavam cerca de 10 ms por quadro. Agora custam 0,7 ms, porque o brilho vai embutido na camada da arquibancada (2.19.0).
- No 8x, a bola voltava ao meio-campo depois do gol rápido demais e parecia teletransportar (2.19.0).

## Validação e desempenho

Comando: `node tools/validate-nextgen.cjs [pasta]`. Ele grava `relatorio.md` e `relatorio.json`. Os resultados abaixo
foram medidos com Chromium sem janela, num servidor em nuvem e sem placa de vídeo, numa tela de 960×540.

| Conferência | Resultado |
|---|---|
| Testes automáticos | 233 de 233 passaram |
| 20 arquiteturas à noite, com lotação máxima | média de 0,61 ms por quadro; o pior foi 0,70 ms |
| Climas e horários | 7 cenários ok (manhã, fim de tarde cedo e tarde, noite, chuva, chuva começando, neblina) |
| Torcida e beira do campo | mosaico, bandeirão, ola, avalanche, bandeirinhas, fotógrafos, seguranças, cinegrafista e médicos |
| Jogadas com o motor real | 12 partidas em 1x, 4x e 8x, 82.143 quadros: 0 jogadores fora do campo, 0 desfechos escondidos (de 242), 0 bolas teletransportando, 2 saltos de posição |
| MultiView | 1 jogo: 0,7 ms e 9 MB; 4 jogos: 3,1 ms e 32 MB; 8 painéis: 4,5 ms e 63 MB; nenhum quadro lento |

## Regras preservadas

O teste confere cada uma destas regras em toda versão:

- Os jogadores de botão e a vista 2.5D são o padrão.
- No PC, a tela Clássica continua disponível e é o padrão.
- O jogo é 100% offline: nenhuma requisição e nenhum recurso externo nos arquivos visuais nem no jogo publicado.
- O motor é a autoridade: a animação não acessa o motor nem a partida, e um evento congelado do motor passa intacto.
- Nenhum emoji é desenhado no estádio.
- Preferências antigas continuam carregando, e as opções novas vêm ligadas por padrão.
- Saves de antes da Next Generation abrem com as categorias novas no nível de fábrica e a mesma economia (público, renda e economia de custos).
- Multiplayer local, MultiView sem jogo repetido e pacotes gráficos têm testes próprios.

## Limitações conhecidas

- As 33 famílias de jogada dependem dos lances que o motor gera. Numa amostra de 12 partidas aparecem cerca de 25. Todas as 33 são cobertas uma a uma em `tests/pitch2d.test.cjs`.
- Os tempos de quadro foram medidos num servidor, a 960×540. No mesmo servidor, a partir de 1100 px de largura com a câmera
  de TV ligada, desenhar a torcida passa a custar de 8 a 10 ms por quadro (cerca de 25 ms em 1920×1080). Sem a câmera de TV
  cai para cerca de 1,3 ms. A causa ainda não foi isolada: o navegador de teste roda sem placa de vídeo, então pode não
  valer para o seu aparelho. A resolução adaptativa reduz a carga sozinha, e o capítulo Ultra Performance da tela Next
  Generation em movimento mostra o custo medido no seu próprio aparelho.
- A abertura da transmissão (vista aérea) aparece só com um jogo na tela. No MultiView a partida começa direto pela entrada dos times.
- Clima, horário, torcida e entorno são só visuais. Não mudam o resultado das partidas, para não alterar o equilíbrio da simulação.
- A auditoria ainda registra raros saltos de posição: 2 em 82 mil quadros.

## Changelog

O histórico completo de cada versão fica em `src/changelog.js`, que alimenta a tela Novidades do jogo e o site.

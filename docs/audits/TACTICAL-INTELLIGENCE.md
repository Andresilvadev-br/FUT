# Inteligência tática

## O que o técnico observa

O técnico computa uma escalação por posições com o otimizador húngaro do BRASFC original. Cada candidato usa a aptidão do elenco, os suspensos e lesionados, a carga e o retorno médico. O perfil seleciona um conjunto de desenhos. A formação habitual recebe um incentivo pequeno e a semente desempata escolhas próximas. O regulamento, o descanso curto e a necessidade de buscar o resultado influenciam a instrução inicial.

O adversário é observado por até três relatórios de partidas concluídas, buscados nas últimas 256 partidas da carreira. Esses relatórios guardam formação, pressão, linha, amplitude, corredor e avanço de laterais. Durante o jogo, a IA trabalha com a visão do próprio lado, tempo, placar, situação eliminatória, disponibilidade e condição. O teste de isolamento altera a preparação humana antes da rodada e verifica que a escolha da CPU permanece idêntica.

| Perfil | Identidade | Desenhos candidatos |
|---|---|---|
| Ofensivo | Vertical e maior risco | 4-3-3, 3-4-3, 4-2-2-2 |
| Defensivo | Bloco baixo e bola longa | 5-3-2, 4-4-2, 3-5-2 |
| Pragmático | Equilíbrio com saída rápida | 4-4-2, 4-2-3-1, 4-3-3 |
| Equilibrado | Circulação por fora | 4-2-3-1, 4-3-3, 4-4-2 |
| Posse | Apoios e circulação | 4-3-3, 4-2-3-1, 3-5-2 |
| Pressão alta | Recuperação no campo de ataque | 4-3-3, 4-2-3-1, 3-4-3 |
| Contra-ataque | Perfil reativo, bloco e transição | 4-4-2, 5-3-2, 4-2-3-1 |

A CPU segue as mesmas regras de atributos, condição, disciplina e substituição da equipe humana. Jogadores lesionados ou suspensos entram na mesma verificação de disponibilidade. O assistente humano é opcional. As decisões novas são vinculadas ao lado sob controle do treinador. A divisão de vantagem entre estilos ainda precisa de ajuste conforme os resultados da [calibração](STATISTICAL-CALIBRATION.md).

## Efeitos e respostas

| Decisão | Efeito e resposta observáveis |
|---|---|
| Pressão, ritmo e intensidade | Pressionar encurta o tempo do portador e eleva o custo físico. Saída curta com bons passadores ou lançamento que rompe linhas pode contornar a pressão. Perder a bola com o time projetado abre a transição. |
| Linha defensiva, compactação e marcação | Linhas altas reduzem espaço de construção e cedem profundidade. Bloco compacto fecha a entrada da área e cede os corredores. A defesa ajusta contenção conforme a bola. |
| Amplitude e corredor | Aumentam as opções por fora e cruzamentos. A cobertura adversária e o alcance do passe mudam o risco. Laterais projetados deixam espaço para contra-ataques. |
| Funções e ordens | Alteram posição de apoio, profundidade, largura ou deslocamento na defesa. No completo, o efeito depende também da função, da posição natural e do atleta. Ordens são validadas para a posição e o lado controlado. |
| Liberdade criativa | Aumenta a propensão a tentar ações arriscadas quando técnica e leitura sustentam a escolha. A criação é individual e preserva o posicionamento da formação. |
| Elenco e contexto | Experiência, moral representada pela confiança, entrosamento e regularidade modulam decisões e execução. Em jogos decisivos, a experiência ajuda a compostura. Quando o placar muda, o técnico adapta seu risco à situação. |

O ajuste em jogo fica na seção **Tática avançada** do time, junto às configurações já existentes. Antes do jogo, a seção aparece na tela Escalação. O arraste continua restrito às posições predefinidas. Os presets armazenam as instruções, funções, ordens e liberdade, quando configuradas.

## Carga e retorno

A carga acumulada cresce até 100, proporcional aos minutos. A recuperação semanal reduz 27 para quem jogou e 48 para quem descansou. Treinar recuperação reduz mais 14, e as sessões técnicas aumentam a carga dos jogadores elegíveis. A preparação desconta condição de quem tem carga alta, descanso curto ou retorno recente. Atletas liberados entram num período de duas rodadas de retorno, com recuperação reduzida e risco acrescido. A duração da lesão depende de carga, idade e condição. As suspensões usam os registros separados por competição.

A personalidade é representada pela combinação de atributos e regularidade determinística. O modelo rápido usa condição e atributos por setor e as instruções coletivas com efeitos limitados. Funções individuais e estados psicológicos detalhados atuam sobretudo no motor completo.

# Tela de jogo, UltraPitch e MultiView

Este documento cobre como a partida aparece na tela. O motor (`src/motor-brasfc.js`) decide o que acontece. O diretor (`src/pitch2d.js`) transforma cada lance numa jogada animada. A UltraPitch (`src/ultrapitch.js`) desenha o estádio, a torcida e os jogadores.

Nenhuma dessas camadas de desenho muda o resultado. A mesma carreira com a mesma semente dá placares idênticos no Clássico e na UltraPitch, e isso foi conferido jogando a rodada inteira nos dois modos.

## Onde fica

Há quatro caminhos para abrir **Tela de jogo**:

- no menu da carreira;
- no botão da barra superior;
- em **Opções**;
- no rodapé da partida ao vivo.

O painel tem sete abas:

| Aba | O que muda |
| --- | --- |
| Modo | Clássico (lista de jogos) ou UltraPitch 2D. No celular, a UltraPitch é sempre usada. Também tem a qualidade: Auto, Baixa (30 fps), Média (60), Alta (120) ou Ultra (sem limite). |
| Interface | Cor de destaque, escala, opacidade dos painéis, posição do placar e tema (escuro, claro ou do clube). |
| Campo | Zoom, tamanho e estilo dos jogadores (disco ou camisa), padrão da grama, sombras e luz. |
| Torcida e efeitos | Densidade e movimento da torcida, bandeiras, faixas, mosaicos, sinalizadores, placas e **Entrada dos times pelo túnel**. |
| Áudio | Volume geral, torcida, efeitos, apito, ambiente e comemoração. |
| Perfis | Salvar, aplicar, exportar e importar conjuntos de preferências. |
| Pacotes | Patches gráficos locais (veja `docs/patches-graficos.md`). |

Ao lado das abas há uma prévia ao vivo que mostra chute, gol, defesa, escanteio e falta com as preferências atuais.

As preferências ficam em `localStorage`:

- `brasfc-v2:tela-de-jogo` guarda as preferências em uso;
- `brasfc-v2:tela-de-jogo-perfis` guarda os perfis salvos.

Valores inválidos voltam ao padrão (`sanitize`).

O estádio não é escolhido nesta tela. Ele é o do clube mandante e evolui com obras pagas no menu **Estádio** (veja `docs/estadio.md`).

## Câmera

A câmera é só a cinematográfica, em perspectiva a partir da lateral. A visão de cima foi retirada.

## Durante a partida

Cada partida tem painéis flutuantes. Eles podem ser fechados e reabertos pela barra de baixo, e dá para arrastar cada um pelo título. A posição fica guardada em porcentagem, por isso continua certa quando a janela muda de tamanho.

Os painéis são:

- **Titulares ao vivo**: cada titular com a energia e a nota da partida. As abas trocam entre mandante e visitante.
- **Estatísticas**: posse de bola, gols esperados (xG), finalizações, chutes no gol, escanteios, faltas e cartões.
- **Lances**: os últimos acontecimentos, sincronizados com a animação.

Na barra de baixo também ficam o som (liga e desliga), o modo expandido e **Substituições e tática**.

### Confronto direto

Quando dois treinadores humanos se enfrentam no mesmo jogo, aparecem dois painéis de titulares, um para cada treinador. O mandante fica à esquerda e o visitante à direita, e as estatísticas descem para o centro.

### Entrada pelo túnel

Numa rodada nova, os dois times fazem a entrada antes da saída de bola:

1. Saem em fila do túnel, na lateral de cá.
2. Formam a fila de frente para a câmera no meio-campo.
3. Acenam para a torcida. A torcida se levanta e, nos jogos grandes, acende sinalizadores.

Depois do aceno vêm as cerimônias, todas só animação:

- **Hino e foto oficial**: só em final, clássico, jogo de seleção ou jogo marcado como grande. Os times ficam perfilados para o hino e depois cada um posa para a foto, com uma fileira de pé e outra agachada.
- **Cumprimentos**: em todo jogo, a fila do visitante passa à frente da fila do mandante apertando a mão de cada um.
- **Cara ou coroa**: os capitães e o árbitro se encontram no círculo central.

O relógio da partida só começa depois disso.

A entrada pode ser desligada em **Torcida e efeitos**. Ela não aparece:

- com a opção do sistema de reduzir movimento ligada;
- no modo calmo;
- numa rodada retomada.

### Comemoração

No gol:

- o autor corre para a bandeirinha e desliza de joelhos;
- os companheiros chegam cada um no seu tempo;
- o goleiro vibra na área;
- o time que sofreu fica parado, cabisbaixo.

A torcida reage. Com iluminação de nível 3 ou mais, há show de luzes nos gols do mandante.

### Realismo da animação

A partida em 2.5D segue estas regras. Todas são só desenho: placar, estatísticas e notas são os do motor.

- **Atletas**: velocidade, aceleração e fôlego vêm dos atributos. O cansaço aparece no fim do jogo, com mãos nos joelhos e, depois dos 70', cãibras (no máximo duas por jogo).
- **Bola**: curva, quique, domínio que escapa num primeiro toque pesado, desvio na perna do zagueiro e gramado molhado na chuva. Ninguém corre mais rápido que um velocista, e não há passe de 60 m rasteiro nem bola alçada do meio-campo.
- **Arbitragem**: lei da vantagem, falta tática com amarelo, reclamação em volta do árbitro, placa de acréscimos e árbitro que acompanha a jogada.
- **Sem a bola**: linha de impedimento que sobe, goleiro repondo com a mão, rolando ou chutando, tiro de meta curto com os zagueiros abertos, laterais.
- **Entre os lances**: parada para hidratação no calor, troca de bola, lamento depois da chance perdida, festa depois de uma defesa.
- **Contexto do placar**: quem perde adianta o time no fim, quem ganha recua e faz cera (o árbitro aponta o relógio e a torcida vaia). No último escanteio, o goleiro de quem perde vai para a área.
- **Jogadas**: tabelinha, bola enfiada, bicicleta, peixinho, voleio, cavadinha, drible no goleiro, falta direta por cima da barreira, falta ensaiada e escanteio curto. O goleiro defende encaixando, espalmando, com a ponta dos dedos, com a perna ou saindo no abafa.
- **Fim de jogo**: troca de camisas, vencedores aplaudindo a torcida, perdedores consolando quem ficou no chão.
- **Pênaltis ao vivo**: no mata-mata empatado, a disputa é mostrada cobrança por cobrança. O resultado é o mesmo que vai para a súmula, porque usa a mesma semente (`V2.shootoutPreview`).
- **Prorrogação**: cada time faz uma roda perto do seu banco, bebendo água, antes de recomeçar.

### O que o motor registra

O motor rápido registra a bola parada:

- lateral (`throw_in`) e tiro de meta (`goal_kick`);
- falta direta (`free_kick` com `direct`);
- mão na bola (`handball` na falta ou no pênalti);
- cera (`time_wasting`).

Os sorteios desses registros vêm de um gerador próprio, com semente derivada da partida (`fast-restarts`). Por isso nenhum resultado muda: placar, estatísticas, notas e cansaço continuam os mesmos.

Uma versão antiga do jogo ignora esses eventos. Quando eles existem, o diretor deixa de inventar laterais e cera e mostra o que o motor marcou.

O gol olímpico não é registrado. O motor sempre credita uma assistência ao gol de jogada, e tirar essa assistência mudaria as estatísticas.

## MultiView

Com vários treinadores humanos, cada partida distinta com treinador ganha um painel (`distinctMatches`). Dois treinadores no mesmo jogo dividem o mesmo painel, e a grade se ajusta ao número de partidas (`gridLayout`).

Para trocar dois painéis de lugar, arraste o placar de um sobre o outro.

Novas carreiras aceitam de 1 a 5 treinadores (`MAX_COACHES`). Saves antigos com mais treinadores continuam abrindo.

No celular é sempre um treinador e uma tela só: a carreira nova não oferece "+ Treinador" e, num save antigo com vários treinadores, o celular mostra só o jogo em destaque.

## Desempenho

A simulação anda em passos fixos de 100 ms. O limite de fps da qualidade só afeta o desenho.

Em telas pequenas ou com muitas partidas, a UltraPitch reduz sozinha o detalhe: menos torcedores, partículas e bandeiras.

## Testes

- `tests/ultrapitch.test.cjs` cobre preferências, MultiView, grade, validação de pacotes e o estádio pelo clube.
- `tests/pitch2d.test.cjs` cobre a entrada pelo túnel (ninguém teleporta, todos terminam em campo) e a comemoração do gol.
- `tests/estadio.test.cjs` cobre as obras, a evolução do estádio e os investimentos da CPU.
- `node tools/audit-ultrapitch.cjs <partidas> <velocidades>` mede o realismo em partidas inteiras: saltos, corrida irreal, passes gigantes, sobreposição, goleiro fora da área e desfechos não mostrados. `AUD_SHOOT=1` força uma disputa de pênaltis; `AUD_ENTRANCE=1` liga a entrada com as cerimônias de jogo grande.
- `node tools/filmar-partida.cjs <pasta> <segundos> [--entrada]` grava um vídeo da partida.

## Para a próxima versão (changelog)

- Tela de jogo com UltraPitch 2D: estádio do clube, torcida que reage, câmera cinematográfica e painéis flutuantes (titulares com energia e nota, estatísticas com xG, lances).
- Menu Estádio: obras de ampliação, estilo e melhorias (cobertura, acessos, assentos, iluminação, telão e gramado), que mudam o visual, o público e a renda. A CPU também investe.
- MultiView: uma tela por partida com treinador humano. No confronto direto, um painel de titulares para cada treinador.
- Entrada dos times pelo túnel e comemorações de gol.
- Patches gráficos locais (pacotes com uniformes, arquitetura e sons).
- Novas carreiras com até 5 treinadores.
- Removido o espelho de download antigo.

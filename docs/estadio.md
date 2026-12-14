# Estádio (menu próprio da carreira)

O estádio deixou de ser um enfeite configurável na Tela de jogo: agora ele é do clube e evolui com dinheiro e tempo.

## Como nasce
- O tamanho vem da **capacidade** (`V2.capacityOf`). Estádio de 4 mil lugares parece pequeno; arena de 78 mil parece gigante.
- O estilo e os níveis "de fábrica" vêm da capacidade, com variação por clube (`V2.arenaOf` → `arenaDefaults`), e valem também para os clubes da CPU.

## Estilos (reforma: 18 rodadas, fecha um setor)
| Estilo | Faixa de lugares |
|---|---|
| Estádio de bairro | até 15.000 |
| Estádio popular | 5.000 a 60.000 |
| Caldeirão europeu | 15.000 a 75.000 |
| Oval clássico (com pista) | 25.000 a 100.000 |
| Arena moderna | 30.000 a 100.000 |

A ampliação de capacidade respeita o máximo do estilo: para passar de 15 mil, o estádio de bairro precisa ser reformado.

## Melhorias (uma por vez; pagas na hora, valem quando a obra termina)
| Item | Níveis | Efeito |
|---|---|---|
| Cobertura | sem → social → parcial → completa | +4% de público por nível |
| Assentos | concreto → plásticas → cores do clube → numeradas e camarotes | preço de referência do ingresso +8% por nível |
| Iluminação | refletores → torres → LED → LED com show de luzes | +2% de público; show de luzes nos gols |
| Telão e placas de LED | pintadas → LED → LED e telão | renda de publicidade em cada jogo em casa; telão com placar |
| Acesso e estacionamento | ruas → estacionamento → esplanada → metrô | +3,5% de público por nível |
| Gramado | comum → drenagem → híbrido | +1,5% de público; visual do gramado |

Só conta o que o clube melhorou acima do padrão do próprio estádio, então a economia da CPU e dos saves antigos não muda.
Cada nível melhorado também aumenta a manutenção por rodada.

Durante uma obra estrutural (ampliação ou reforma) um setor fica fechado: 10% a menos de lugares nos jogos em casa.

## O que aparece na partida (UltraPitch 2D)
Tudo vem do estádio do mandante: estilo, número de anéis e profundidade pela capacidade, cobertura por nível, cor dos assentos,
torres de luz, placas pintadas ou de LED, telão com placar, esplanada, estacionamentos e metrô, e o gramado.
A Tela de jogo agora ajusta só a torcida e os efeitos (densidade, bandeiras, faixas, mosaicos, sinalizadores, partículas, placas).

## Menu
Botão **Estádio** separado na barra da carreira (no celular, no "Mais"). Tem prévia ao vivo do estádio, botão **Prévia** em cada
melhoria e estilo (mostra como vai ficar antes de pagar), obras em andamento, capacidade, nome do estádio e ingresso
(o ingresso saiu de Finanças).

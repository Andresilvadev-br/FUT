# Auditoria de posições do BRASFC V2

A comparação usou os CSVs do Brasfoot Next 2027.15, dados `0e8cd437110adfa79252732a0e6f2f300dab6ac0`, importados offline. O comparador anterior é `b12a4c7`. O ensaio percorreu todas as linhas profissionais e de base associadas aos 1.315 clubes ativos e 244 clubes de reserva. Nome, ID, nacionalidade e força importada foram conferidos nas duas revisões. [Banco de dados](https://github.com/Brasfoot-Next/database/tree/0e8cd437110adfa79252732a0e6f2f300dab6ac0)

## Causas e impacto

| Medição | Resultado |
|---|---:|
| Fichas profissionais do banco | 43.632 |
| Fichas de base do banco | 698 |
| Detalhe corrigido ou preenchido nos profissionais | 8.279 |
| Detalhe corrigido ou preenchido na base | 199 |
| Campo Lado diferente da fonte na versão anterior | 12.125 |
| Campo Lado diferente da fonte na versão corrigida | 0 |
| Laterais e pontas identificáveis com lado fiel nas duas versões | 9.819 |

Os 8.478 registros mudaram de detalhe em cinco grupos. Foram 6.763 meias ofensivos reclassificados como centrais, 452 como volantes, 721 pontas direitos e 451 esquerdos reclassificados como atacantes e 91 goleiros de base que ganharam o detalhe `GOL`. A divergência no campo Lado vinha da estimativa do jogo para posições centrais. Os CSVs guardam `L` para esquerda e `R` para direita, inclusive quando a posição é central. O cadastro agora conserva esse dado.

O Next entrega cinco grupos de origem. Seus traços identificam volantes por marcação ou desarme e pontas por drible sem cabeceio. A conversão anterior priorizava criatividade sobre desarme e tratava velocidade como sinal de ponta. Posições sem características podiam receber um detalhe pela ordem do elenco. O adaptador passou a usar a regra do Next, preservou os lados informados e deixou o meia central como detalhe padrão do grupo `MF`. A prancheta ganhou vagas de meia ofensivo para 4-2-3-1, 4-2-2-2 e desenhos manuais. [Códigos e papéis do Next](https://github.com/Brasfoot-Next/brasfoot-next/blob/648051060ebf4435b0228a2229392a41a37d27c7/crates/model/src/player.rs) · [Formato dos CSVs](https://github.com/Brasfoot-Next/brasfoot-next/blob/648051060ebf4435b0228a2229392a41a37d27c7/docs/patches.md)

| Código no CSV oficial | Papéis gravados |
|---|---|
| GK | 4.983 GOL |
| CB | 8.260 ZAG |
| FB | 2.244 LE e 3.860 LD |
| MF | 9.637 MC e 4.680 VOL |
| FW | 6.951 ATA, 2.880 PD e 835 PE |

O formato oficial carece de posição secundária e de um código próprio para meia ofensivo. Em `MF` com armação e drible ou finalização, a adaptação do BRASFC V2 oferece MEI como secundária. Patches locais podem informar uma posição detalhada e secundárias explicitamente. Essa extensão é do importador V2. Onde um patch não informa o lado de um lateral, seu encaixe em ambas as laterais é mantido sem atribuir certeza ao lado de origem.

## Campo, IA e compatibilidade

A grade mostra a esquerda e a direita na perspectiva do treinador escolhido. O campo horizontal ao vivo converte a mesma orientação relativa para os dois times com espelhamento de profundidade e largura. Os testes verificam LE, LD, PE e PD dos dois lados e os papéis das sete formações nativas. O campo de configurações pode colocar o jogador em posição secundária ou improvisada. O novo motor distingue esses encaixes na escalação automática, na substituição rápida e na execução em campo. A condição física continua sendo considerada à parte. Atletas gerados pela base já recebem uma posição detalhada e a preservam ao subir ao profissional.

O banco guardado localmente é corrigido a partir dos próprios CSVs. Ao abrir a carreira, o jogo corrige os jogadores reconhecíveis pelo ID da linha, nome, nacionalidade e idade de origem aproximada. Inclui atletas transferidos, juniores e agentes livres. As partidas em andamento mantêm as posições originais até o fechamento da rodada, e as escalações manuais gravadas conservam suas vagas. Um teste fixa o resultado e os eventos de uma partida da revisão 6 com arraste de atleta. Sem o banco compatível ou com identificação divergente, a posição do save segue como encontrada.

```sh
node tools/audit-roster-positions.cjs ../world-next-pack ../positions-baseline
node --test tests/roster-positions.test.cjs
BRASFC_ORIGINAL=../BRASFC-original npm test
```

## Homologação da correção

- **96 testes automatizados passaram**, incluindo seis regressões novas. Foram conferidos o encadeamento importação → elenco → escalação, as posições secundárias, os dois lados do campo, o sorteio da base e a promoção. As referências do motor original e a reprodução determinística da rodada anterior continuaram válidas.
- A build anterior criou uma carreira brasileira no navegador com o banco real. A build atual abriu o mesmo IndexedDB **com a rede desativada**, reconheceu 7.591 fichas do banco e alterou 1.499 posições detalhadas. A identidade e a força dos 7.596 profissionais do save permaneceram iguais. Cinco fichas profissionais ficaram sem atualização automática.
- Uma temporada com todos os 49 países e dez treinadores completou **24.543 partidas sem W.O. ou choques de calendário**. Os tamanhos das 75 ligas ficaram constantes e o save passou na validação. O JSON inicial ficou em 40,24 MiB, ante 38,97 MiB no ensaio anterior, em parte por guardar lado e secundárias. Essa execução mede uma temporada da revisão nova. A referência de dez temporadas permanece no relatório do núcleo integrado.
- Um ensaio de isolamento manteve atributos, formação e elencos iguais, alterando apenas a familiaridade de seis atletas das vagas ocupadas. Com o time em suas funções naturais, o xG médio do lado observado foi 1,357 no completo e 1,235 no rápido. Com as seis improvisações caiu para 0,701 e 0,856, respectivamente. Foram usados campo neutro e seeds pareadas, 80 partidas por condição no completo e 2.000 no rápido, com seed-base `459771`. A comparação confirma o efeito direcional da penalidade no cenário ensaiado. Paridade estatística continua como requisito pré-lançamento.

- Os **15 cenários de multiplayer local** passaram em navegador offline, incluindo os dois modos de rodada, dez treinadores e retomada após fechamento forçado.
- A build Windows x64 corresponde ao commit `208e93fef644329ed4eee0b167d8027e0cf88c05`. Os hashes internos e a integridade do ZIP foram conferidos. A primeira execução nativa abriu em WebView2 e falhou no passo de atualização pelo servidor HTTP local de teste. A reexecução do mesmo commit passou no teste completo de lançador e atualização. SHA-256 do ZIP entregue `cd742a2bf8d24de483d3335b30ebebb6b1207fd34201e80cf6541c20dfd5d858`. [Execução no GitHub Actions](https://github.com/Andresilvadev-br/FUT/actions/runs/48347795630)

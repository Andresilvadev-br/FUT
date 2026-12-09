# Desempenho · Fase 01

Medições locais em Node.js 24.22.3, Linux e AMD EPYC 9V74. Os números da simulação incluem rodadas com modelo completo e rápido, aplicação dos resultados e a economia. As partidas foram executadas no motor e consolidadas no estado da carreira.

| Métrica | Resultado |
| --- | ---: |
| Temporadas | 50 |
| Semanas processadas | 1.564 |
| Partidas | 21.430 |
| Motor completo | 962 |
| Modelo rápido | 20.468 |
| W.O. no cenário normal | 0 |
| Mudanças de divisão | 400 |
| Tempo total | 162,36 s |
| Duração por semana, mediana | 145 ms |
| Duração por semana, p95 | 188 ms |
| Pico de memória RSS do processo | 296 MiB |

O teste usou Brasil e Argentina ativos, clubes convidados em competições internacionais e um treinador humano. As invariantes são verificadas ao final de cada temporada. A segunda execução usou a versão 1.0.2 com os painéis integrados e produziu o mesmo total de partidas, mudanças de divisão e semanas que o primeiro ensaio.

Em um save inicial com todos os dez países do banco fictício, o JSON teve 1.029.184 bytes. Em 25 repetições, validação mais clonagem em memória mediram **10,5 ms de mediana** e **24,2 ms de p95**. A latência do IndexedDB e a escrita física ficam fora dessa medição.

A rodada desacopla o relógio da simulação da renderização do monitor. As cenas usam o scheduler existente do Ultra Motion X ou `requestAnimationFrame`. O teste Chromium com movimento reduzido cobriu navegação, armazenamento e rodada. Frame pacing em 500 Hz, memória do navegador e CPU e GPU em hardware real seguem para homologação.

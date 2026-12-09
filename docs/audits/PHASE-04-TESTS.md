# Testes da Fase 04

A revisão da build passou em 81 testes com `BRASFC_ORIGINAL=../BRASFC-original npm test`. A suíte anterior revalida eventos do motor original, compatibilidade de logs de jogo, empréstimos, economia das ligas, carreira com dez treinadores e integridade das competições. Oito testes novos cobrem janela fechada, observação, rescisão, contratação livre, pré-contrato, opção de compra, projeção, multa comissão médica e recuperação dos dados compactados.

O E2E em rede desligada retomou três decisões gravadas em uma rodada e passou pelos modos simultâneo e sequencial com dez treinadores. O teste de gestão percorreu a lista de observação, a comissão e a renovação com multa e bônus por partida. O cenário também foi executado com o banco real importado sem rede, 49 países, 75 divisões e dez treinadores em dez países e divisões distintas. O ensaio de armazenamento manteve uma gravação concorrente válida, rejeitou uma exclusão obsoleta e bloqueou duas escritas inseguras.

A build final concluiu 50 temporadas no banco interno com 21.981 partidas e zero W.O. A revisão de gestão anterior à compactação obteve os mesmos totais e indicadores econômicos finais. A série de dez temporadas do banco real e a temporada de conferência da build estão detalhadas no [benchmark](PHASE-04-BENCHMARK.md).

## Reproduzir

```sh
BRASFC_ORIGINAL=../BRASFC-original npm test
node tools/audit-management.cjs 50 ../management-baseline
node tools/audit-management.cjs 50
node tools/audit-world.cjs ../world-next-pack 10 --zip
CHROMIUM=/caminho/para/chromium node tools/audit-browser.cjs
CHROMIUM=/caminho/para/chromium node tools/audit-browser.cjs --ten
CHROMIUM=/caminho/para/chromium node tools/audit-browser.cjs --storage
CHROMIUM=/caminho/para/chromium node tools/audit-browser.cjs --management
CHROMIUM=/caminho/para/chromium node tools/audit-browser.cjs --world ../world-next-pack
```

## Windows

Os binários e instalador são PE32+ para Windows x64. A leitura completa do ZIP e o manifesto SHA-256 passaram. O pipeline executou o lançador em Windows nativo com WebView2 e a atualização por servidor local. A compilação, o ensaio nativo e o artefato de homologação passaram. O pacote usa o canal exclusivo de homologação e o commit `31f3e0299784dd56beb320d3bb1b052dde4b4ac4`. SHA-256 do ZIP `50aeafb083e26e118d8c2ef26ef28634a89ed0e1411134bee7274a0bfa780658`. [Workflow Windows](https://github.com/Andresilvadev-br/FUT/actions/runs/48332487477)

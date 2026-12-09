# Compatibilidade de bancos

| Formato | Situação | Evidência |
|---|---|---|
| Banco interno do BRASFC V2 | Exercitado offline com uma e dez seleções de países em simulações de várias temporadas. | [Testes da Fase 03](PHASE-03-TESTS.md) |
| Brasfoot Next 2027.15, formato 1 | Validado com os arquivos reais do branch `pack`, tanto pela leitura com índice SHA-256 quanto pela importação local dos ZIPs. | Dados `0e8cd437110adfa79252732a0e6f2f300dab6ac0` e pacote `6f710622ee5f6af6b5c301e165e42068a196bad9`. [Banco e formato](https://github.com/Brasfoot-Next/database) |
| Patches TOML/CSV/PNG do Brasfoot Next | A suíte exercita uma base e um patch com substituição de elenco e preservação de identidade. | `tests/engine.test.cjs` |
| Brasfoot original, bases legadas e Megapatch 3.0 | O projeto Brasfoot Next documenta o conversor externo `brasfoot-data convert` de instalação para formato 1. O BRASFC V2 importa o formato de saída. A conversão do Megapatch 3.0 e a leitura direta de instalações e arquivos legados ainda carecem de uma amostra identificada e validação ponta a ponta. | [Conversor do Brasfoot Next](https://github.com/Brasfoot-Next/brasfoot-next/blob/main/docs/patches.md#brasfoot-data) |

Para importar sem conexão, selecione juntos `data.zip`, os `clubs-*.zip` e `national-teams.zip` na opção de pacote local. Os dados importados só se aplicam a novas carreiras. A build de homologação inclui o banco interno e permite importar os demais arquivos.

O formato de origem fornece posição, lado, idade, nacionalidade, potencial, designação de titular ou estrela e traços. O jogo retém os valores compatíveis e deriva atributos agregados para seu motor. O CSV não fornece os 27 atributos BRASFC. A importação inclui os nomes de juniores, escudos e até três camisas por clube, além de nome e capacidade do estádio quando informados. A tela de elenco usa a camisa principal. Troféus, uniformes das seleções, nomes da comissão técnica, listas completas de rivais e todos os traços do Next ainda têm cobertura parcial.

Clubes excedentes permanecem no catálogo de reserva e não expandem automaticamente uma divisão com tamanho definido. A atribuição inicial leva em conta o nível do clube, com chave estável para desempate. Como os arquivos de clube da amostra não gravam participação por divisão, essa atribuição pode divergir da composição oficial de 2026/27.

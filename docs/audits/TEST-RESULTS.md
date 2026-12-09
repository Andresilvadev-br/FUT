# Resultados dos testes · Fase 01

| Verificação | Resultado observado |
| --- | --- |
| Suíte original em f87b57c | 47 aprovados em 113,6 s |
| Suíte após integração com a versão 1.0.2 | 55 aprovados em 99,8 s na execução local de referência |
| Equivalência com o BRASFC original em b5cda91 | 12 partidas idênticas, evento por evento. Os arquivos de vendor coincidem com a origem documentada. |
| Fuzz determinístico de formato | 12 mutações de saves, 30 truncamentos de ZIP e CSV com campo incompleto rejeitados |
| Persistência e concorrência | Quota simulada, revisão obsoleta, exclusão concorrente, recuperação de versão anterior e manutenção do índice |
| Carreira local | Propriedades e recarga com 1 a 10 treinadores, inclusive confronto compartilhado e encerramento duplicado |
| Save da versão inicial | Save de 0603177 migrado, carregado e avançado até a semana 3, com oito partidas de copa |
| E2E offline | Chromium 158 em 1280×720, 1024×600 e 1920×1080, sem exceções do navegador nem requisições externas para abrir, criar, gravar e jogar |
| E2E entre turnos | Gravação rejeitada no IndexedDB, rollback, clique duplo, recarga com segundo treinador, primeira rodada concluída com 11 resultados |
| E2E entre partidas e ligas | Intervalo retomado no painel correspondente, decisão tática relida e passagem para a segunda liga no modo sequencial. Execução local em 24 s |
| Abertura e novidades | 7,6 s do início da cena até as novidades no perfil Premium. Na segunda abertura, o menu apareceu sem repetir as novidades. |
| Armazenamento bloqueado | Chromium carregou o menu, exibiu o erro local e terminou sem exceções da interface. |
| Estresse | 50 temporadas, 21.430 partidas e 400 mudanças de divisão |
| Dependências npm | `npm audit --json` retornou zero avisos para as dependências declaradas na execução local |
| Windows x64 local | Compilação cruzada de executável e instalador, conferência SHA-256 e teste do ZIP em Linux |
| Windows nativo | Lançador, perfil, fallback, atualização e rejeição de hash divergente no runner do GitHub Actions. [Execução do commit de homologação](https://github.com/Andresilvadev-br/FUT/actions/runs/48199736567). |

## Reprodução

```bash
npm ci
BRASFC_ORIGINAL=/caminho/para/BRASFC npm test
node tools/audit-stress.cjs 50
npm run build
CHROMIUM=/caminho/para/chromium node tools/audit-browser.cjs
BRASFC_HOMOLOGATION=1 bash tools/windows-build.sh
python3 tools/windows-package.py "$(git rev-parse HEAD)" homologacao
(cd dist && sha256sum -c SHA256SUMS.txt)
```

Para verificar o conteúdo de vendor, use o BRASFC original no commit `b5cda9155a2acc795d19a58dd54b7937251e75c7`. Para os resultados locais de timing, consulte [Desempenho](PERFORMANCE-REPORT.md).

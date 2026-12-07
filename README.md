# BRASFC V2

Manager de futebol offline para Windows, com simulação própria e carreiras locais de um a quatro treinadores. O jogo abre no navegador padrão e pode ser usado sem servidor, cadastro ou download de dados no primeiro acesso.

## Jogar no Windows

1. Extraia o ZIP da versão e abra `BRASFC-V2.exe`. Use `BRASFC-V2-Setup.exe` se preferir instalar para seu usuário e criar um atalho no menu Iniciar.
2. Clique em **Novo jogo**, selecione os países, preencha os nomes dos treinadores e escolha os clubes.
3. O banco que acompanha o jogo tem 10 países com duas divisões cada, 160 clubes e 3.520 jogadores fictícios. Para jogar com todas as ligas e times, clique em **Baixar banco completo** no menu inicial ou nas configurações iniciais, ou em **Importar arquivo** para usar um ZIP de patch.
4. Use a tela **Carreiras** para exportar backups JSON. O save automático fica no perfil do navegador que abriu o jogo.

O pacote também contém `BRASFC-V2.html`, que pode ser aberto diretamente em um navegador atualizado. Use sempre o mesmo caminho e perfil para acessar os saves automáticos. Exporte um backup antes de trocar de navegador ou de mover a edição HTML.

## Interface

- Barra de ferramentas com Elenco, Escalação, Agenda, Tabelas, Times, Treino, Finanças, História e Opções.
- Painel do clube com saldo, confiança da diretoria e da torcida, objetivos, próximo jogo e ficha do jogador selecionado.
- Tabela de elenco com atributos (Gol, Des, Arm, Fin, Vel, Tec, Pas), energia, salário, valor e características, com ordenação por coluna.
- Escalação no campo com troca entre titular e reserva, formação, estilo de jogo e marcação.
- Rodada ao vivo com placares minuto a minuto, propostas de compra recebidas, ofertas e contrapropostas.
- Tema claro e escuro.

## Carreiras

- Países ativos compartilhados pelos treinadores. Cada país selecionado ativa suas divisões, com escolha de clubes também nas inferiores.
- Tática, escalação, treino semanal, compras, vendas, finanças, calendário e classificação.
- Ligas em turno ou turno e returno, copas nacionais e uma copa entre clubes de vários países.
- Acesso, descenso, campeões por temporada e classificação para a copa internacional na temporada seguinte.
- Rodadas processadas depois que todos os treinadores confirmam seus turnos. Os saves persistem inclusive entre turnos.

## Patches e dados

A tela **Patches** aceita um ZIP local de base ou de atualização no [formato aberto do Brasfoot Next](https://github.com/Brasfoot-Next/brasfoot-next/blob/main/docs/patches.md) e também pode baixar o [banco opcional do projeto](https://github.com/Brasfoot-Next/database), cuja licença declarada é CC BY-SA 4.0. Esse download precisa de internet. O banco inicial distribuído com o BRASFC V2 é fictício. Os dados importados são usados em novas carreiras.

O importador usa clubes, elencos, escudos, camisas e configurações de divisões. Clubes são classificados nas divisões por força quando o pacote traz quantidade por nível sem indicar membros. Grupos, mata-matas de liga e outras regras especiais são convertidos para pontos corridos. O jogo simula suas próprias copas. O formato legado do Brasfoot 22–23, o Megapatch 3.0 e saves de outros jogos exigem conversores ou adaptadores próprios.

## Desenvolvimento

A versão do jogo é uma página autônoma, gerada a partir dos arquivos em `src`. A interface, o motor, os escudos do banco fictício e o conteúdo inicial são implementados no projeto. O formato opcional de patches tem origem no Brasfoot Next.

```bash
node tools/build.mjs
python3 tools/test-fixtures.py
BRASFC_TEST_PACK="$PWD/dist/test-fixtures" node --test tests/engine.test.cjs
bash tools/windows-build.sh
```

A compilação dos lançadores PE32+ requer GCC x86-64, Python 3, Node.js e GNU binutils com suporte a `i386pep`. O instalador coloca o executável em `%LOCALAPPDATA%\Programs\BRASFC V2`. Para remover, exclua essa pasta e o atalho **BRASFC V2** da pasta de programas do menu Iniciar. Os backups e saves no perfil do navegador ficam disponíveis até serem removidos na tela **Carreiras** ou nas configurações do navegador.

# Alterações do spfl-mods

Esta cópia do FL Mod Studio vem da tag `modstudio-0.4.1` de
[Matozanato/FootballLife-new-leagues](https://github.com/Matozanato/FootballLife-new-leagues).
A licença (`LICENSE`) pede que toda alteração seja informada. As alterações feitas no
repositório `alefe7z/spfl-mods` estão abaixo. Todo o resto é o código original.

## 03/12/2026

- `tools/flpaths.py`: nova função `exe_problem(path)`. Ela diz por que um arquivo não é um
  executável do Windows legível (vazio, sem `MZ`, sem cabeçalho PE ou impossível de ler).
- `tools/leaguebuilder.py`, `build()`: se a pasta do jogo tem um `FL_2027.exe` (ou
  `FL_2026.exe`) vazio ou danificado, o Build para antes de começar, com uma mensagem que
  explica o problema. Antes, ele parava no meio, com `struct.error ... buffer size is 0`. Uma
  pasta sem executável continua como no original: o Build segue, sem os cabeçalhos de região.
- `tools/leaguebuilder.py`, linha de comando: dois comandos novos.
  - `unpack --game <pasta> --out <pasta>` extrai as tabelas do jogo, como em
    **Settings → Unpack the game's tables**, e mostra a pasta que vai em `--base`.
  - `export <mundo> --out <zip> [--game <pasta>] [--version <v>] [--test]` gera o zip de
    **Build → Export the world**, que se instala com **My world → + Add... → Install the world**.
- Testes novos: `tools/test_spfl_exe_problem.py` (8 verificações) e `tools/test_spfl_cli.py` (6).

As linhas alteradas no código estão marcadas com `spfl-mods`.

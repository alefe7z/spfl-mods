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

### Editor de uniformes

- `tools/kiteditor/` (novo): o editor de uniformes do spfl-mods. Antes ficava em
  `kit-editor/` na raiz do repositório.
  - `server.py`: o servidor local da interface. Usa `kitpatterns`, `kitmaker` e `kitpics` do
    Mod Studio e ganhou `start()`, as rotas `/api/suite`, `/api/clubs` e `/api/install` e a
    pasta de modelos 3D.
  - `window.py`: a janela do editor (QtWebEngine), num processo próprio.
  - `modelos.py`, `cpkfile.py` e `fmdl.py`: leitura dos modelos 3D do `dt35_g4.cpk` do jogo.
  - `static/`: a interface, com o three.js 0.187.0 (MIT).
  - `static/base2d.svg`: o desenho base em vetor feito pelo usuário. `static/sheet.js` monta
    a vista **Frente e costas** sobre ele (camisa, calção e meiões de frente e de costas).
- `tools/modstudio/pages/kiteditor.py` (novo): a página **Kit editor**. Ela liga o servidor,
  abre a janela do editor, lê os modelos 3D do jogo para
  `%APPDATA%\FL26ModStudio\kiteditor-models` e instala o uniforme no Kit Server.
  - A instalação grava em `content\kit-server\Kit editor\<id> <clube>`.
  - Ela também acrescenta ao `map.txt` uma linha do clube, comentada `spfl-mods kit editor`,
    e desliga a linha antiga, sem apagá-la.
  - Usa `number_kits` e `plain_world` da página Kits.
- `tools/modstudio/app.py`: a página entra em `page_groups()` e em `NAV`, como a seção
  **6. Kit editor**. Ficou por último para não mudar os números das seções citadas nos guias.
- `tools/modstudio/pages/kits.py`: botão **Kit editor** na página Kits.
- `tools/modstudio_main.py`: `--kit-editor <url>` abre a janela do editor, em vez do Mod
  Studio, do mesmo jeito que `--splash`.
- `tools/modstudio/lang/pt.json`: traduções em português dos textos novos. Os outros idiomas
  mostram esses textos em inglês.
- `tools/mszip.py`: o executável leva `kiteditor/`, a interface (`kiteditor/static`) e o
  QtWebEngine. Ele cresce por causa do QtWebEngine.
- `tools/test_my_world.py`: a barra agora tem seis itens.
- `tools/test_kit_editor.py` (novo): 20 verificações. Ele abre a janela inteira numa pasta de
  jogo falsa e instala uniformes pela página.

A janela do editor fica fora da janela do Mod Studio porque o PySide6 6.12 fecha o programa
com uma falha de segmentação. A falha acontece quando um filtro de eventos em Python na
aplicação, como o de `theme.py`, recebe os objetos que o QtWebEngine cria. Isso foi
reproduzido com um `QWebEngineView` vazio e um filtro que só devolve `False`.

As linhas alteradas no código estão marcadas com `spfl-mods`.

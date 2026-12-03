# FL Mod Studio no repositório

O código do FL Mod Studio 0.4.1 está copiado em `vendor/fl-mod-studio`, a partir da tag `modstudio-0.4.1` do repositório oficial [Matozanato/FootballLife-new-leagues](https://github.com/Matozanato/FootballLife-new-leagues). As melhorias são só deste repositório e estão listadas em `vendor/fl-mod-studio/CHANGES-spfl-mods.md`. O resto é idêntico ao zip `FootballLife-new-leagues-modstudio-0.4.1.zip`. A licença e os créditos estão em `vendor/fl-mod-studio/LICENSE` e `LICENSE-MIT`. Pela licença, o Mod Studio não pode ser vendido, a marca "Powered by FL ModStudio" deve ser mantida e as alterações devem ser informadas. As adaptações para Linux ficam fora de `vendor/`, na pasta `linux/`, e estão descritas em `linux/NOTICE.md`.

O `.gitignore` bloqueia `.dll`, `.bin` e `.zip` no resto do repositório, mas libera `vendor/fl-mod-studio/`, porque os módulos do Mod Studio fazem parte do código.

## Versão para Linux

Na pasta `linux/` estão:

- `modstudio_linux.py`: o inicializador. Ele roda o Mod Studio original e troca o `os.startfile`, que só existe no Windows, pelo `xdg-open`. Também faz o botão de atualização abrir a página de releases, em vez de instalar a versão do Windows por cima;
- `build_linux.py`: gera o executável com o PyInstaller;
- `NOTICE.md`: o que difere da release oficial. Vai junto com o executável.

Para rodar pelo código, sem gerar executável:

```bash
pip install PySide6 Pillow capstone py7zr
```

```bash
python3 linux/modstudio_linux.py
```

Para gerar o executável (`dist/FLModStudio/` e `dist/FLModStudio-0.4.1-linux-x86_64.tar.gz`):

```bash
pip install pyinstaller
```

```bash
python3 linux/build_linux.py --zip FL26ModStudio-0.4.1.zip
```

O `--zip` é o zip oficial do Windows. Dele vêm o pacote de módulos `pack/`, que é o testado no jogo, e os guias. O md5 do zip é conferido. Sem `--zip`, o script baixa o zip da release. A pasta `dist/` fica fora do controle de versão.

O jogo continua sendo do Windows. No Linux, ele roda pelo Steam (Proton) ou pelo Wine. Em **5. Settings → Game folder**, escolha a pasta que tem o `FL_2027.exe`, mesmo que ela esteja dentro do prefixo do Proton ou do Wine.

Verificado em 03/12/2026 (Ubuntu 24.04, Python 3.13, PySide6 6.12.1, PyInstaller 6.22.3): a janela abre, e o `--selftest-build` do próprio Mod Studio gera um mundo de teste, tanto pelo código quanto pelo executável. A instalação dos módulos e o Build em uma pasta real do FL27 ainda não foram testados no Linux.

O executável do Windows não abre no Wine (`DLL load failed while importing QtCore`).

## Construtor de ligas pela linha de comando

O construtor de ligas também roda sem a janela, com Python 3.13 ou mais recente:

```bash
pip install capstone Pillow
```

1. Monte uma pasta de jogo de trabalho fora do repositório, por exemplo `jogo/`, com:
   - `FL_2027.exe` (obrigatório: os módulos são ajustados para o executável exato);
   - `download/data_s2627.cpk`, `download/data_s26271.cpk` e `download/data_s26272.cpk`;
   - `Data/dt34_g4.cpk` (opcional: os uniformes que os clubes novos podem receber);
   - `SiderAddons/sider.ini`.
2. Extraia as tabelas do jogo:

   ```bash
   cd vendor/fl-mod-studio/tools
   python3 leaguebuilder.py unpack --game ../../../jogo --out ../../../tabelas
   ```

3. Confira o plano. Esse passo não grava nada:

   ```bash
   python3 leaguebuilder.py plan ../../../receitas/allsvenskan.json --base ../../../tabelas/common/etc/pesdb --game ../../../jogo
   ```

4. Gere o mundo:

   ```bash
   python3 leaguebuilder.py build ../../../receitas/allsvenskan.json --base ../../../tabelas/common/etc/pesdb --game ../../../jogo
   ```

O mundo é gravado em `jogo/SiderAddons/livecpk/_FL26Allsvenskan`, com o arquivo `fl26world.txt` que os módulos leem.

5. Gere o zip para instalar em outro PC, por **My world → + Add... → Install the world**:

   ```bash
   python3 leaguebuilder.py export _FL26Allsvenskan --game ../../../jogo --out ../../../build/Allsvenskan.zip --version 1
   ```

   Com `--test`, o zip sai como teste e não conta como versão compartilhada.

Se o `FL_2027.exe` estiver vazio ou danificado, o `build` para antes de começar e explica o problema.

## Receita da Allsvenskan

`receitas/allsvenskan.json` define a liga com 16 clubes, turno e returno, temporada de fevereiro a dezembro e Malmö FF (1702) e IF Elfsborg (5325) como clubes do jogo, com as vagas continentais mantidas. As chaves da receita estão documentadas no início de `vendor/fl-mod-studio/tools/leaguebuilder.py`.

A lista de clubes é a da Allsvenskan 2025 e precisa ser confirmada para a temporada desejada. Sem o NewLife Database, os 14 clubes que não existem no jogo recebem elencos provisórios, clonados de clubes do jogo e com nomes gerados.

## Estado (03/12/2026)

- `plan`: aprovado com as tabelas dos três CPKs `data_s2627*` (competição 130, região 29, 1ª divisão da Suécia).
- `build`: concluído com o `FL_2027.exe` da instalação do usuário (448 MB, md5 `2de8a25eb6f89727069732ab8d353940`). Resultado: Allsvenskan com 16 clubes, Malmö FF (1702) e IF Elfsborg (5325) reaproveitados do jogo e 14 clubes novos (ids 71581–71586 e 71588–71595), com 420 jogadores provisórios. Com o executável, o mundo inclui os módulos de região (`fl26regions.lua` e `fl26regnames.lua`).
- `export --version 1`: gera `build/Allsvenskan-FL27.zip` com 119 arquivos. O zip não entra no Git.
- Faltam três ajustes de menu, porque os arquivos de origem ficam nos CPKs base do jogo e não nos `data_s2627*`: as bandeiras na seleção de categoria (`compeCategorySelect.bin`), a coluna MP no ranking (`rankingTeam.bin`) e os escudos na lista de times (`teamSelectSingle.bin`). A liga funciona sem eles.
- Os 14 clubes novos usam estádios do jogo, uniformes gerados e elencos com nomes fictícios. Elencos reais dependem do NewLife Database Europe.
- Teste no jogo: pendente.

### Instalar e remover

Instale pelo FL Mod Studio: **My world → + Add... → Install the world**, escolha o zip e clique em Install. O Mod Studio precisa ter os módulos instalados (**Home → Install now**). Ele copia `SiderAddons/livecpk/_FL26Allsvenskan`, põe o `fl26world.txt` em `SiderAddons/modules` e liga o mundo.

Para remover, desligue ou apague o mundo `_FL26Allsvenskan` no Mod Studio. À mão: apague a linha `cpk.root = ".\livecpk\_FL26Allsvenskan"` do `sider.ini`, a pasta `SiderAddons/livecpk/_FL26Allsvenskan` e o `SiderAddons/modules/fl26world.txt`.

### Teste no jogo

Use uma carreira nova da Master League. Confira se a Suécia e a Allsvenskan aparecem na seleção, se os 16 clubes estão presentes, se o calendário é gerado e se as ligas originais continuam disponíveis. Jogue uma partida, salve e reabra a carreira.

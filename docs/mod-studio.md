# FL Mod Studio no repositório

O FL Mod Studio está em `vendor/fl-mod-studio` como submódulo do git, fixado na tag `modstudio-0.4.1` do repositório oficial [Matozanato/FootballLife-new-leagues](https://github.com/Matozanato/FootballLife-new-leagues). O código não foi alterado. A licença e os créditos estão em `vendor/fl-mod-studio/LICENSE` e `LICENSE-MIT`. Pela licença, o Mod Studio não pode ser vendido e a marca "Powered by FL ModStudio" deve ser mantida.

## Baixar

```bash
git clone --recurse-submodules https://github.com/alefe7z/spfl-mods.git
```

Em um clone existente:

```bash
git submodule update --init
```

## Rodar sem Windows (linha de comando)

O executável do Windows não abre no Wine (`DLL load failed while importing QtCore`). O construtor de ligas roda direto pelo código-fonte, com Python 3.13 ou mais recente:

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
   python3 -c "import leaguebuilder as B; print(B.unpack_tables('../../../jogo', '../../../tabelas'))"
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

## Receita da Allsvenskan

`receitas/allsvenskan.json` define a liga com 16 clubes, turno e returno, temporada de fevereiro a dezembro e Malmö FF (1702) e IF Elfsborg (5325) como clubes do jogo, com as vagas continentais mantidas. As chaves da receita estão documentadas no início de `vendor/fl-mod-studio/tools/leaguebuilder.py`.

A lista de clubes é a da Allsvenskan 2025 e precisa ser confirmada para a temporada desejada. Sem o NewLife Database, os 14 clubes que não existem no jogo recebem elencos provisórios, clonados de clubes do jogo e com nomes gerados.

## Estado (03/12/2026)

- `plan`: aprovado com as tabelas dos três CPKs `data_s2627*` (competição 130, região 29, 1ª divisão da Suécia).
- `build`: chega até as etapas de módulos e para sem o `FL_2027.exe`.
- Teste no jogo: pendente.

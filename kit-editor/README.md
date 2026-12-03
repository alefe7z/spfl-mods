# Editor de kits

Editor de uniformes do spfl-mods. Roda no navegador e funciona sem internet. A interface e a ilustração do uniforme são próprias deste repositório. Os desenhos e a textura vêm da biblioteca do FL Mod Studio (`vendor/fl-mod-studio/tools/kitpatterns.py` e `kitmaker.py`).

## Como abrir

Requisitos: Python 3.11 ou mais recente e o Pillow.

```bash
pip install Pillow
```

```bash
python3 kit-editor/server.py
```

Abra http://127.0.0.1:8765 no navegador. O servidor só aceita conexões do próprio computador.

## O que faz

- 137 desenhos em 23 famílias: listras, listras horizontais, faixa diagonal, metades, chevron, xadrez, degradê e outros.
- Quatro cores: corpo, secundária, detalhes e short. Sem uma cor de short escolhida, o editor usa a do desenho.
- Gola redonda ou em V na ilustração.
- Escudo, marca do fornecedor e patrocínio, enviados como imagem.
- Vista de frente, de costas e da textura do jogo.
- Exportação da textura de 2048 × 2048 em PNG, no mesmo mapa que o Mod Studio usa para o FL27.

O trabalho fica salvo no navegador.

## O que foi verificado

- Sem logos, a textura exportada é idêntica, pixel a pixel, à do `kitmaker.draw` do Mod Studio.
- O escudo vai para o peito e para o short nas posições do `kitmaker.paste_crest`, já usadas pelo Mod Studio no jogo.
- As vistas de frente, costas e textura foram conferidas por captura de tela, sem erros no console.

## Ainda não verificado no jogo

- A posição do patrocínio (centro em 1024, 1330) e da marca (espelho do escudo, em 870, 1180) na textura.
- A gola em V aparece só na ilustração. No jogo, a gola depende do modelo escolhido no Kit Server, não da textura.
- Meião, número e nome não estão na textura do uniforme. No jogo, eles vêm de outros arquivos.

## Próximos passos

1. Exportar em `.ftex`, o formato de textura do jogo.
2. Gerar a pasta do Kit Server com o `kitpics.py` do Mod Studio.
3. Visualização em 3D.

## Posições dos logos

O escudo, a marca do fornecedor e o patrocínio ficam onde o FL27 costuma colocá-los. As posições foram medidas em 71 uniformes de cor lisa do `dt34.cpk` da instalação do usuário (03/12/2026). Para cada uniforme foi marcado onde a textura difere da cor do corpo, e a média dessas marcas mostra cada logo:

| Logo | Centro na textura | Tamanho máximo |
| --- | --- | --- |
| Escudo (peito esquerdo) | (1147, 1145) | 100 |
| Marca (peito direito) | (902, 1150) | 80 |
| Patrocínio | (1027, 1282) | 380 × 140 |
| Escudo no calção (perna esquerda) | (131, 1648) | 62, deitado |
| Marca no calção (perna direita) | (1929, 1659) | 62, deitada |

As constantes estão no início de `server.py`. O escudo do kitmaker do Mod Studio fica em (1178, 1180), 40 px mais para fora e mais para baixo. O editor usa as posições medidas.

## Textura base

**Importar textura (.ftex ou .png)** abre um uniforme do jogo, como o `u<id>p1.ftex` de uma pasta do Kit Server ou extraído do FL27. A textura aparece em 3D e na vista da textura, e os logos podem ser colocados por cima. Enquanto houver uma textura base, as cores e os desenhos ficam desativados. **Voltar ao desenho** retorna ao modo normal. O `.ftex` é lido no servidor com o `kitpics.ftex_image` do Mod Studio.

## Levar para o jogo

**Baixar para o Kit Server (.zip)** gera a pasta do clube no formato do Kit Server, usando o id do clube no jogo e o uniforme escolhido (p1, p2, p3 ou g1): `<id>/<uniforme>/u<id><uniforme>.ftex`, números e nomes próprios do Mod Studio (`_back`, `_leg`, `_name`), `config.txt` e `order.ini`. O pacote é montado com o `kitpics.make_kit` do Mod Studio. Para usar, extraia a pasta do clube dentro da pasta de uniformes do Kit Server.

Verificado: o `.ftex` gerado volta a ser lido como imagem de 2048 × 2048 com as cores certas. Ainda não foi testado no jogo.

## Vista 3D

O botão **3D (prévia)** mostra a textura aplicada ao modelo de uniforme do próprio FL27: camisa (`shirt_out`), mangas curtas (`sleeve_short_001`), gola redonda (`collar_001`) e calção (`cloth/pants_001`). Esses modelos vêm do `dt35_g4.cpk` da pasta `Data` do jogo. São arquivos do jogo e não estão no repositório. Cada pessoa extrai do próprio FL27:

```bash
python3 kit-editor/tools/extrair_modelos.py "C:\caminho\do\FL27\Data"
```

O script grava `kit-editor/static/models/uniforme.json` e as 153 golas do jogo em `static/models/golas/` (`collar_001` a `collar_138` e `collar_901` a `collar_915`). O `.gitignore` mantém essa pasta fora do Git. Sem esse arquivo, a vista 3D usa uma malha aproximada gerada em `static/kit3d.js`.

- `tools/cpk.py` lê o índice do CPK e extrai os arquivos.
- `tools/fmdl.py` lê posições, normais, coordenadas de textura e triângulos dos `.fmdl`. Foi escrito a partir da estrutura observada nos arquivos do jogo.
- A cena usa three.js 0.187.0 (licença MIT, em `static/vendor/three/`).

Verificado com texturas reais do jogo e com kits do editor: frente, costas, mangas, gola e calção caem no lugar. A escolha "Em V" muda só as vistas planas. No 3D vale a gola do jogo escolhida no cartão **Gola**.

## Gola e meião

- **Gola do jogo**: as setas percorrem as 153 golas extraídas do `dt35_g4.cpk`, e o 3D troca o modelo na hora. O número escolhido vai para o `config.txt` exportado como `Collar=N`.
- **Meião** e **Faixa do meião**: cores do meião e da faixa do topo, nas vistas planas e no 3D. O 3D desenha o meião com faixa e pé, porque o FL27 não traz um modelo nem uma textura de meião no `dt34` ou no `dt35`. A cor do meião vai para o `config.txt` como `SocksColor`, e a do calção como `ShortsColor`.
- A faixa do meião é só da prévia. O `config.txt` do jogo tem uma única cor de meião, e não foi verificado se o FL27 aceita uma segunda cor.

Verificado: o `config.txt` exportado com a gola 57 e calção e meião pretos traz `Collar=57`, `ShortsColor=#101010` e `SocksColor=#101010`. Ainda não foi testado no jogo.

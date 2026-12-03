# Editor de uniformes

Editor de uniformes do spfl-mods. Faz parte do FL Mod Studio deste repositório, como a seção **6. Kit editor** (Editor de uniformes), e também abre sozinho no navegador. Funciona sem internet. A interface e a ilustração do uniforme são próprias deste repositório. Os desenhos e a textura vêm da biblioteca do FL Mod Studio (`kitpatterns.py`, `kitmaker.py` e `kitpics.py`).

O código fica em `vendor/fl-mod-studio/tools/kiteditor/`:

| Arquivo | O que faz |
| --- | --- |
| `server.py` | Servidor local da interface: desenhos, textura, `.ftex`, Kit Server e instalação no jogo |
| `static/` | A interface: `index.html`, `app.js`, `kit3d.js`, `style.css` e o three.js |
| `window.py` | A janela do editor no Mod Studio (QtWebEngine), num processo próprio |
| `modelos.py` | Extrai os modelos 3D do `dt35_g4.cpk` do jogo |
| `cpkfile.py`, `fmdl.py` | Leitores mínimos de CPK e de `.fmdl` |

A página do Mod Studio é `modstudio/pages/kiteditor.py`. As mudanças no Mod Studio estão em [`CHANGES-spfl-mods.md`](../vendor/fl-mod-studio/CHANGES-spfl-mods.md).

## No FL Mod Studio

1. Abra o Mod Studio pelo código (`python3 vendor/fl-mod-studio/tools/modstudio_main.py`) ou pelo executável gerado deste repositório.
2. Escolha a pasta do FL27 em **5. Settings**, se ainda não escolheu.
3. Abra **6. Kit editor** e clique em **Abrir o editor de uniformes**. O editor abre numa janela própria. A página **Kits** também tem um botão **Kit editor**.
4. Na primeira vez, o Mod Studio lê sozinho os modelos 3D do `Data\dt35_g4.cpk` do jogo e guarda em `%APPDATA%\FL26ModStudio\kiteditor-models`. O botão **Ler modelos 3D do jogo** lê de novo.
5. Em **Levar para o jogo**, digite o nome do clube e escolha na lista, escolha o uniforme (p1, p2, p3 ou g1) e clique em **Instalar no jogo**.

**Instalar no jogo** grava o uniforme na biblioteca do Kit Server, em `SiderAddons\content\kit-server\Kit editor\<id> <clube>\`, acrescenta o uniforme ao `order.ini` (ou ao `gk_order.ini`, no caso do goleiro) e acrescenta ao `map.txt` uma linha do clube para essa pasta, com o comentário `spfl-mods kit editor`. Se o clube já usava outra pasta, ela é copiada antes, e os outros uniformes do clube continuam. A linha antiga fica no `map.txt`, desligada com `#`, e a pasta antiga não é apagada. Os números e nomes vêm de um uniforme da biblioteca, como no **Import kits** da página Kits. Se a biblioteca não tiver nenhum, o Mod Studio desenha os próprios.

Para desfazer, na página **Kits** do Mod Studio, apague a linha marcada `spfl-mods kit editor`, religue a linha antiga do clube e clique em **Save**. Depois, apague a pasta `Kit editor\<id> <clube>`.

A janela do editor roda num processo separado porque o PySide6 6.12 fecha o programa com uma falha de segmentação quando a visualização web do QtWebEngine fica dentro da janela principal do Mod Studio. O Mod Studio observa os eventos da janela com um filtro em Python, e foi esse filtro que causou a falha nos testes. Sem o QtWebEngine, o editor abre no navegador.

## Sem o Mod Studio

Requisitos: Python 3.11 ou mais recente e o Pillow.

```bash
pip install Pillow
```

```bash
python3 kit-editor/server.py
```

Abra http://127.0.0.1:8765 no navegador. O servidor só aceita conexões do próprio computador. Sem o Mod Studio não há lista de clubes nem **Instalar no jogo**: o uniforme sai como zip para o Kit Server.

Os modelos 3D do editor solto ficam em `kit-editor/models/`:

```bash
python3 kit-editor/tools/extrair_modelos.py "C:\caminho\do\FL27"
```

## O que faz

- 137 desenhos em 23 famílias: listras, listras horizontais, faixa diagonal, metades, chevron, xadrez, degradê e outros.
- Cores do corpo, secundária, detalhes, calção, meião e faixa do meião.
- As 153 golas do jogo, na vista 3D e no `config.txt` exportado.
- Escudo, marca do fornecedor e patrocínio, enviados como imagem PNG.
- Importação de uma textura do jogo (`.ftex` ou `.png`) para pôr logos por cima.
- Vista **Frente e costas**: uma folha em vetor (`static/sheet.js`) com a camisa de frente e de costas, o calção de frente e de costas, os meiões e o escudo, com nome e número de prévia. O contorno vem do desenho base do usuário, `static/base2d.svg` (vetor feito no CorelDRAW), lido pela página ao abrir; as costas saem do mesmo desenho.

  O arquivo traz as costas à esquerda e a frente à direita, cada lado com camisa, calção e meiões; a frente é a cópia das costas deslocada para a direita. Os textos do arquivo ("Costas", "Frente") viram os títulos das vistas. Para trocar o desenho, substitua `static/base2d.svg` por outro com os caminhos (`<path>`) na mesma ordem (F = frente, C = costas):

  | # | Parte |
  |---|---|
  | 0 F, 1 C | avesso da barra de trás |
  | 2 C | camisa das costas, com as mangas |
  | 3 F | avesso da nuca visto pelo decote; a borda de cima dele vira a gola das costas |
  | 4 F | gola |
  | 5 F | camisa da frente, com as mangas |
  | 6 F, 7 C | calção |
  | 8 F, 9 C / 10 F, 11 C | boca da manga esquerda / direita |
  | 12 F, 13 C / 14 F, 15 C | boca da perna esquerda / direita |
  | 16 F, 17 C | cós de trás |
  | 18 F, 19 C / 20 F, 21 C | meião esquerdo: perna / faixa |
  | 22 F, 23 C / 24 F, 25 C | meião direito: faixa / perna |

  As posições de logos, costura das mangas e punhos em `sheet.js` estão nas unidades das costas desse desenho (viewBox `0 0 47240 22495`); um desenho com outras proporções pede ajuste dessas constantes.
- Vistas **3D** (o modelo do jogo, que gira) e **Textura do jogo**.
- Exportação da textura de 2048 × 2048 em PNG, da pasta do Kit Server em zip e, no Mod Studio, instalação direta no jogo.

O trabalho fica salvo no navegador ou na janela do editor.

## O que foi verificado

- Sem logos, a textura exportada é idêntica, pixel a pixel, à do `kitmaker.draw` do Mod Studio.
- O `.ftex` exportado tem o mesmo formato do jogo (FTEX 2.03, DXT5, 2048 × 2048), com um mipmap. Os uniformes do `dt34` têm 12 mipmaps.
- `vendor/fl-mod-studio/tools/test_kit_editor.py`, 20 verificações. Ele abre o Mod Studio completo numa pasta de jogo falsa, liga o servidor pela página e instala uniformes p1, p2 e g1 de um clube com linha no `map.txt`, de um clube sem linha e de um clube que usava outra pasta. Também confere o `order.ini`, o `gk_order.ini`, o `config.txt`, o `map.txt` (linha nova e linha antiga desligada) e o zip.
- A janela do editor, aberta pela página do Mod Studio, foi conferida por captura de tela, com o Xvfb no Linux.

## Ainda não verificado no jogo

- Nenhum uniforme exportado ou instalado foi testado no FL27.
- A gola em V aparece só nas vistas planas. No jogo, a gola depende do número `Collar=` do `config.txt`.
- A faixa do meião é só da prévia.
- A janela do editor e o QtWebEngine não foram testados no Windows nem no executável.

## Posições dos logos

O escudo, a marca do fornecedor e o patrocínio ficam onde o FL27 costuma colocá-los. As posições foram medidas em 71 uniformes de cor lisa do `dt34.cpk` da instalação do usuário (03/12/2026). Para cada uniforme foi marcado onde a textura difere da cor do corpo, e a média dessas marcas mostra cada logo:

| Logo | Centro na textura | Tamanho máximo |
| --- | --- | --- |
| Escudo (peito esquerdo) | (1147, 1145) | 100 |
| Marca (peito direito) | (902, 1150) | 80 |
| Patrocínio | (1027, 1282) | 380 × 140 |
| Escudo no calção (perna esquerda) | (131, 1648) | 62, deitado |
| Marca no calção (perna direita) | (1929, 1659) | 62, deitada |

As constantes estão no início de `kiteditor/server.py`. O escudo do kitmaker do Mod Studio fica em (1178, 1180), 40 px mais para fora e mais para baixo. O editor usa as posições medidas.

## Textura base

**Importar textura (.ftex ou .png)** abre um uniforme do jogo, como o `u<id>p1.ftex` de uma pasta do Kit Server ou extraído do FL27. A textura aparece em 3D e na vista da textura, e os logos podem ser colocados por cima. Enquanto houver uma textura base, as cores e os desenhos ficam desativados. **Voltar ao desenho** retorna ao modo normal. O `.ftex` é lido no servidor com o `kitpics.ftex_image` do Mod Studio.

## Levar para o jogo

**Instalar no jogo**, no Mod Studio, está descrito acima. **Baixar para o Kit Server (.zip)** gera a pasta do clube no formato do Kit Server, usando o id do clube no jogo e o uniforme escolhido (p1, p2, p3 ou g1): `<id>/<uniforme>/u<id><uniforme>.ftex`, números e nomes próprios do Mod Studio (`_back`, `_leg`, `_name`), `config.txt` e `order.ini`. O pacote é montado com o `kitpics.make_kit` do Mod Studio. Para usar, extraia a pasta do clube dentro da pasta de uniformes do Kit Server.

Verificado: o `.ftex` gerado volta a ser lido como imagem de 2048 × 2048 com as cores certas. Ainda não foi testado no jogo.

## Vista 3D

O botão **3D (prévia)** mostra a textura aplicada ao modelo de uniforme do próprio FL27: camisa (`shirt_out`), mangas curtas (`sleeve_short_001`), gola (`collar_NNN`) e calção (`cloth/pants_001`). Esses modelos vêm do `dt35_g4.cpk` da pasta `Data` do jogo. São arquivos do jogo e não estão no repositório. O Mod Studio extrai sozinho, e o editor solto usa o `extrair_modelos.py`. Sem eles, a vista 3D usa uma malha aproximada gerada em `static/kit3d.js`.

- `cpkfile.py` lê o índice do CPK e extrai os arquivos.
- `fmdl.py` lê posições, normais, coordenadas de textura e triângulos dos `.fmdl`. Foi escrito a partir da estrutura observada nos arquivos do jogo.
- A cena usa three.js 0.187.0 (licença MIT, em `static/vendor/three/`).

Verificado com texturas reais do jogo e com kits do editor: frente, costas, mangas, gola e calção caem no lugar. A escolha "Em V" muda só as vistas planas. No 3D vale a gola do jogo escolhida no cartão **Gola**.

## Gola e meião

- **Gola do jogo**: as setas percorrem as 153 golas extraídas do `dt35_g4.cpk`, e o 3D troca o modelo na hora. O número escolhido vai para o `config.txt` exportado como `Collar=N`.
- **Meião** e **Faixa do meião**: cores do meião e da faixa do topo, nas vistas planas e no 3D. O 3D desenha o meião com faixa e pé, porque o FL27 não traz um modelo nem uma textura de meião no `dt34` ou no `dt35`. A cor do meião vai para o `config.txt` como `SocksColor`, e a do calção como `ShortsColor`.
- A faixa do meião é só da prévia. O `config.txt` do jogo tem uma única cor de meião, e não foi verificado se o FL27 aceita uma segunda cor.

Verificado: o `config.txt` exportado com a gola 57 e calção e meião pretos traz `Collar=57`, `ShortsColor=#101010` e `SocksColor=#101010`. Ainda não foi testado no jogo.

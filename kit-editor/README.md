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

## Vista 3D (prévia)

O botão **3D (prévia)** mostra a textura do jogo aplicada a uma malha de camisa e calção gerada em
`static/kit3d.js`, com three.js 0.187.0 (licença MIT, em `static/vendor/three/`). A integração
funciona: girar, aproximar, iluminação, tecido e textura atualizada a cada mudança. A malha é
provisória e ainda não tem aparência realista. O próximo passo é trocá-la pelo modelo de uniforme
extraído da instalação do FL27 do usuário. Esse modelo é arquivo do jogo e fica fora do repositório.

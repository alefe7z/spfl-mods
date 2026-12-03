# FL Mod Studio para Linux: o que mudou

Esta é uma versão não oficial do FL Mod Studio, feita a partir do código da release
`modstudio-0.4.1` de [Matozanato/FootballLife-new-leagues](https://github.com/Matozanato/FootballLife-new-leagues).
FL Mod Studio: Copyright (c) 2026 Matozanato and the FL Mod Studio team. A licença está em
`LICENSE.txt` e as partes sob MIT em `LICENSE-MIT.txt`. O programa é gratuito e não pode ser vendido.

As alterações no código estão em `CHANGES-spfl-mods.md`: uma mensagem clara para um `FL_2027.exe` vazio ou danificado, e os comandos `unpack` e `export` na linha de comando. As outras diferenças em relação à release do Windows são:

- O programa foi congelado com o PyInstaller para Linux x86-64, e não para Windows.
- O ponto de entrada é `modstudio_linux.py`, que:
  - abre arquivos e pastas com `xdg-open`, no lugar de `os.startfile`, que só existe no Windows;
  - faz o botão de atualização abrir a página de releases, em vez de instalar a release do
    Windows por cima desta.
- O pacote de módulos (`pack/`) e os guias `README*.html` são os da release oficial do
  Windows, sem alterações. Os módulos rodam dentro do jogo (Windows, Proton ou Wine).

Mande problemas desta versão para o repositório `alefe7z/spfl-mods`, e não para o projeto oficial.

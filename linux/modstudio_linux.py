"""Inicializador do FL Mod Studio para Linux.

Roda o programa original (vendor/fl-mod-studio/tools/modstudio_main.py) sem alterar o código
dele, com dois ajustes que só valem fora do Windows:

1. os.startfile, que só existe no Windows, passa a abrir arquivos e pastas com xdg-open.
2. A atualização automática não instala a release do Windows por cima desta versão: o botão
   abre a página de releases, como acontece quando o programa roda pelo código-fonte.

Iniciar o jogo pelo Mod Studio também passa pelo xdg-open. No Linux, abra o FL27 pelo Steam
(Proton) ou pelo Wine.
"""
import os
import runpy
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.join(HERE, os.pardir, "vendor", "fl-mod-studio", "tools")


def _startfile(path, operation=None):
    subprocess.Popen(["xdg-open", os.fspath(path)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
    if os.name != "nt" and not hasattr(os, "startfile"):
        os.startfile = _startfile
    if not getattr(sys, "frozen", False) and os.path.isdir(TOOLS):
        sys.path.insert(0, os.path.abspath(TOOLS))
    from modstudio import updater
    updater.frozen = lambda: False
    runpy.run_module("modstudio_main", run_name="__main__", alter_sys=True)


if __name__ == "__main__":
    import multiprocessing
    multiprocessing.freeze_support()
    main()

"""Abre o editor de uniformes sem o Mod Studio, no navegador.

    python3 kit-editor/server.py [--port 8765]

O editor faz parte do FL Mod Studio deste repositório (vendor/fl-mod-studio/tools/kiteditor/).
Aqui ele roda sozinho: os modelos 3D ficam em kit-editor/models/ (tools/extrair_modelos.py).
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, os.pardir, "vendor", "fl-mod-studio", "tools"))

from kiteditor import server  # noqa: E402

if __name__ == "__main__":
    argv = sys.argv[1:]
    if "--models" not in argv:
        argv += ["--models", os.path.join(HERE, "models")]
    server.main(argv)

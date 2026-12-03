"""Extrai do FL27 os modelos 3D do uniforme para o editor solto (kit-editor/server.py).

    python3 kit-editor/tools/extrair_modelos.py <pasta do FL27, pasta Data ou dt35_g4.cpk>

Grava em kit-editor/models/, que o .gitignore mantém fora do repositório. No Mod Studio a
extração é feita sozinha. O código fica em vendor/fl-mod-studio/tools/kiteditor/modelos.py.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, os.pardir, os.pardir, "vendor", "fl-mod-studio", "tools"))

from kiteditor import modelos  # noqa: E402

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    sys.exit(modelos.main([sys.argv[1], os.path.join(HERE, os.pardir, "models")]))

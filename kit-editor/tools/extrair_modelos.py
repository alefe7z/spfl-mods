"""Extrai do FL27 do usuário o modelo 3D do uniforme para a vista 3D do editor.

    python3 kit-editor/tools/extrair_modelos.py <pasta Data do jogo ou dt35_g4.cpk>

Lê do dt35_g4.cpk a camisa (shirt_out), as mangas curtas, a gola redonda e o calção e grava
kit-editor/static/models/uniforme.json; as 153 golas do jogo vão para models/golas/<número>.json
(o número é o Collar= do config.txt do Kit Server). O arquivo é do jogo: fica só no seu computador e o
.gitignore o mantém fora do repositório. Sem ele, a vista 3D usa a malha aproximada.
"""
import json
import os
import re
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cpk  # noqa: E402
import fmdl  # noqa: E402

OUT = os.path.join(HERE, os.pardir, "static", "models", "uniforme.json")
U = "Asset/model/character/uniform/"
# parte: (arquivo no CPK, malhas usadas ou None para todas)
PARTS = {
    "camisa": (U + "nocloth/#Win/shirt_out.fmdl", None),
    "mangas": (U + "nocloth/#Win/sleeve_short_001.fmdl", None),
    "gola": (U + "nocloth/#Win/collar_001.fmdl", None),
    "calcao": (U + "cloth/#Win/pants_001.fmdl", [1, 2]),
}


def find_cpk(path):
    if os.path.isdir(path):
        path = os.path.join(path, "dt35_g4.cpk")
    if not os.path.isfile(path):
        raise SystemExit("não achei %s: indique a pasta Data do FL27 ou o dt35_g4.cpk" % path)
    return path


def mesh_json(m):
    uv = m["uvs"]
    return {
        "positions": [round(v, 4) for v in m["positions"]],
        "normals": [round(v, 3) for v in m["normals"]],
        # o .fmdl conta v de cima para baixo; o three.js, de baixo para cima
        "uvs": [round(v, 4) if k % 2 == 0 else round(1 - v, 4) for k, v in enumerate(uv)],
        "indices": m["indices"],
    }


def main(argv):
    if not argv:
        print(__doc__)
        return 1
    pack = cpk.Cpk(find_cpk(argv[0]))
    out = {"fonte": os.path.basename(find_cpk(argv[0])), "partes": {}}
    with tempfile.TemporaryDirectory() as tmp:
        for name, (path, keep) in PARTS.items():
            f = os.path.join(tmp, name + ".fmdl")
            with open(f, "wb") as fh:
                fh.write(pack.read(path))
            meshes = fmdl.read(f)
            out["partes"][name] = [mesh_json(m) for k, m in enumerate(meshes) if keep is None or k in keep]
        golas = sorted(n for n in pack.files if re.match(re.escape(U) + r"nocloth/#Win/collar_\d+\.fmdl$", n))
        gdir = os.path.join(os.path.dirname(OUT), "golas")
        os.makedirs(gdir, exist_ok=True)
        nums = []
        for n in golas:
            num = int(re.search(r"collar_(\d+)", n).group(1))
            f = os.path.join(tmp, "gola.fmdl")
            with open(f, "wb") as fh:
                fh.write(pack.read(n))
            with open(os.path.join(gdir, "%d.json" % num), "w") as fh:
                json.dump([mesh_json(m) for m in fmdl.read(f)], fh, separators=(",", ":"))
            nums.append(num)
        with open(os.path.join(gdir, "index.json"), "w") as fh:
            json.dump(nums, fh)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as fh:
        json.dump(out, fh, separators=(",", ":"))
    n = sum(len(m["indices"]) // 3 for ms in out["partes"].values() for m in ms)
    print("gravado %s: %d partes, %d triângulos; %d golas" % (os.path.normpath(OUT), len(out["partes"]), n, len(nums)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

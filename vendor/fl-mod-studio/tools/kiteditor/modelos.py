"""Extrai do FL27 do usuário o modelo 3D do uniforme para a vista 3D do editor de uniformes.

    python3 -m kiteditor.modelos <pasta Data do jogo ou dt35_g4.cpk> [pasta de saída]

Lê do dt35_g4.cpk a camisa (shirt_out), as mangas curtas, a gola redonda e o calção e grava
<saída>/uniforme.json; as 153 golas do jogo vão para <saída>/golas/<número>.json (o número é o
Collar= do config.txt do Kit Server). Os arquivos são do jogo: ficam só no computador de quem
extraiu. Sem eles, a vista 3D usa a malha aproximada. No Mod Studio a extração é feita sozinha,
a partir da pasta do jogo escolhida em Configurações.
"""
import json
import os
import re
import sys
import tempfile

try:
    from . import cpkfile as cpk, fmdl
except ImportError:                     # rodado como script solto
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import cpkfile as cpk  # noqa: E402
    import fmdl  # noqa: E402

U = "Asset/model/character/uniform/"
# parte: (arquivo no CPK, malhas usadas ou None para todas)
PARTS = {
    "camisa": (U + "nocloth/#Win/shirt_out.fmdl", None),
    "mangas": (U + "nocloth/#Win/sleeve_short_001.fmdl", None),
    "gola": (U + "nocloth/#Win/collar_001.fmdl", None),
    "calcao": (U + "cloth/#Win/pants_001.fmdl", [1, 2]),
}


def find_cpk(path):
    """o dt35_g4.cpk de `path`: o próprio arquivo, a pasta Data ou a pasta do jogo; None se não houver"""
    for p in (path, os.path.join(path, "dt35_g4.cpk"), os.path.join(path, "Data", "dt35_g4.cpk")):
        if os.path.isfile(p):
            return p
    return None


def ready(out_dir):
    """os modelos já extraídos em out_dir"""
    return (os.path.isfile(os.path.join(out_dir, "uniforme.json"))
            and os.path.isfile(os.path.join(out_dir, "golas", "index.json")))


def mesh_json(m):
    uv = m["uvs"]
    return {
        "positions": [round(v, 4) for v in m["positions"]],
        "normals": [round(v, 3) for v in m["normals"]],
        # o .fmdl conta v de cima para baixo; o three.js, de baixo para cima
        "uvs": [round(v, 4) if k % 2 == 0 else round(1 - v, 4) for k, v in enumerate(uv)],
        "indices": m["indices"],
    }


def extract(src, out_dir):
    """extrai de `src` (dt35_g4.cpk, pasta Data ou pasta do jogo) para out_dir; -> resumo"""
    path = find_cpk(src)
    if not path:
        raise FileNotFoundError("não achei o dt35_g4.cpk em %s: indique a pasta do FL27, a pasta Data "
                                "ou o próprio arquivo" % src)
    pack = cpk.Cpk(path)
    out = {"fonte": os.path.basename(path), "partes": {}}
    gdir = os.path.join(out_dir, "golas")
    os.makedirs(gdir, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name, (part, keep) in PARTS.items():
            f = os.path.join(tmp, name + ".fmdl")
            with open(f, "wb") as fh:
                fh.write(pack.read(part))
            meshes = fmdl.read(f)
            out["partes"][name] = [mesh_json(m) for k, m in enumerate(meshes) if keep is None or k in keep]
        golas = sorted(n for n in pack.files if re.match(re.escape(U) + r"nocloth/#Win/collar_\d+\.fmdl$", n))
        nums = []
        for n in golas:
            num = int(re.search(r"collar_(\d+)", n).group(1))
            f = os.path.join(tmp, "gola.fmdl")
            with open(f, "wb") as fh:
                fh.write(pack.read(n))
            with open(os.path.join(gdir, "%d.json" % num), "w") as fh:
                json.dump([mesh_json(m) for m in fmdl.read(f)], fh, separators=(",", ":"))
            nums.append(num)
    with open(os.path.join(out_dir, "uniforme.json"), "w") as fh:
        json.dump(out, fh, separators=(",", ":"))
    # o índice por último: ready() só vale com tudo gravado
    with open(os.path.join(gdir, "index.json"), "w") as fh:
        json.dump(nums, fh)
    n = sum(len(m["indices"]) // 3 for ms in out["partes"].values() for m in ms)
    return "%d partes, %d triângulos; %d golas" % (len(out["partes"]), n, len(nums))


def main(argv):
    if not argv:
        print(__doc__)
        return 1
    out_dir = argv[1] if len(argv) > 1 else os.path.join(os.getcwd(), "models")
    try:
        said = extract(argv[0], out_dir)
    except (OSError, ValueError) as e:
        print(e)
        return 1
    print("gravado em %s: %s" % (os.path.normpath(out_dir), said))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

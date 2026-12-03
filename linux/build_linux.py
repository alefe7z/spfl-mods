"""Gera a versão Linux do FL Mod Studio.

    python3 linux/build_linux.py --zip FL26ModStudio-0.4.1.zip

Congela o código de vendor/fl-mod-studio/tools com o PyInstaller, do mesmo jeito que o
mszip.py do projeto gera o executável do Windows, mas com linux/modstudio_linux.py como
ponto de entrada. Do zip oficial do Windows vêm o pacote de módulos (pack/), que é o
testado no jogo, e os guias README*.html. Sem --zip, o zip é baixado da release oficial.

Saída: dist/FLModStudio/ e dist/FLModStudio-<versão>-linux-x86_64.tar.gz.
Requisitos: Python 3.11+, pip install PySide6 Pillow capstone py7zr pyinstaller.
"""
import argparse
import hashlib
import os
import shutil
import subprocess
import sys
import tarfile
import urllib.request
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), os.pardir))
VENDOR = os.path.join(ROOT, "vendor", "fl-mod-studio")
TOOLS = os.path.join(VENDOR, "tools")
LAUNCHER = os.path.join(ROOT, "linux", "modstudio_linux.py")
DIST = os.path.join(ROOT, "dist")
WORK = os.path.join(ROOT, "build", "linux")
NAME = "FLModStudio"

# md5 dos zips oficiais conferidos (o da 0.4.1 é o publicado no guia do GigaPack)
KNOWN_ZIPS = {"0.4.1": "d65f0bf516d9086fe703e92e0ca387a0"}
RELEASE_URL = ("https://github.com/Matozanato/FootballLife-new-leagues/releases/download/"
               "modstudio-{v}/FL26ModStudio-{v}.zip")


def version():
    sys.path.insert(0, TOOLS)
    from modstudio import VERSION
    return VERSION


def md5(path):
    h = hashlib.md5()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def official_zip(path, v):
    if not path:
        path = os.path.join(WORK, "FL26ModStudio-%s.zip" % v)
        if not os.path.exists(path):
            os.makedirs(WORK, exist_ok=True)
            print("baixando", RELEASE_URL.format(v=v))
            urllib.request.urlretrieve(RELEASE_URL.format(v=v), path)
    got = md5(path)
    if v in KNOWN_ZIPS and got != KNOWN_ZIPS[v]:
        raise SystemExit("o zip %s tem md5 %s, esperado %s" % (path, got, KNOWN_ZIPS[v]))
    print("zip oficial:", path, got)
    return path


def hidden_imports():
    sys.path.insert(0, TOOLS)
    import mszip                       # a lista HIDDEN do próprio projeto
    out = list(mszip.HIDDEN) + list(mszip.KITEDITOR)
    for d, _dirs, files in os.walk(os.path.join(TOOLS, "modstudio")):
        for f in files:
            if f.endswith(".py"):
                rel = os.path.relpath(os.path.join(d, f), TOOLS)[:-3].replace(os.sep, ".")
                out.append(rel[:-9] if rel.endswith(".__init__") else rel)
    return out


def freeze():
    cmd = [sys.executable, "-m", "PyInstaller", "--noconfirm", "--onedir", "--windowed",
           "--contents-directory", "_internal", "--name", NAME,
           "--distpath", DIST, "--workpath", WORK, "--specpath", WORK, "--paths", TOOLS,
           "--add-data", os.path.join(TOOLS, "lang") + ":lang",
           "--add-data", os.path.join(TOOLS, "modstudio", "assets") + ":modstudio/assets",
           "--add-data", os.path.join(TOOLS, "modstudio", "lang") + ":modstudio/lang",
           "--add-data", os.path.join(TOOLS, "kiteditor", "static") + ":kiteditor/static",
           "--hidden-import", "modstudio_main"]
    for h in hidden_imports():
        cmd += ["--hidden-import", h]
    cmd.append(LAUNCHER)
    subprocess.run(cmd, check=True)


def add_files(zpath, out):
    with zipfile.ZipFile(zpath) as z:
        for n in z.namelist():
            rel = n.split("/", 1)[1] if "/" in n else ""
            if not rel or n.endswith("/"):
                continue
            if rel.startswith("pack/") or (rel.startswith("README") and rel.endswith(".html")):
                dst = os.path.join(out, rel)
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                with z.open(n) as src, open(dst, "wb") as f:
                    shutil.copyfileobj(src, f)
    for f in ("LICENSE", "LICENSE-MIT"):
        shutil.copy2(os.path.join(VENDOR, f), os.path.join(out, f + ".txt"))
    shutil.copy2(os.path.join(ROOT, "linux", "NOTICE.md"), os.path.join(out, "NOTICE.md"))
    shutil.copy2(os.path.join(VENDOR, "CHANGES-spfl-mods.md"), os.path.join(out, "CHANGES-spfl-mods.md"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--zip", help="FL26ModStudio-<versão>.zip oficial (pack/ e guias)")
    a = ap.parse_args()
    v = version()
    zpath = official_zip(a.zip, v)
    freeze()
    out = os.path.join(DIST, NAME)
    add_files(zpath, out)
    tgz = os.path.join(DIST, "%s-%s-linux-x86_64.tar.gz" % (NAME, v))
    with tarfile.open(tgz, "w:gz") as t:
        t.add(out, arcname=NAME)
    print("pronto:", tgz, md5(tgz))


if __name__ == "__main__":
    main()

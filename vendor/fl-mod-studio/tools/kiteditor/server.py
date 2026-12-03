"""Editor de uniformes do spfl-mods: servidor local da interface (static/).

    python3 -m kiteditor.server [--port 8765] [--models <pasta>]     (dentro de tools/)

Abre em http://127.0.0.1:8765. No FL Mod Studio, a página Editor de uniformes
(modstudio/pages/kiteditor.py) liga este servidor numa porta livre com start() e mostra a
interface dentro da janela. Os desenhos e a textura do uniforme vêm da biblioteca do próprio
Mod Studio (kitpatterns.py, kitmaker.py e kitpics.py): é a mesma textura de 2048 x 2048 que
o Mod Studio gera para o jogo.

Rotas:
  GET  /api/patterns                lista de desenhos: nome, família, descrição e qual cor
                                    usam mangas, short, gola e punhos
  GET  /api/panel.png?kit=..&w=..   o corpo da camisa visto de frente (ou &view=back)
  GET  /api/suite                   {"suite": dentro do Mod Studio, "install": pode instalar,
                                    "models": modelos 3D extraídos, "game": pasta do jogo}
  GET  /api/clubs                   [[id, nome], ...] dos clubes do jogo e do mundo aberto
  GET  /models/...                  os modelos 3D extraídos do jogo (modelos.py)
  POST /api/texture.png             {"kit", "crest", "sponsor", "brand", "base"} -> textura
                                    2048 x 2048 em PNG; os logos são imagens em data URL
                                    (opcionais); "base", uma textura importada no lugar do desenho
  POST /api/ftex.png                o corpo é um .ftex de uniforme -> a mesma imagem em PNG
  POST /api/kitserver.zip           {"kit", logos, "base", "team", "var"} -> zip com a pasta do
                                    Kit Server do clube (u<team><var>.ftex, números, config.txt)
  POST /api/install                 o mesmo pedido -> o uniforme instalado no Kit Server do jogo
                                    (só no Mod Studio) -> {"ok", "msg"}
"""
import base64
import functools
import io
import json
import os
import re
import struct
import sys
import tempfile
import threading
import zipfile
import zlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
if TOOLS not in sys.path:
    sys.path.insert(0, TOOLS)

from PIL import Image  # noqa: E402

import kitmaker  # noqa: E402
import kitpics  # noqa: E402
import kitpatterns as K  # noqa: E402

STATIC = os.path.join(HERE, "static")
# onde ficam os modelos 3D extraídos do jogo (modelos.py); start() ou --models trocam
MODELS = os.path.join(os.getcwd(), "models")
# o que o Mod Studio oferece ao editor (pages/kiteditor.py): "info" -> dict, "clubs" -> lista,
# "install"(pasta do clube, id, uniforme, nome) -> mensagem. Vazio no servidor solto.
HOOKS = {}
HEX = re.compile(r"^#[0-9a-fA-F]{6}$")

# Onde os logos ficam na textura, em pixels: centro e maior lado. Medido em 71 uniformes de
# cor lisa do próprio FL27 (dt34.cpk do usuário, 03/12/2026): a média de onde cada uniforme
# difere da cor do corpo marca o escudo, a marca do fornecedor e o patrocínio.
CREST_AT, CREST_SIZE = (1147, 1145), 100           # peito esquerdo de quem veste
BRAND_AT, BRAND_SIZE = (902, 1150), 80             # peito direito
SPONSOR_AT, SPONSOR_BOX = (1027, 1282), (380, 140)  # no meio do peito, abaixo dos dois
# no calção: escudo na perna esquerda, marca na direita; o cós fica para o lado do corpo, então
# o logo vai deitado com o topo apontando para o cós
SHORTS_CREST_AT, SHORTS_BRAND_AT, SHORTS_SIZE = (131, 1648), (1929, 1659), 62

FAMILY_NAMES = {
    "plain": "Liso", "stripes": "Listras", "pinstripes": "Listras finas", "centre": "Faixa central",
    "hoops": "Listras horizontais", "bands": "Faixas", "halves": "Metades",
    "halves-level": "Metades horizontais", "thirds": "Terços", "quarters": "Quartos", "sash": "Faixa diagonal",
    "diagonal": "Diagonais", "chevron": "Chevron", "checks": "Xadrez", "diamonds": "Losangos",
    "dots": "Bolinhas", "stars": "Estrelas", "waves": "Ondas", "cross": "Cruz", "fade": "Degradê",
    "panels": "Painéis", "shoulders": "Ombros", "sleeves": "Mangas",
}


def kit_words(q):
    """o kit em palavras (pattern body second trim [shorts]) checado, ou None"""
    p = (q or "").split()
    if len(p) < 4 or not K.known(p[0]) or not all(HEX.match(c) for c in p[1:5]):
        return None
    return " ".join(p[:5])


@functools.lru_cache(maxsize=512)
def panel_png(kit, width, view):
    pat, body, second, trim, _sh = K.parse(kit)
    front = K.panel(pat, body, second, trim).crop((0, K.VIEW_ROWS[0], K.PW, K.VIEW_ROWS[1]))
    if view == "back":
        front = front.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    if width and width < K.PW:
        front = front.resize((width, round(front.height * width / K.PW)), Image.LANCZOS)
    buf = io.BytesIO()
    front.save(buf, "PNG", optimize=width is not None and width <= 200)
    return buf.getvalue()


def patterns():
    out = []
    for p in K.LIBRARY:
        out.append({"name": p.name, "desc": p.desc, "family": p.family,
                    "family_name": FAMILY_NAMES.get(p.family, p.family),
                    "sleeves": p.sleeves, "shorts": p.shorts, "collar": p.collar, "cuffs": p.cuffs})
    return {"patterns": out, "palette": list(K.PALETTE)}


def data_image(url):
    m = re.match(r"^data:image/[a-z+]+;base64,(.+)$", url or "", re.S)
    if not m:
        return None
    try:
        return Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert("RGBA")
    except (OSError, ValueError):
        return None


def trimmed(img):
    box = img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    return img.crop(box) if box else img


def paste_fit(img, logo, center, box):
    lg = trimmed(logo)
    k = min(box[0] / lg.width, box[1] / lg.height)
    lg = lg.resize((max(1, round(lg.width * k)), max(1, round(lg.height * k))), Image.LANCZOS)
    img.paste(lg, (center[0] - lg.width // 2, center[1] - lg.height // 2), lg)


def fit(logo, w, h):
    lg = trimmed(logo)
    k = min(w / lg.width, h / lg.height)
    return lg.resize((max(1, round(lg.width * k)), max(1, round(lg.height * k))), Image.LANCZOS)


def paste_at(img, logo, center):
    img.paste(logo, (center[0] - logo.width // 2, center[1] - logo.height // 2), logo)


def texture_image(kit, crest=None, sponsor=None, brand=None, base=None):
    """a textura 2048 x 2048 (RGB): o desenho do kit, ou a textura importada, com os logos"""
    if base is not None:
        img = base.convert("RGB")
        if img.size != (K.N, K.N):
            img = img.resize((K.N, K.N), Image.LANCZOS)
    else:
        img = kitmaker.draw(kit)
    if crest is not None:
        paste_at(img, fit(crest, CREST_SIZE, CREST_SIZE), CREST_AT)
        paste_at(img, fit(crest, SHORTS_SIZE, SHORTS_SIZE).transpose(Image.Transpose.ROTATE_270), SHORTS_CREST_AT)
    if brand is not None:
        paste_at(img, fit(brand, BRAND_SIZE, BRAND_SIZE), BRAND_AT)
        paste_at(img, fit(brand, SHORTS_SIZE, SHORTS_SIZE).transpose(Image.Transpose.ROTATE_90), SHORTS_BRAND_AT)
    if sponsor is not None:
        paste_at(img, fit(sponsor, *SPONSOR_BOX), SPONSOR_AT)
    return img


def png(img):
    buf = io.BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()


def texture_png(kit, crest=None, sponsor=None, brand=None, base=None):
    return png(texture_image(kit, crest, sponsor, brand, base))


def ftex_png(data):
    """a imagem de um .ftex de uniforme (o primeiro mip) em PNG, ou None"""
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "kit.ftex")
        with open(path, "wb") as f:
            f.write(data)
        try:
            return png(kitpics.ftex_image(path))
        except (OSError, ValueError, struct.error, zlib.error):
            return None


VARIANTS = re.compile(r"^[pg][1-9]$")


def set_config(path, values):
    """troca no config.txt as chaves `values` (Key=valor), acrescentando as que faltarem"""
    with open(path, encoding="utf-8-sig") as f:
        lines = f.read().splitlines()
    seen = set()
    for i, line in enumerate(lines):
        m = re.match(kitpics.CONFIG_LINE, line)
        if m and m.group(2) in values:
            seen.add(m.group(2))
            lines[i] = "%s%s%s%s%s" % (m.group(1), m.group(2), m.group(3), values[m.group(2)], m.group(5) or "")
    lines += ["%s=%s" % (k, v) for k, v in values.items() if k not in seen]
    with open(path, "w", encoding="utf-8", newline="\r\n") as f:
        f.write("\n".join(lines) + "\n")


def kit_folder(img, team, var, dst, config=None, numbers=None):
    """grava em dst a pasta do Kit Server do clube `team` com o uniforme `var` (p1, p2, g1...):
    <var>/u<team><var>.ftex, números e nomes e config.txt, feitos pelo kitpics.make_kit do Mod
    Studio; config: chaves do config.txt a trocar (Collar, ShortsColor, SocksColor); numbers:
    pastas de uniformes da biblioteca que emprestam números e nomes (senão, os do Mod Studio)"""
    with tempfile.TemporaryDirectory() as tmp:
        pic = os.path.join(tmp, var + ".png")
        img.save(pic, "PNG")
        kitpics.make_kit({var: pic}, team, dst, numbers)
    if config:
        set_config(os.path.join(dst, var, "config.txt"), config)
    return dst


def kitserver_zip(img, team, var, config=None):
    """a pasta do Kit Server do clube em zip: <team>/<var>/..."""
    with tempfile.TemporaryDirectory() as tmp:
        dst = kit_folder(img, team, var, os.path.join(tmp, str(team)), config)
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
            for d, _dirs, files in os.walk(dst):
                for f in sorted(files):
                    full = os.path.join(d, f)
                    z.write(full, os.path.relpath(full, tmp))
        return buf.getvalue()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=STATIC, **kw)

    def log_message(self, fmt, *args):
        pass

    def send_bytes(self, data, ctype, cache=False):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "max-age=86400" if cache else "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if u.path == "/api/patterns":
            return self.send_bytes(json.dumps(patterns()).encode(), "application/json", cache=True)
        if u.path == "/api/suite":
            info = {"suite": bool(HOOKS), "install": "install" in HOOKS,
                    "models": os.path.isfile(os.path.join(MODELS, "uniforme.json"))}
            if "info" in HOOKS:
                info.update(HOOKS["info"]())
            return self.send_json(info)
        if u.path == "/api/clubs":
            return self.send_json(HOOKS["clubs"]() if "clubs" in HOOKS else [])
        if u.path.startswith("/models/"):
            return self.send_model(u.path[len("/models/"):])
        if u.path == "/api/panel.png":
            kit = kit_words(q.get("kit"))
            if not kit:
                return self.send_error(400, "kit inválido")
            w = int(q["w"]) if q.get("w", "").isdigit() else None
            return self.send_bytes(panel_png(kit, w, q.get("view", "front")), "image/png", cache=True)
        return super().do_GET()

    def send_json(self, obj):
        return self.send_bytes(json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json")

    def send_model(self, rel):
        """um arquivo .json de MODELS, sem sair dela"""
        root = os.path.realpath(MODELS)
        path = os.path.realpath(os.path.join(root, *[p for p in rel.split("/") if p not in ("", ".", "..")]))
        if not path.startswith(root + os.sep) or not path.endswith(".json") or not os.path.isfile(path):
            return self.send_error(404)
        with open(path, "rb") as f:
            return self.send_bytes(f.read(), "application/json")

    def read_body(self, limit=40 << 20):
        n = int(self.headers.get("Content-Length", "0") or 0)
        return self.rfile.read(min(n, limit))

    def do_POST(self):
        path = urlparse(self.path).path
        if path == "/api/ftex.png":
            out = ftex_png(self.read_body())
            if out is None:
                return self.send_error(400, "não é um .ftex de uniforme que eu consiga ler")
            return self.send_bytes(out, "image/png")
        if path not in ("/api/texture.png", "/api/kitserver.zip", "/api/install"):
            return self.send_error(404)
        try:
            body = json.loads(self.read_body() or b"{}")
        except (ValueError, json.JSONDecodeError):
            return self.send_error(400, "pedido inválido")
        base = data_image(body.get("base"))
        kit = kit_words(body.get("kit"))
        if not kit and base is None:
            return self.send_error(400, "kit inválido")
        img = texture_image(kit, data_image(body.get("crest")), data_image(body.get("sponsor")),
                            data_image(body.get("brand")), base)
        if path == "/api/texture.png":
            return self.send_bytes(png(img), "image/png")
        team, var = str(body.get("team", "")), str(body.get("var", "p1"))
        if not team.isdigit() or not 0 < int(team) < 100000 or not VARIANTS.match(var):
            return self.send_error(400, "id do clube ou uniforme inválido")
        config = {}
        if str(body.get("collar", "")).isdigit():
            config["Collar"] = str(int(body["collar"]))
        for key, field in (("ShortsColor", "shortsColor"), ("SocksColor", "socksColor")):
            if HEX.match(str(body.get(field, ""))):
                config[key] = body[field].lower()
        if path == "/api/kitserver.zip":
            return self.send_bytes(kitserver_zip(img, int(team), var, config), "application/zip")
        if "install" not in HOOKS:
            return self.send_error(404, "instalar no jogo só pelo FL Mod Studio")
        try:
            msg = HOOKS["install"](lambda dst, numbers=None: kit_folder(img, int(team), var, dst, config, numbers),
                                   int(team), var, str(body.get("name", ""))[:80])
            return self.send_json({"ok": True, "msg": msg})
        except Exception as e:          # o motivo vai para a tela do editor
            return self.send_json({"ok": False, "msg": str(e) or type(e).__name__})


def start(port=0, models=None, hooks=None):
    """liga o servidor numa thread própria (port 0: uma porta livre); -> (servidor, url)"""
    global MODELS
    if models:
        MODELS = models
    if hooks is not None:
        HOOKS.clear()
        HOOKS.update(hooks)
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, name="kiteditor", daemon=True).start()
    return srv, "http://127.0.0.1:%d/" % srv.server_address[1]


def main(argv=None):
    global MODELS
    argv = sys.argv[1:] if argv is None else argv
    port = int(argv[argv.index("--port") + 1]) if "--port" in argv else 8765
    if "--models" in argv:
        MODELS = argv[argv.index("--models") + 1]
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print("Editor de uniformes em http://127.0.0.1:%d (Ctrl+C para sair)" % port)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

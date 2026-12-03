"""Editor de kits do spfl-mods: servidor local.

    python3 kit-editor/server.py [--port 8765]

Abre em http://127.0.0.1:8765. Os desenhos e a textura do uniforme vêm da biblioteca do
FL Mod Studio (vendor/fl-mod-studio/tools/kitpatterns.py e kitmaker.py). É a mesma textura
de 2048 x 2048 que o Mod Studio gera para o jogo. A interface (static/) é própria deste
repositório.

Rotas:
  GET  /api/patterns                lista de desenhos: nome, família, descrição e qual cor
                                    usam mangas, short, gola e punhos
  GET  /api/panel.png?kit=..&w=..   o corpo da camisa visto de frente (ou &view=back)
  POST /api/texture.png             {"kit", "crest", "sponsor", "brand"} -> textura 2048 x 2048
                                    em PNG; os logos são imagens em data URL (opcionais)
"""
import base64
import functools
import io
import json
import os
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.join(HERE, os.pardir, "vendor", "fl-mod-studio", "tools")
sys.path.insert(0, os.path.abspath(TOOLS))

from PIL import Image  # noqa: E402

import kitmaker  # noqa: E402
import kitpatterns as K  # noqa: E402

STATIC = os.path.join(HERE, "static")
HEX = re.compile(r"^#[0-9a-fA-F]{6}$")

# o patrocínio no peito, abaixo do escudo, na textura (centro e largura máxima, em pixels).
# A posição segue o mapa do kitmaker (ombros na linha 905, escudo em 1180, barra em 1805).
SPONSOR_CENTER = (K.CX, 1330)
SPONSOR_BOX = (430, 150)
# a marca do fornecedor no outro lado do peito, espelhando o escudo do kitmaker
BRAND_CENTER = (2 * K.CX - kitmaker.CHEST[0], kitmaker.CHEST[1])
BRAND_SIZE = 84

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


def texture_png(kit, crest=None, sponsor=None, brand=None):
    img = kitmaker.draw(kit)
    if crest is not None:
        buf = io.BytesIO()
        crest.save(buf, "PNG")
        buf.seek(0)
        kitmaker.paste_crest(img, buf)
    if sponsor is not None:
        paste_fit(img, sponsor, SPONSOR_CENTER, SPONSOR_BOX)
    if brand is not None:
        paste_fit(img, brand, BRAND_CENTER, (BRAND_SIZE, BRAND_SIZE))
    buf = io.BytesIO()
    img.save(buf, "PNG")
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
        if u.path == "/api/panel.png":
            kit = kit_words(q.get("kit"))
            if not kit:
                return self.send_error(400, "kit inválido")
            w = int(q["w"]) if q.get("w", "").isdigit() else None
            return self.send_bytes(panel_png(kit, w, q.get("view", "front")), "image/png", cache=True)
        return super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path != "/api/texture.png":
            return self.send_error(404)
        try:
            n = int(self.headers.get("Content-Length", "0"))
            body = json.loads(self.rfile.read(min(n, 20 << 20)) or b"{}")
        except (ValueError, json.JSONDecodeError):
            return self.send_error(400, "pedido inválido")
        kit = kit_words(body.get("kit"))
        if not kit:
            return self.send_error(400, "kit inválido")
        png = texture_png(kit, data_image(body.get("crest")), data_image(body.get("sponsor")),
                          data_image(body.get("brand")))
        return self.send_bytes(png, "image/png")


def main():
    port = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 8765
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print("Editor de kits em http://127.0.0.1:%d (Ctrl+C para sair)" % port)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

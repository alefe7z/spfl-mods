"""python tools/test_kit_editor.py   (spfl-mods)

The Kit editor page (modstudio/pages/kiteditor.py) and its server (kiteditor/server.py) in the
whole window (QT_QPA_PLATFORM=offscreen), a fake game folder (test_world_manage.make_game) and
APPDATA in a temp folder:
  - the bar has the Kit editor and the page starts the editor's server;
  - /api/suite says it runs inside Mod Studio and can install;
  - Install puts the kit in content\\kit-server\\Kit editor\\<id> <club>, copies the club's other
    kits from the folder its map line named, switches that line to the new folder and saves
    map.txt; a second kit of the same club goes into the same folder and order.ini; a club with
    no line gets one;
  - the zip of the standalone editor is the same club folder.
FL26_DT35=<dt35_g4.cpk> also reads the game's 3D models (kiteditor/modelos.py). No game.
"""
import json, os, shutil, sys, tempfile, threading, time, urllib.request, zipfile, io

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
os.environ.pop("FL26_DIR", None)
T = tempfile.mkdtemp(prefix="kiteditor-")
os.environ["APPDATA"] = os.path.join(T, "appdata")
os.environ["FL26_SAVE_ROOT"] = os.path.join(T, "konami")

from test_world_manage import make_game

N = 0
KIT = "plain #d01010 #ffffff #ffffff #101010"


def ok(name, cond):
    global N
    assert cond, name
    N += 1
    print("ok %d - %s" % (N, name))


def settle(qa, secs=1.0):
    t0 = time.time()
    while time.time() - t0 < secs:
        qa.processEvents()
        time.sleep(0.02)


def call(qa, url, body=None, timeout=120):
    """a request to the editor's server from another thread, the window's events running meanwhile
    (Install asks the window's thread for the Kits page)"""
    box = {}

    def go():
        try:
            data = None if body is None else json.dumps(body).encode()
            req = urllib.request.Request(url, data, {"Content-Type": "application/json"} if data else {})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                box["v"] = (r.headers.get("Content-Type", ""), r.read())
        except Exception as e:
            box["e"] = e
    t = threading.Thread(target=go)
    t.start()
    t0 = time.time()
    while t.is_alive() and time.time() - t0 < timeout:
        qa.processEvents()
        time.sleep(0.02)
    if "e" in box:
        raise box["e"]
    ctype, data = box["v"]
    return json.loads(data) if ctype.startswith("application/json") else data


def map_lines(game):
    with open(os.path.join(game.folder, "SiderAddons", "content", "kit-server", "map.txt"), encoding="utf-8") as f:
        return f.read().splitlines()


def main():
    try:
        run()
    finally:
        shutil.rmtree(T, ignore_errors=True)
    print("test_kit_editor: ok (%d)" % N)


def run():
    from PySide6.QtWidgets import QApplication
    qa = QApplication.instance() or QApplication([])
    from modstudio import app as A, theme
    from modstudio import game as G
    G.Game.running = staticmethod(lambda: (False, False))
    theme.apply(qa)
    game = make_game(T)
    ms = os.path.join(os.environ["APPDATA"], "FL26ModStudio")
    os.makedirs(os.path.join(ms, "tables"))
    with open(os.path.join(ms, "settings.json"), "w", encoding="utf-8") as f:
        json.dump({"game": game.folder, "tables": os.path.join(ms, "tables"), "check_updates": False}, f)
    w = A.Main()
    w.resize(1400, 900)
    w.show()
    settle(qa, 0.5)
    ok("the bar has the Kit editor", "KitEditor" in w.pages and "KitEditor" in w.nav_buttons)
    w.open_page("KitEditor")
    settle(qa, 1.0)
    p = w.page("KitEditor")
    ok("the page started the editor's server: %s" % p.url, p.url and p.url.startswith("http://127.0.0.1:"))
    html = call(qa, p.url)
    ok("the server gives the editor's page", b"Levar para o jogo" in html and b"btnInstall" in html)
    s = call(qa, p.url + "api/suite")
    ok("/api/suite: inside Mod Studio, can install (%s)" % s, s["suite"] and s["install"] and s["game"])
    ok("/api/clubs is a list", isinstance(call(qa, p.url + "api/clubs"), list))

    lib = os.path.join(game.folder, "SiderAddons", "content", "kit-server")
    put = {"kit": KIT, "team": "701", "var": "p1", "collar": "57", "shortsColor": "#101010",
           "socksColor": "#ffffff", "name": "Dinamo"}
    r = call(qa, p.url + "api/install", put)
    ok("Install of club 701's p1: %s" % r, r["ok"])
    club = os.path.join(lib, "Kit editor", "701 Dinamo")
    ok("the kit is in Kit editor\\701 Dinamo\\p1",
       os.path.isfile(os.path.join(club, "p1", "u701p1.ftex")) and os.path.isfile(os.path.join(club, "p1", "config.txt")))
    cfg = open(os.path.join(club, "p1", "config.txt"), encoding="utf-8").read()
    ok("its config.txt has the collar and colours", "Collar=57" in cfg and "SocksColor=#ffffff" in cfg
       and "KitFile=u701p1" in cfg)
    ok("order.ini names p1", open(os.path.join(club, "order.ini")).read().split() == ["p1"])
    lines = map_lines(game)
    on = [x for x in lines if x.strip().startswith("701,")]
    ok("map.txt: club 701's line is the new folder %s" % on,
       len(on) == 1 and "Kit editor\\701 Dinamo" in on[0].replace("/", "\\"))
    ok("map.txt: the other lines are kept", any(x.startswith('1, "Theirs"') for x in lines))
    ok("map.txt: club 701's old line is kept, switched off",
       any(x.startswith("#701,") and "Dinamo" in x and "Kit editor" not in x for x in lines))

    r = call(qa, p.url + "api/install", dict(put, var="p2"))
    ok("Install of club 701's p2: %s" % r, r["ok"])
    ok("p2 went to the same folder, order.ini p1 p2",
       os.path.isfile(os.path.join(club, "p2", "u701p2.ftex"))
       and open(os.path.join(club, "order.ini")).read().split() == ["p1", "p2"])
    r = call(qa, p.url + "api/install", dict(put, var="g1"))
    ok("a goalkeeper kit goes to gk_order.ini",
       r["ok"] and open(os.path.join(club, "gk_order.ini")).read().split() == ["g1"])
    ok("still one line for club 701", len([x for x in map_lines(game) if x.strip().startswith("701,")]) == 1)

    r = call(qa, p.url + "api/install", dict(put, team="45678", name="Novo: Clube?"))
    lines = map_lines(game)
    ok("a club with no line gets one (%s)" % r, r["ok"] and any(x.startswith("45678,") for x in lines))
    ok("a name Windows refuses is cleaned", os.path.isdir(os.path.join(lib, "Kit editor", "45678 Novo Clube")))

    r = call(qa, p.url + "api/install", dict(put, team="1", var="p2", name="Theirs"))
    mine = os.path.join(lib, "Kit editor", "1 Theirs")
    ok("a club dressed from another folder keeps its other kits: its p1 copied, our p2 next to it (%s)" % r,
       r["ok"] and open(os.path.join(mine, "p1", "config.txt")).read() == "their kit"
       and os.path.isfile(os.path.join(mine, "p2", "u1p2.ftex"))
       and os.path.isfile(os.path.join(lib, "Theirs", "p1", "config.txt")))

    z = call(qa, p.url + "api/kitserver.zip", put)
    names = sorted(zipfile.ZipFile(io.BytesIO(z)).namelist())
    ok("the zip is the club folder: %s" % names, "701/p1/u701p1.ftex" in names and "701/order.ini" in names)

    dt35 = os.environ.get("FL26_DT35")
    if dt35:
        from kiteditor import modelos
        from modstudio.pages import kiteditor as KE
        said = modelos.extract(dt35, KE.MODELS)
        ok("the 3D models read from %s: %s" % (dt35, said), modelos.ready(KE.MODELS))
        ok("/api/suite says the models are there", call(qa, p.url + "api/suite")["models"])
        ok("/models/golas/index.json is served", len(call(qa, p.url + "models/golas/index.json")) > 100)
    w.close()
    settle(qa, 0.3)


if __name__ == "__main__":
    main()

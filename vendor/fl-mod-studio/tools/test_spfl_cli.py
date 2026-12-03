"""python tools/test_spfl_cli.py -- spfl-mods: leaguebuilder.py unpack and export, the window's
Unpack the game's tables and Export the world from the command line. Without a game at hand this
checks what they refuse and say; a full run is in docs/mod-studio.md of spfl-mods."""
import io, os, shutil, sys, tempfile
from contextlib import redirect_stdout

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import leaguebuilder as B

N = 0


def ok(name, cond):
    global N
    assert cond, name
    N += 1
    print("ok %d - %s" % (N, name))


def run(*args):
    out = io.StringIO()
    old = sys.argv
    sys.argv = ["leaguebuilder.py"] + list(args)
    try:
        with redirect_stdout(out):
            code = B.main()
    finally:
        sys.argv = old
    return code, out.getvalue()


d = tempfile.mkdtemp(prefix="spfl-cli-")
try:
    game = os.path.join(d, "game")
    os.makedirs(os.path.join(game, "SiderAddons", "livecpk"))
    with open(os.path.join(game, "SiderAddons", "sider.ini"), "w") as f:
        f.write("[sider]\n")
    code, said = run("unpack", "--game", game)
    ok("unpack without --out", code == 2 and "needs --out" in said)
    code, said = run("unpack", "--game", game, "--out", os.path.join(d, "t"))
    ok("unpack of a folder with no archives", code == 2 and "data_s2526" in said)
    code, said = run("export", "--game", game, "--out", os.path.join(d, "w.zip"))
    ok("export without a world", code == 2 and "world's name" in said)
    code, said = run("export", "_FL26None", "--game", game, "--out", os.path.join(d, "w.zip"))
    ok("export of a world not built", code == 2 and "build the world first" in said)
    ok("no zip left behind", not os.path.exists(os.path.join(d, "w.zip")))
    code, said = run("help")
    ok("the usage names both", code == 1 and "unpack --game" in said and "export <world name>" in said)
finally:
    shutil.rmtree(d, ignore_errors=True)
print("all %d passed" % N)

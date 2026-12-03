"""python tools/test_spfl_exe_problem.py -- spfl-mods: Build with an empty or damaged FL_2027.exe in
the game folder stopped deep in the region headings with `struct.error: unpack_from requires a buffer
of at least 64 bytes`. flpaths.exe_problem says what is wrong, and build() says it before it starts.
A folder with no exe at all builds as before (no region headings)."""
import os, shutil, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import flpaths
import leaguebuilder as B

N = 0


def ok(name, cond):
    global N
    assert cond, name
    N += 1
    print("ok %d - %s" % (N, name))


def pe(extra=b"PE\0\0"):
    return b"MZ" + b"\0" * 0x3a + (0x40).to_bytes(4, "little") + extra + b"\0" * 64


d = tempfile.mkdtemp(prefix="spfl-exe-")
try:
    def write(name, data):
        p = os.path.join(d, name)
        with open(p, "wb") as f:
            f.write(data)
        return p

    ok("an empty exe", "not a Windows program (0 bytes)" in flpaths.exe_problem(write("a.exe", b"")))
    ok("not MZ", "not a Windows program" in flpaths.exe_problem(write("b.exe", b"x" * 200)))
    ok("MZ without a PE header", "damaged" in flpaths.exe_problem(write("c.exe", pe(b"XX\0\0"))))
    ok("a PE header past the end", "damaged" in flpaths.exe_problem(
        write("d.exe", b"MZ" + b"\0" * 0x3a + (0x4000).to_bytes(4, "little"))))
    ok("a missing file", "cannot be read" in flpaths.exe_problem(os.path.join(d, "none.exe")))
    ok("a PE file passes", flpaths.exe_problem(write("e.exe", pe())) is None)

    game = os.path.join(d, "game")
    os.makedirs(os.path.join(game, "SiderAddons", "livecpk"))
    with open(os.path.join(game, "SiderAddons", "sider.ini"), "w") as f:
        f.write("[sider]\n")
    open(os.path.join(game, "FL_2027.exe"), "wb").close()
    try:
        B.build({"world": "_FL26Test", "leagues": []}, d, game)
        said = None
    except B.BuildError as e:
        said = str(e)
    ok("build() names the empty FL_2027.exe before it starts",
       said is not None and "FL_2027.exe is not a Windows program" in said)
    ok("and nothing was written", not os.listdir(os.path.join(game, "SiderAddons", "livecpk")))
finally:
    shutil.rmtree(d, ignore_errors=True)
print("all %d passed" % N)

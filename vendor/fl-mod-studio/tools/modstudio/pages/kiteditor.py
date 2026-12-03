"""Kit editor (spfl-mods): design a kit, see it in 3D and put it in the game's Kit Server.

The editor is the web page of tools/kiteditor (static/), served on 127.0.0.1 by
kiteditor.server.start() on a free port. It is shown in a window of its own, a QtWebEngine view
run as a second process of this program (kiteditor/window.py: "--kit-editor <url>"), because a
web view inside this window crashes it (see window.py). Without QtWebEngine it opens in the
web browser; it is the same editor either way and it needs this window open.

What Mod Studio adds to the editor (kiteditor.server.HOOKS):
  info     the game folder and the open world, for the editor's header
  clubs    [[team id, name], ...] of the game and the open world (project.names())
  install  the kit made for a club goes into the Kit Server library (content\\kit-server) under
           "Kit editor\\<id> <club>", its line in map.txt is set and saved -- the Kits page's
           Import kits does the same for a folder of kits

The 3D view uses the game's own kit models, read from Data\\dt35_g4.cpk of the game folder set
in Settings (kiteditor/modelos.py) into %APPDATA%\\FL26ModStudio\\kiteditor-models the first
time the page is opened; they are the game's files and stay on this computer.
"""
import os, re, shutil, tempfile, threading

import importlib.util, sys

from PySide6.QtCore import QObject, QProcess, QThread, QUrl, Qt, Signal
from PySide6.QtWidgets import QLabel, QPushButton

from ..i18n import _
from ..mapfile import Row
from ..ui import Page, can_write, hint, row, run_job, section
from .content import project

MODELS = os.path.join(os.environ.get("APPDATA", os.path.expanduser("~")), "FL26ModStudio", "kiteditor-models")
FOLDER = "Kit editor"            # the editor's kits in the Kit Server library


class _Main(QObject):
    """runs a function on the window's thread for the editor's server thread and waits for it"""
    call = Signal(object)

    def __init__(self):
        super().__init__()
        self.call.connect(lambda job: job(), Qt.QueuedConnection)

    def run(self, fn, timeout=600):
        if QThread.currentThread() is self.thread():
            return fn()
        box, done = {}, threading.Event()

        def job():
            try:
                box["v"] = fn()
            except BaseException as e:          # back to the server thread, said in the editor
                box["e"] = e
            finally:
                done.set()
        self.call.emit(job)
        if not done.wait(timeout):
            raise TimeoutError(_("Mod Studio did not answer"))
        if "e" in box:
            raise box["e"]
        return box.get("v")


def safe_name(text):
    """a folder name Windows takes"""
    return re.sub(r"\s+", " ", re.sub(r'[<>:"/\\|?*\x00-\x1f]+', " ", text)).strip(" .") or "kit"


def add_order(path, var):
    """var in order.ini / gk_order.ini, after the ones already there"""
    have = []
    if os.path.isfile(path):
        with open(path, encoding="utf-8-sig", errors="replace") as f:
            have = [x.strip() for x in f if x.strip()]
    if var not in have:
        have.append(var)
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(have) + "\n")


def put_kit(lib, made, team, var, name, current=""):
    """the kit `var` made in folder `made` goes into the library: "Kit editor\\<id> <name>".
    A club dressed from another folder (`current`, its map line) has that folder copied there
    first, so its other kits stay. -> the path the map line names"""
    rel = os.path.join(FOLDER, safe_name("%d %s" % (team, name) if name else str(team)))
    dst = os.path.join(lib, rel)
    old = os.path.join(lib, current) if current else ""
    if (not os.path.isdir(dst) and old and os.path.isdir(old)
            and os.path.normcase(os.path.abspath(old)) != os.path.normcase(os.path.abspath(dst))):
        shutil.copytree(old, dst)
    os.makedirs(dst, exist_ok=True)
    vdir = os.path.join(dst, var)
    if os.path.isdir(vdir):
        shutil.rmtree(vdir)
    shutil.copytree(os.path.join(made, var), vdir)
    add_order(os.path.join(dst, "gk_order.ini" if var.startswith("g") else "order.ini"), var)
    return rel


class KitEditor(Page):
    title = "Kit editor"
    hint = ("Design kits with the patterns, colours, logos and collars of the game, see them in 3D and "
            "install them in the game's Kit Server.")

    def __init__(self, app):
        super().__init__(app)
        self.srv = self.url = self.proc = None
        self.main = _Main()
        self._extracting = False
        self.outer.addWidget(section(_("Kits for the game")))
        self.outer.addWidget(hint(_("The editor opens in a window of its own. Pick a pattern and colours or open a kit "
                                    "of the game, put the crest, the kit maker's logo and the sponsor on it, choose "
                                    "the collar and the socks and look at it in 3D. Install in the game puts it in "
                                    "the Kit Server for the club you pick; keep Mod Studio open while you use it.")))
        self.open_btn = QPushButton(_("Open the kit editor"))
        self.open_btn.setObjectName("primary")
        self.open_btn.clicked.connect(self.open_editor)
        browser = QPushButton(_("Open in browser"))
        browser.setToolTip(_("The same editor in your web browser"))
        browser.clicked.connect(self.open_browser)
        self.extract_btn = QPushButton(_("Read 3D models from the game"))
        self.extract_btn.setToolTip(_("Reads the kit, collar and shorts models from Data\\dt35_g4.cpk of the game "
                                      "folder for the 3D view"))
        self.extract_btn.clicked.connect(lambda: self.extract(force=True))
        self.outer.addWidget(row(self.open_btn, browser, self.extract_btn))
        self.note = QLabel("")
        self.note.setObjectName("hint")
        self.note.setWordWrap(True)
        self.outer.addWidget(self.note)
        self.outer.addStretch(1)
        app.bus.game_changed.connect(lambda: self.extract() if self.srv else None)

    # ---- the editor ----
    def shown(self):
        self.start()
        self.say_state()

    def start(self):
        """the editor's server, once; the game's 3D models read if they are not yet"""
        if self.srv is not None:
            return
        from kiteditor import server
        os.makedirs(MODELS, exist_ok=True)
        self.srv, self.url = server.start(0, MODELS, {"info": self.info, "clubs": self.clubs,
                                                      "install": self.install})
        self.extract()

    def say_state(self, extra=""):
        from kiteditor import modelos
        if self._extracting:
            text = _("Reading the kit models from the game for the 3D view...")
        elif modelos.ready(MODELS):
            text = _("3D view: the game's own kit models.")
        else:
            text = _("3D view: a simple model until the game's models are read (pick the game folder in Settings).")
        self.note.setText("  ".join(x for x in (text, extra, _("Editor address: %s") % self.url if self.url else "") if x))

    def open_editor(self):
        """the editor's window (a second process of this program), or the browser without QtWebEngine"""
        self.start()
        if self.proc is not None and self.proc.state() != QProcess.NotRunning:
            self.app.status(_("The kit editor is open already."))
            return
        if importlib.util.find_spec("PySide6.QtWebEngineWidgets") is None:
            self.say_state(_("This Mod Studio has no built-in browser (QtWebEngine): the editor opens in your web "
                             "browser."))
            return self.open_browser()
        if getattr(sys, "frozen", False):
            prog, args = sys.executable, ["--kit-editor", self.url]
        else:
            prog, args = sys.executable, [os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(
                os.path.abspath(__file__)))), "modstudio_main.py"), "--kit-editor", self.url]
        self.proc = QProcess(self)
        self.proc.finished.connect(self._closed)
        self.proc.start(prog, args)
        self.app.status(_("Opening the kit editor..."))

    def _closed(self, code, _status=None):
        if code == 3:                        # no QtWebEngine in the second process
            self.open_browser()

    def open_browser(self):
        self.start()
        from PySide6.QtGui import QDesktopServices
        QDesktopServices.openUrl(QUrl(self.url))

    # ---- the game's 3D models ----
    def extract(self, force=False):
        from kiteditor import modelos
        g = self.app.game
        src = g.folder if g is not None else ""
        if self._extracting or not src or (modelos.ready(MODELS) and not force):
            return
        if not modelos.find_cpk(src):
            if force:
                self.say_state(_("No Data\\dt35_g4.cpk in the game folder %s: the 3D view uses a simple model.") % src)
            return
        self._extracting = True
        self.extract_btn.setEnabled(False)
        self.say_state()

        def done(said):
            self._extracting = False
            self.extract_btn.setEnabled(True)
            self.say_state()
            self.app.status(_("3D models read from the game: %s") % said)

        def failed(err):
            self._extracting = False
            self.extract_btn.setEnabled(True)
            last = (str(err).strip().splitlines() or [""])[-1]
            self.say_state(_("Could not read the 3D models from the game: %s") % last)
        run_job(lambda _progress=None: modelos.extract(src, MODELS), done, failed)

    # ---- what the editor asks Mod Studio (on the server's thread) ----
    def info(self):
        def get():
            g, p = self.app.game, project(self.app)
            return {"game": g.folder if g is not None and g.ok() else "",
                    "world": str(((p.recipe if p is not None else None) or {}).get("world") or "")}
        return self.main.run(get)

    def clubs(self):
        def get():
            p = project(self.app)
            if p is None:
                return []
            try:
                teams, _c = p.names()
            except Exception:
                return []
            return sorted(([int(t), str(n)] for t, n in teams.items() if n), key=lambda x: x[1].lower())
        return self.main.run(get)

    def install(self, make, team, var, name):
        """make(folder, numbers) writes the club's kit folder; -> what was done, in words"""
        lib, numbers = self.main.run(self._library)
        with tempfile.TemporaryDirectory() as tmp:
            made = make(os.path.join(tmp, str(team)), numbers or None)
            return self.main.run(lambda: self._put(lib, made, team, var, name))

    def _kits(self):
        v = self.app.page("Kits").view
        g = self.app.game
        if g is None or not g.ok():
            raise RuntimeError(_("Pick the game folder first (Settings)."))
        if not v.server.installed(v.content_dir()):
            raise RuntimeError(_("There is no %s folder in SiderAddons\\content: this server is not installed.")
                               % v.server.folder)
        if not v.loaded:
            v.refresh(force=True)
        return v

    def _library(self):
        v = self._kits()
        if not can_write(self, self.app.game):
            raise RuntimeError(_("Mod Studio cannot write in the game folder."))
        from .kits import number_kits
        lib = v.folder()
        return lib, number_kits(lib) if os.path.isdir(lib) else []

    def _put(self, lib, made, team, var, name):
        from .kits import plain_world
        v = self._kits()
        tab = v.map_tabs[0]
        mf = tab.mf
        if mf is None:
            raise RuntimeError(_("Could not read the Kit Server's map.txt."))
        have = [r for r in mf.rows() if r.enabled and r.fields and r.fields[0].strip() == str(team)]
        current = (have[-1].fields[1:2] or [""])[0].strip().strip('"') if have else ""
        rel = put_kit(lib, made, team, var, name, current)
        if not have or os.path.normcase(current) != os.path.normcase(rel):
            # a line of its own after the club's old one, which is switched off (#) and kept: to
            # go back, switch it on again on the Kits page
            line = Row([str(team), rel], "spfl-mods kit editor", quoted=[1])
            mf.add(line, after=tab.last_like(line))
            tab.switch_off_others(line)
        tab.dirty = True
        v.save()
        tab.fill()
        v._lib = None
        e, on = v.module_state()
        msg = _("Kit %s of club %d is in the game: %s") % (var, team, os.path.join(v.server.folder, rel))
        if not on:
            msg += "  " + _("The Kit Server is switched off: switch it on on the Kits page.")
        plain = plain_world(self.app)
        if plain:
            msg += "  " + _("Your world %s is built with Plain kits: Kit Server does not dress its new clubs.") % plain
        return msg

"""The kit editor's own window: the editor's page (served by the Mod Studio window) in a
QtWebEngine view, in a process of its own.

    FL26ModStudio.exe --kit-editor <url>           (python modstudio_main.py --kit-editor <url>)

Why a process of its own: Mod Studio watches every event of its window with an event filter
written in Python (theme.py dresses buttons, anim.py runs the animations), and PySide6 6.12
ends the program with a segmentation fault when such a filter sees the objects QtWebEngine
makes for a page (tried 03.12.2026: a bare QWebEngineView with a Python application event
filter crashed on its first reload). Here there is no such filter.

The window closes by itself when the Mod Studio that opened it is gone (its server answers no
more). Exit code 3: no QtWebEngine in this program (Mod Studio opens the browser instead).
"""
import os
import sys
import urllib.request

TITLE = "Editor de uniformes — FL Mod Studio"


def gone(url):
    """the server of the Mod Studio window is not there any more"""
    try:
        with urllib.request.urlopen(url + "api/suite", timeout=3) as r:
            r.read()
        return False
    except OSError:
        return True


def main(url, icon=None):
    try:
        from PySide6.QtCore import QCoreApplication, Qt, QTimer, QUrl
        from PySide6.QtGui import QIcon
        from PySide6.QtWidgets import QApplication, QFileDialog
        from PySide6.QtWebEngineWidgets import QWebEngineView
    except ImportError:
        return 3
    if hasattr(os, "geteuid") and os.geteuid() == 0:
        # Chromium refuses to run as root with its sandbox (a Linux container) and ends the program
        os.environ.setdefault("QTWEBENGINE_DISABLE_SANDBOX", "1")
    QCoreApplication.setAttribute(Qt.AA_ShareOpenGLContexts)
    app = QApplication(sys.argv[:1])
    app.setApplicationName("FL Mod Studio")
    view = QWebEngineView()
    view.setWindowTitle(TITLE)
    if icon and os.path.isfile(icon):
        view.setWindowIcon(QIcon(icon))
    view.resize(1440, 920)

    def download(req):
        path, _f = QFileDialog.getSaveFileName(view, "Salvar", os.path.join(os.path.expanduser("~"),
                                                                            req.downloadFileName()))
        if not path:
            req.cancel()
            return
        req.setDownloadDirectory(os.path.dirname(path))
        req.setDownloadFileName(os.path.basename(path))
        req.accept()
    view.page().profile().downloadRequested.connect(download)
    view.load(QUrl(url))
    view.show()
    watch = QTimer(interval=4000)
    watch.timeout.connect(lambda: gone(url) and app.quit())
    watch.start()
    shot = os.environ.get("FL26_KITEDITOR_SHOT")      # tests: a picture of the window, then out
    if shot:
        QTimer.singleShot(int(os.environ.get("FL26_KITEDITOR_SHOT_MS", "20000")),
                          lambda: (view.grab().save(shot), app.quit()))
    return app.exec()


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))

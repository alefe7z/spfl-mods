"""Leitor mínimo de CPK (CRI) para o editor de kits: índice de arquivos e extração."""
import struct

_FMT = {0: ">B", 1: ">b", 2: ">H", 3: ">h", 4: ">I", 5: ">i", 6: ">Q", 7: ">q", 8: ">f", 0xA: ">I", 0xB: ">II"}


def _utf(buf):
    if buf[:4] != b"@UTF":
        raise ValueError("tabela @UTF esperada")
    size, = struct.unpack(">I", buf[4:8])
    d = buf[8:8 + size]
    rows_off, str_off, data_off, _name, ncol, rowlen, nrows = struct.unpack(">IIIIHHI", d[:24])

    def s(o):
        e = d.index(b"\0", str_off + o)
        return d[str_off + o:e].decode("utf8", "replace")
    p, cols = 24, []
    for _ in range(ncol):
        flag = d[p]
        nm, = struct.unpack(">I", d[p + 1:p + 5])
        p += 5
        st, ty, const = flag >> 4, flag & 0xF, None
        if st == 3:
            sz = struct.calcsize(_FMT[ty])
            const = struct.unpack(_FMT[ty], d[p:p + sz])
            p += sz
        cols.append((s(nm), st, ty, const))
    rows = []
    for r in range(nrows):
        p, row = rows_off + r * rowlen, {}
        for nm, st, ty, const in cols:
            v = None
            if st == 3:
                v = const
            elif st == 5:
                sz = struct.calcsize(_FMT[ty])
                v = struct.unpack(_FMT[ty], d[p:p + sz])
                p += sz
            if v is not None:
                v = s(v[0]) if ty == 0xA else d[data_off + v[0]:data_off + v[0] + v[1]] if ty == 0xB else v[0]
            row[nm] = v
        rows.append(row)
    return rows


class Cpk:
    def __init__(self, path):
        self.f = open(path, "rb")
        h = self.f.read(0x800)
        if h[:4] != b"CPK ":
            raise ValueError("não é um CPK")
        hdr = _utf(h[16:])[0]
        toc = hdr["TocOffset"]
        self.f.seek(toc)
        n, = struct.unpack("<Q", self.f.read(16)[8:16])
        self.files = {"%s/%s" % (r["DirName"], r["FileName"]): r for r in _utf(self.f.read(n))}
        self.base = min(toc, hdr.get("ContentOffset") or toc)

    def read(self, name):
        r = self.files[name]
        if r["ExtractSize"] != r["FileSize"]:
            raise ValueError("arquivo comprimido no CPK: %s" % name)
        self.f.seek(self.base + r["FileOffset"])
        return self.f.read(r["FileSize"])

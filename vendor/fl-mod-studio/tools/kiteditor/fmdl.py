"""Leitor mínimo de .fmdl (modelos do Fox Engine usados pelo PES/FL) para o editor de kits.

Lê só o que a vista 3D precisa: posições, normais, coordenadas de textura (uv0) e triângulos
de cada malha. Escrito a partir da estrutura observada nos arquivos do próprio jogo:

  cabeçalho   "FMDL", versão 2.03, em 0x20: blocos da seção 0 e 1, posição e tamanho de cada
  seção 0     tabela de (id u16, quantidade u16, posição u32); blocos usados:
                3 malhas (0x30), 9 formato de cada malha (8), 10 grupos de vértices (8),
                11 campos dos vértices (4), 14 buffers (16)
  seção 1     tabela de (id u32, posição u32, tamanho u32); o bloco 2 guarda os buffers
"""
import struct

USAGE_POS, USAGE_NORMAL, USAGE_UV0 = 0, 2, 8
FMT_F32X3, FMT_F16X4, FMT_F16X2 = 1, 6, 7


def _half(b, o, n):
    return struct.unpack_from("<%de" % n, b, o)


def read(path):
    """[{"positions": [...], "normals": [...], "uvs": [...], "indices": [...]}] de um .fmdl"""
    b = open(path, "rb").read()
    if b[:4] != b"FMDL":
        raise ValueError("não é um .fmdl")
    n0, n1, o0, _l0, o1, _l1 = struct.unpack_from("<IIIIII", b, 0x20)
    s0, s1, at = {}, {}, 0x40
    for _ in range(n0):
        bid, cnt, off = struct.unpack_from("<HHI", b, at)
        at += 8
        s0[bid] = (cnt, o0 + off)
    for _ in range(n1):
        bid, off, ln = struct.unpack_from("<III", b, at)
        at += 12
        s1[bid] = (o1 + off, ln)

    def block(i, size):
        cnt, off = s0.get(i, (0, 0))
        return [b[off + k * size:off + (k + 1) * size] for k in range(cnt)]

    meshes, assigns = block(3, 0x30), block(9, 8)
    mformats = [struct.unpack("<BBBBI", m) for m in block(10, 8)]
    vformats = [struct.unpack("<BBH", m) for m in block(11, 4)]
    buffers = [struct.unpack("<IIII", m) for m in block(14, 16)]
    data = s1[2][0]
    out = []
    for m in meshes:
        _fmt_id, nverts = struct.unpack_from("<HH", m, 0x08)
        first_face, nface = struct.unpack_from("<II", m, 0x10)
        a = assigns[_fmt_id]
        nmf, _nvf, first_mf, first_vf = a[0], a[1], a[4] | a[5] << 8, a[6] | a[7] << 8
        pos, nor, uv = [], [], []
        vf = first_vf
        for k in range(nmf):
            buf_i, cnt, stride, _t, off = mformats[first_mf + k]
            base = data + buffers[buf_i][2] + off
            fields = vformats[vf:vf + cnt]
            vf += cnt
            for usage, fmt, foff in fields:
                for v in range(nverts):
                    o = base + v * stride + foff
                    if usage == USAGE_POS and fmt == FMT_F32X3:
                        pos += struct.unpack_from("<3f", b, o)
                    elif usage == USAGE_NORMAL and fmt == FMT_F16X4:
                        nor += _half(b, o, 3)
                    elif usage == USAGE_UV0 and fmt == FMT_F16X2:
                        uv += _half(b, o, 2)
        ib = data + buffers[2][2] + first_face * 2
        idx = list(struct.unpack_from("<%dH" % nface, b, ib))
        out.append({"positions": pos, "normals": nor, "uvs": uv, "indices": idx})
    return out

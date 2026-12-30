"""Gera src/app/icon.svg e src/app/apple-icon.png a partir do símbolo "Dobra" do FL Tracker.

Sem dependências: o PNG é escrito à mão (zlib + struct), com os polígonos preenchidos linha a linha
(com 4×4 amostras por píxel, para suavizar as diagonais). Uso: python3 scripts/gerar-icone.py
Manter as formas iguais às de src/components/ui/Logo.tsx (grelha 100×140).
"""
import math
import struct
import zlib
from pathlib import Path

FUNDO = (0xF4, 0x51, 0x1E)  # laranja (destaque da app)
TINTA = (0xFF, 0xFF, 0xFF)  # branco

# As duas peças do símbolo na grelha 100×140: (x, y, raio do canto).
PECAS = [
    [(0, 0, 4), (100, 0, 4), (100, 28, 3), (0, 94, 3)],
    [(0, 104, 3), (46, 73.6, 3), (80, 73.6, 4), (80, 88, 3), (38, 116, 4), (38, 140, 4), (0, 140, 4)],
]
LARGURA, ALTURA = 100, 140
OCUPA = 0.56  # parte da altura do ícone ocupada pelo símbolo


def arredondar(peca, passos=8):
    """Troca cada canto (x, y, raio) por um arco de pontos."""
    pts = []
    for i, (x, y, r) in enumerate(peca):
        ax, ay, _ = peca[i - 1]
        bx, by, _ = peca[(i + 1) % len(peca)]
        la, lb = math.hypot(ax - x, ay - y), math.hypot(bx - x, by - y)
        ux, uy, vx, vy = (ax - x) / la, (ay - y) / la, (bx - x) / lb, (by - y) / lb
        meio = math.acos(ux * vx + uy * vy) / 2
        d = r / math.tan(meio)
        k = math.hypot(ux + vx, uy + vy)
        cx, cy = x + (ux + vx) / k * r / math.sin(meio), y + (uy + vy) / k * r / math.sin(meio)
        a0 = math.atan2(y + uy * d - cy, x + ux * d - cx)
        a1 = math.atan2(y + vy * d - cy, x + vx * d - cx)
        da = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        pts += [(round(cx + r * math.cos(a0 + da * j / passos), 2), round(cy + r * math.sin(a0 + da * j / passos), 2)) for j in range(passos + 1)]
    return pts


POLIGONOS = [arredondar(p) for p in PECAS]

RAIZ = Path(__file__).resolve().parent.parent


def svg() -> str:
    formas = ''.join(f'<polygon points="{" ".join(f"{x:g},{y:g}" for x, y in pts)}" fill="#%02X%02X%02X"/>' % TINTA for pts in POLIGONOS)
    lado = ALTURA / OCUPA
    x0, y0 = (LARGURA - lado) / 2, (ALTURA - lado) / 2
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:g} {y0:g} {lado:g} {lado:g}">'
        f'<rect x="{x0:g}" y="{y0:g}" width="{lado:g}" height="{lado:g}" rx="{lado * 0.18:g}" fill="#%02X%02X%02X"/>{formas}</svg>\n' % FUNDO
    )


def dentro(x: float, y: float, pts) -> bool:
    d = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            d = not d
        j = i
    return d


def png(tamanho: int) -> bytes:
    escala = tamanho * OCUPA / ALTURA
    ox = (tamanho - LARGURA * escala) / 2
    oy = (tamanho - ALTURA * escala) / 2
    n = 4  # amostras por eixo
    linhas = []
    for py in range(tamanho):
        linha = bytearray()
        for px in range(tamanho):
            dentro_n = 0
            for sy in range(n):
                for sx in range(n):
                    gx = (px + (sx + 0.5) / n - ox) / escala
                    gy = (py + (sy + 0.5) / n - oy) / escala
                    if any(dentro(gx, gy, pts) for pts in POLIGONOS):
                        dentro_n += 1
            a = dentro_n / (n * n)
            linha += bytes(round(FUNDO[k] * (1 - a) + TINTA[k] * a) for k in range(3))
        linhas.append(b'\x00' + bytes(linha))

    def bloco(tipo: bytes, dados: bytes) -> bytes:
        return struct.pack('>I', len(dados)) + tipo + dados + struct.pack('>I', zlib.crc32(tipo + dados) & 0xFFFFFFFF)

    cabecalho = struct.pack('>IIBBBBB', tamanho, tamanho, 8, 2, 0, 0, 0)  # RGB, 8 bits
    return b'\x89PNG\r\n\x1a\n' + bloco(b'IHDR', cabecalho) + bloco(b'IDAT', zlib.compress(b''.join(linhas), 9)) + bloco(b'IEND', b'')


if __name__ == '__main__':
    (RAIZ / 'src/app/icon.svg').write_text(svg())
    (RAIZ / 'src/app/apple-icon.png').write_bytes(png(180))
    print('icon.svg e apple-icon.png gerados.')

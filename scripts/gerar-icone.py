"""Gera src/app/icon.svg e src/app/apple-icon.png a partir do símbolo F/ (Florenço's Studio).

Sem dependências: o PNG é escrito à mão (zlib + struct), com os polígonos preenchidos linha a linha
(com 4×4 amostras por píxel, para suavizar a barra inclinada). Uso: python3 scripts/gerar-icone.py
Manter as formas iguais às de src/components/ui/Logo.tsx (grelha 113×100).
"""
import struct
import zlib
from pathlib import Path

FUNDO = (0x21, 0x2D, 0x22)  # verde-escuro da marca
VERDE = (0x94, 0xDA, 0x3A)  # verde da marca

# Polígonos (pontos, cor) na grelha 113×100 — tudo em verde sobre o fundo escuro, como o ícone da marca.
POLIGONOS = [
    ([(0, 0), (62.4, 0), (62.4, 22.4), (0, 22.4)], VERDE),
    ([(0, 45.9), (58.8, 45.9), (58.8, 67), (22.4, 67), (22.4, 100), (0, 100)], VERDE),
    ([(91, 0), (113, 0), (93.5, 100), (71, 100)], VERDE),
]
LARGURA, ALTURA = 113, 100

RAIZ = Path(__file__).resolve().parent.parent


def svg() -> str:
    formas = ''.join(
        f'<polygon points="{" ".join(f"{x},{y}" for x, y in pts)}" fill="#%02X%02X%02X"/>' % cor for pts, cor in POLIGONOS
    )
    # Fundo arredondado com margem: o símbolo ocupa ~64% do quadrado, centrado.
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-28 -34.5 169 169">'
        f'<rect x="-28" y="-34.5" width="169" height="169" rx="30" fill="#%02X%02X%02X"/>{formas}</svg>\n' % FUNDO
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
    escala = tamanho * 0.64 / LARGURA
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
                    if any(dentro(gx, gy, pts) for pts, _ in POLIGONOS):
                        dentro_n += 1
            a = dentro_n / (n * n)
            linha += bytes(round(FUNDO[k] * (1 - a) + VERDE[k] * a) for k in range(3))
        linhas.append(b'\x00' + bytes(linha))

    def bloco(tipo: bytes, dados: bytes) -> bytes:
        return struct.pack('>I', len(dados)) + tipo + dados + struct.pack('>I', zlib.crc32(tipo + dados) & 0xFFFFFFFF)

    cabecalho = struct.pack('>IIBBBBB', tamanho, tamanho, 8, 2, 0, 0, 0)  # RGB, 8 bits
    return b'\x89PNG\r\n\x1a\n' + bloco(b'IHDR', cabecalho) + bloco(b'IDAT', zlib.compress(b''.join(linhas), 9)) + bloco(b'IEND', b'')


if __name__ == '__main__':
    (RAIZ / 'src/app/icon.svg').write_text(svg())
    (RAIZ / 'src/app/apple-icon.png').write_bytes(png(180))
    print('icon.svg e apple-icon.png gerados.')

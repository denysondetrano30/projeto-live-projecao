# somun (08/12): gera o ícone do somun tela (public/icon.png 512x512 e public/icon.ico) no estilo da
# família de ícones: quadrado de cantos arredondados #232323 com borda #3A3A3A, "tela" em Outfit 800
# branco e o ponto vermelho #E5483B. Uso: python scripts/somun-icone-tela.py <Outfit-var.ttf>
import sys
from PIL import Image, ImageDraw, ImageFont

FONTE = sys.argv[1]
S = 2048  # desenha grande e diminui (bordas lisas)


def icone(tamanho):
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    m = int(S * 0.04)
    raio = int(S * 0.22)
    borda = max(int(S * 0.012), 1)
    d.rounded_rectangle([m, m, S - m, S - m], radius=raio, fill=(0x23, 0x23, 0x23, 255), outline=(0x3A, 0x3A, 0x3A, 255), width=borda)

    f = ImageFont.truetype(FONTE, int(S * 0.34))
    try:
        f.set_variation_by_axes([800])
    except Exception:
        pass
    texto = "tela"
    x0, y0, x1, y1 = d.textbbox((0, 0), texto, font=f)
    larg = x1 - x0
    ponto = int(S * 0.075)
    espaco = int(S * 0.02)
    total = larg + espaco + ponto
    x = (S - total) // 2 - x0
    # a linha de base no meio (as letras "tela" têm ascendentes, então centra pela caixa do texto)
    y = (S - (y1 - y0)) // 2 - y0
    d.text((x, y), texto, font=f, fill=(255, 255, 255, 255))
    px = x + x1 + espaco
    base = y + y1
    d.ellipse([px, base - ponto, px + ponto, base], fill=(0xE5, 0x48, 0x3B, 255))
    return im.resize((tamanho, tamanho), Image.LANCZOS)


grande = icone(512)
grande.save("public/icon.png")
grande.save("public/512x512.png")
grande.save("public/icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print("ok")

#!/usr/bin/env python3
"""Prepara el logo de los certificados: quita el fondo liso, recorta la marca de agua de la esquina y lo guarda
transparente y optimizado en img/cert/logo.webp.
   python3 tools/cert-logo.py /workspace/cert-fotos-harold/logo-nuevo.jpg
Después subir la versión V en js/certificado.js y el ?v= de js/certificado.js en admin/index.html y aula/index.html."""
import sys
from PIL import Image
import numpy as np

src = sys.argv[1] if len(sys.argv) > 1 else None
if not src:
    sys.exit(__doc__)
im = np.asarray(Image.open(src).convert('RGB')).astype(float)
bg = np.median(im[:200, :200].reshape(-1, 3), axis=0)
d = np.sqrt(((im - bg) ** 2).sum(axis=2))
ys, xs = np.where(d > 40)
m = 30
x0, y0, x1, y1 = max(xs.min() - m, 0), max(ys.min() - m, 0), xs.max() + m, ys.max() + m
c = im[y0:y1 + 1, x0:x1 + 1]
d = np.sqrt(((c - bg) ** 2).sum(axis=2))
a = np.clip((d - 7) / (42 - 7), 0, 1)
a = a * a * (3 - 2 * a)                      # bordes suaves
aa = np.maximum(a, 1e-3)[..., None]
fg = np.clip((c - (1 - aa) * bg) / aa, 0, 255)  # quita el color del fondo de los bordes (sin halo)
out = Image.fromarray(np.dstack([fg, a * 255]).astype(np.uint8), 'RGBA')
out.thumbnail((760, 900), Image.LANCZOS)
out.save('img/cert/logo.webp', 'WEBP', quality=90, method=6)
print('img/cert/logo.webp', out.size)

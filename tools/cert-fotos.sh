#!/usr/bin/env bash
# Cambia las fotos de los certificados (js/certificado.js):
#   tools/cert-fotos.sh <foto-de-tania.jpg> <foto-modelo-de-fondo.jpg>
# Deja img/cert/tania.webp (máx. 1000x1500) e img/cert/modelo.webp (máx. 1000x1500) y sube FOTOS_V en js/certificado.js.
# El encuadre de Tania dentro del arco se ajusta con FOTO_TANIA (fx, fy, zoom) en js/certificado.js.
set -euo pipefail
cd "$(dirname "$0")/.."
[ $# -eq 2 ] || { echo "Uso: $0 <foto-tania> <foto-modelo>"; exit 1; }
python3 - "$1" "$2" <<'PY'
import sys
from PIL import Image, ImageOps
for src, dst, q in ((sys.argv[1], 'img/cert/tania.webp', 86), (sys.argv[2], 'img/cert/modelo.webp', 78)):
    im = ImageOps.exif_transpose(Image.open(src))
    im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
    im.thumbnail((1000, 1500), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=q, method=6)
    print(dst, im.size)
PY
v=$(date +%Y%m%d%H%M)
sed -i "s/const FOTOS_V = '[^']*'/const FOTOS_V = '$v'/" js/certificado.js
echo "FOTOS_V = $v (subí también la versión de js/certificado.js en admin/index.html y aula/index.html)"

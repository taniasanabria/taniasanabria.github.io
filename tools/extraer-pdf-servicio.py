#!/usr/bin/env python3
"""Extrae el texto de un PDF de servicio (ej. Novia Golden / Novia Plata) y arma un BORRADOR de "Lo que incluye".

Uso:   python3 tools/extraer-pdf-servicio.py ruta/al.pdf [id-del-servicio]
Pasos para cargar un PDF real (cuando llegue):
  1) Correr este script: muestra el texto y un borrador de líneas "Título: texto".
  2) Revisar/ordenar el borrador (no se inventa nada: solo sale lo que dice el PDF).
  3) /admin/ → Servicios → el servicio → pegar las líneas en "Lo que incluye" → Guardar.
  4) En el mismo servicio: "⬆️ Subir PDF" y elegir el archivo (así aparece "Descargar PDF" en el sitio).
Requiere poppler-utils (pdftotext).
"""
import re, subprocess, sys

def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(1)
    texto = subprocess.run(['pdftotext', '-layout', sys.argv[1], '-'], capture_output=True, text=True, check=True).stdout
    lineas = [re.sub(r'\s{2,}', ' ', l).strip() for l in texto.splitlines()]
    lineas = [l for l in lineas if l]
    print('=== TEXTO DEL PDF ===')
    print('\n'.join(lineas))
    print('\n=== BORRADOR de "Lo que incluye" (una línea por detalle) ===')
    for l in lineas:
        l = re.sub(r'^[\u2022\u25cf\u25aa\-\*•·✓✔►▪]+\s*', '', l)
        if len(l) >= 4:
            print(l)
    if len(sys.argv) > 2:
        print(f'\n(Servicio: {sys.argv[2]}) Pegá las líneas en /admin/ → Servicios → {sys.argv[2]} → Lo que incluye.')

if __name__ == '__main__':
    main()

#!/usr/bin/env bash
# Instala el boton "Importar ahora" (Instagram > importar fotos anteriores) en Supabase. Se puede repetir sin problema.
#
#   SUPABASE_ACCESS_TOKEN=sbp_***  IG_GITHUB_TOKEN=github_pat_***  bash tools/instalar-importar-ig.sh
#
# SUPABASE_ACCESS_TOKEN: token personal de supabase.com/dashboard/account/tokens (cuenta de Tania, duena del proyecto).
# IG_GITHUB_TOKEN: token FINO de GitHub (cuenta taniasanabria): solo el repositorio taniasanabria.github.io y el unico
#   permiso "Actions: Read and write". Se guarda SOLO como secreto de la funcion; si ya existe y no se pasa uno nuevo, se mantiene.
# Hace tres cosas:
#   1) ejecuta supabase/migracion-instagram-importar-manual-2026-12-13.sql (columnas del estado de la importacion manual),
#   2) guarda IG_GITHUB_TOKEN como secreto de Supabase (nunca se escribe en disco ni en el repositorio),
#   3) despliega la Edge Function supabase/functions/ig-importar (sin Docker).
set -euo pipefail
REF="${SUPABASE_REF:-wfngdgqihtiqkokhxjqv}"
API="https://api.supabase.com/v1/projects/$REF"
: "${SUPABASE_ACCESS_TOKEN:?Falta SUPABASE_ACCESS_TOKEN (token personal de supabase.com/dashboard/account/tokens)}"
cd "$(dirname "$0")/.."
AUTH=(-H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json")

echo "1/3 Ejecutando la migracion..."
node -e 'process.stdout.write(JSON.stringify({ query: require("fs").readFileSync("supabase/migracion-instagram-importar-manual-2026-12-13.sql", "utf8") }))' \
  | curl -fsS "${AUTH[@]}" -X POST "$API/database/query" --data-binary @- ; echo

echo "2/3 Secreto IG_GITHUB_TOKEN..."
if [ -n "${IG_GITHUB_TOKEN:-}" ]; then
  node -e 'process.stdout.write(JSON.stringify([{ name: "IG_GITHUB_TOKEN", value: process.env.IG_GITHUB_TOKEN }]))' \
    | curl -fsS "${AUTH[@]}" -X POST "$API/secrets" --data-binary @- >/dev/null
  echo "   Guardado como secreto de la funcion."
elif curl -fsS "${AUTH[@]}" "$API/secrets" | grep -q '"IG_GITHUB_TOKEN"'; then
  echo "   Ya existe; se mantiene."
else
  echo "   AVISO: falta IG_GITHUB_TOKEN. El boton igual funciona, pero empieza en la proxima revision automatica (una vez por dia) en vez de al instante."
fi

echo "3/3 Desplegando la Edge Function ig-importar..."
npx -y supabase@latest functions deploy ig-importar --project-ref "$REF" --no-verify-jwt --use-api

echo "Comprobacion (debe responder 204):"
curl -s -o /dev/null -w '%{http_code}\n' -X OPTIONS "https://$REF.supabase.co/functions/v1/ig-importar"
echo "Comprobacion (sin sesion debe responder 401):"
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'Content-Type: application/json' -d '{}' "https://$REF.supabase.co/functions/v1/ig-importar"
echo "Listo."

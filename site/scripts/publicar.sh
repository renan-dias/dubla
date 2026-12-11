#!/bin/sh
# Publica na Vercel (produção) e aponta o endereço curto para o novo deploy.
set -e
cd "$(dirname "$0")/.."
ALIAS=${ALIAS:-dubla.vercel.app}
URL=$(vercel deploy --prod --yes 2>/dev/null | grep -o 'https://[^ ]*\.vercel\.app' | tail -1)
echo "deploy: $URL"
vercel alias set "$URL" "$ALIAS"
echo "pronto: https://$ALIAS"

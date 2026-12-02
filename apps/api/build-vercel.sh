#!/bin/sh
set -eu

go build -o "${VERCEL_OUTPUT_FILE:-server}" ./cmd/api

# A migração é uma etapa explícita de produção. A URL direta só é usada
# pelo Goose porque o pool transacional é destinado às requisições da API.
if [ "${AGROFIN_APPLY_MIGRATIONS:-}" = "1" ]; then
    if [ "${VERCEL_ENV:-}" != "production" ]; then
        printf '%s\n' 'As migrações da Vercel só podem rodar no build de produção.' >&2
        exit 1
    fi

    : "${DATABASE_URL_DIRECT:?Configure DATABASE_URL_DIRECT na Vercel}"
    DATABASE_URL="$DATABASE_URL_DIRECT" go run ./cmd/migrate up
    DATABASE_URL="$DATABASE_URL_DIRECT" go run ./cmd/migrate status
fi

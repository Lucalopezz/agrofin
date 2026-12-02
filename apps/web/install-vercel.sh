#!/bin/sh
set -eu

# O build de Services detecta o gerenciador pela raiz do monorepo. Leia
# a versão fixada pelo frontend para usar o mesmo pnpm do GitHub Actions.
package_manager=$(node -p 'require("./package.json").packageManager')
npm exec --yes --package="$package_manager" -- pnpm install --frozen-lockfile

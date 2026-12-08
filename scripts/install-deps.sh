#!/usr/bin/env bash
# Instala as dependências deste projeto.
#
# Esta pasta fica em um disco FAT32 (vfat), que NÃO suporta symlinks e NÃO
# permite executar binários nativos. Rodar `npm install` direto aqui corrompe
# o node_modules (o npm perde arquivos e deixa pastas temporárias).
#
# Por isso instalamos em um diretório temporário (ext4) e copiamos o resultado
# pronto para node_modules, sem os links de node_modules/.bin.
#
# Uso: bash scripts/install-deps.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAGE="$(mktemp -d "${TMPDIR:-/tmp}/mv-deps.XXXXXX")"
trap 'rm -rf "$STAGE"' EXIT

cp "$ROOT/package.json" "$ROOT/package-lock.json" "$STAGE/"
cd "$STAGE"
npm ci --no-audit --no-fund

# rm -rf no vfat às vezes falha na primeira tentativa
rm -rf "$ROOT/node_modules" || rm -rf "$ROOT/node_modules"
mkdir -p "$ROOT/node_modules"
rsync -rltD --exclude='.bin' "$STAGE/node_modules/" "$ROOT/node_modules/"

echo "Dependências instaladas em $ROOT/node_modules"

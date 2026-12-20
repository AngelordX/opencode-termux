#!/usr/bin/env bash
# build-install-guide.sh — guia de instalação por versão.
# FONTE ÚNICA: docs/INSTALACAO.md (anti-drift — o guia fica sempre em sincronia
# com o repo). Este script só cola o cabeçalho de versão e imprime no stdout.
# Usage: ./scripts/build-install-guide.sh [version] [upstream]
set -euo pipefail

VER="${1:-$(node -p "require('./package.json').version")}"
UPSTREAM="${2:-$(node -p "require('./package.json').opencodeUpstream")}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [ ! -f "$ROOT/docs/INSTALACAO.md" ]; then
  echo "[build-install-guide] docs/INSTALACAO.md não encontrado" >&2
  exit 1
fi

printf '# 📥 Guia Completo de Instalação — opencode-termux v%s (upstream opencode v%s)\n\n' "$VER" "$UPSTREAM"
printf '> Gerado em %s — fonte canônica: docs/INSTALACAO.md\n\n' "$(date -u +"%Y-%m-%d")"
tail -n +3 "$ROOT/docs/INSTALACAO.md"

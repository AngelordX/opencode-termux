#!/usr/bin/env bash
# generate-release-notes.sh — notas de release adaptativas e HONESTAS (sem alegações velhas:
# sem agent/command bônus, sem .deb — artefatos conforme build-release.sh).
# NÃO escreve o RELEASE-HISTORY.md — o histórico é do workflow sync-upstream
# + entrada manual; este script só imprime o rascunho das notas no stdout.
# Usage: ./scripts/generate-release-notes.sh [version] [upstream] [date]
set -euo pipefail

VER="${1:-$(node -p "require('./package.json').version")}"
UPSTREAM="${2:-$(node -p "require('./package.json').opencodeUpstream")}"
DATE="${3:-$(date -u +"%Y-%m-%d")}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

LAST_TAG=$(git describe --tags --abbrev=0 2>/dev/null || echo "")
if [ -n "$LAST_TAG" ]; then
  CHANGELOG=$(git log --oneline --pretty=format:"- %s (%h)" "$LAST_TAG"..HEAD 2>/dev/null | head -30)
else
  CHANGELOG=$(git log --oneline --pretty=format:"- %s (%h)" -30 2>/dev/null)
fi

cat <<EOF
# 📦 opencode-termux v$VER — Release Notes
Upstream: opencode v$UPSTREAM · $DATE

Binário oficial do opencode (musl) empacotado nativo para Termux/Android —
sem proot, sem root. Instalação com staging + rollback; binário verificado
por pin sha256 (quando disponível) + gzip + checagem ELF.

## 🔧 Mudanças (desde ${LAST_TAG:-(início)})
$CHANGELOG

## 📦 6 artefatos da release
| Arquivo | Alvo |
|------|--------|
| opencode-termux.tgz | npm (instalação global) |
| opencode-termux-$VER-aarch64.tar.gz | bundle offline ARM64 (Termux) |
| opencode-termux-$VER-x86_64.tar.gz | bundle offline x86_64 |
| opencode-config.zip | config padrão (sem sobrescrever a do usuário) |
| opencode-termux-installer.sh | instalador POSIX sh (sem Node, funciona offline) |
| SHA256SUMS.txt | checksum de todos os artefatos — verifique antes |

## 🚀 Instalação
- npm:      \`npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz\`
- offline:  coloque o instalador + bundle \`-aarch64\` numa pasta e rode
            \`sh opencode-termux-installer.sh\`
- verificação: \`sha256sum -c SHA256SUMS.txt\` (OBRIGATÓRIO antes de executar)

## ✅ Verificação rápida
\`opencode-termux --version\` → versão do binário upstream
\`opencode-termux doctor\`    → diagnóstico do ambiente e do bundle

Guia completo: docs/INSTALACAO.md · Histórico: RELEASE-HISTORY.md
EOF

#!/usr/bin/env bash
# Configuração mínima do GitHub Actions para AngelordX/opencode-termux.
set -euo pipefail
REPO="AngelordX/opencode-termux"
echo "O workflow de sync/release não precisa de GH_PAT nem NPM_TOKEN."
echo "Abra: https://github.com/${REPO}/settings/actions"
echo "1. Habilite GitHub Actions para este fork."
echo "2. Em Actions → General → Workflow permissions, escolha Read and write permissions."
echo "3. Salve e execute Actions → sync upstream opencode → Run workflow para testar."
echo "O workflow usa o GITHUB_TOKEN temporário do GitHub Actions para commits, tags e releases."

# 📱 opencode-termux

**[opencode](https://opencode.ai) CLI nativo no Termux/Android — sem proot, sem root.**

[![release](https://img.shields.io/github/v/release/AngelordX/opencode-termux?color=3B82F6)](https://github.com/AngelordX/opencode-termux/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/AngelordX/opencode-termux/test.yml?label=test&color=22C55E)](.github/workflows/test.yml)
[![platform](https://img.shields.io/badge/platform-Android%20%7C%20Termux-3DDC84)](#)
[![arch](https://img.shields.io/badge/arch-arm64-blue)](#)
[![sync upstream](https://img.shields.io/badge/sync-upstream%20autom%C3%A1tico-C9A227)](.github/workflows/sync-upstream.yml)
[![license](https://img.shields.io/badge/license-MIT-green)](#)

---

## 🙏 **Créditos e agradecimentos**

### **Fonte original: opencode-ai (anomalyco)**
**O opencode-termux APENAS empacota e adapta o binário oficial do opencode-ai** para rodar nativo no Termux/Android.

| Componente | Fonte | Crédito |
|----------|--------|--------|
| **Core CLI** | [opencode-ai](https://github.com/anomalyco/opencode) | 🏆 **CRÉDITO TOTAL** |
| **Sistema de agentes** | opencode-ai | 🏆 **CRÉDITO TOTAL** |
| **Integração LLM** | opencode-ai | 🏆 **CRÉDITO TOTAL** |
| **Arquitetura** | opencode-ai | 🏆 **CRÉDITO TOTAL** |
| **Build do loader musl** | opencode-termux (custom) | nemoobc |
| **Adaptação Termux** | opencode-termux | nemoobc |
| **Instalador offline** | opencode-termux | nemoobc |
| **Automação (CI/CD)** | opencode-termux | nemoobc |

> O **opencode-ai** é o upstream original — toda a inovação fundamental, a arquitetura de agentes, a integração LLM e o core da CLI vêm da **equipe opencode-ai (anomalyco)**. Nós só fazemos os ajustes para rodar no Termux (musl libc, patch de interp, DNS) e a automação (sync no CI, instalador offline, wrapper).

🔗 **Upstream:** https://github.com/anomalyco/opencode
📦 **npm:** https://www.npmjs.com/package/opencode-ai
📖 **Docs:** https://opencode.ai

---

## 🧹 **Sem agent / command / skill embutidos**

Este pacote **não** traz agent, command nem skill do opencode — para o seu ambiente ficar limpo e sem conflito com o seu setup. Se precisar, instale manualmente em `~/.config/opencode/`.

> `commands/` não entra no `files[]` do package.json — este repo não tem commands extras; o `/update` na TUI é tratado pelo wrapper (veja **Atualização**).

**Config padrão já instalada:** modelo `opencode/big-pickle` — **sem API key**.

---

## 🔄 **Sync upstream automático**

O workflow `.github/workflows/sync-upstream.yml` verifica 4 vezes ao dia a versão estável de `@opencode/cli` no registry oficial do OpenCode. Quando encontra uma nova versão, baixa os binários oficiais ARM64 e x64, valida gzip e arquitetura ELF, calcula os SHA-256 e atualiza os pins. Depois incrementa a versão deste pacote, registra o histórico, cria uma tag e dispara o build da release neste repositório. Se ainda não houver uma release inicial, o workflow também a cria com o pin configurado.

A distribuição é feita apenas pelas **GitHub Releases de `AngelordX/opencode-termux`**. O workflow não publica no npm e não usa secrets npm. Depois de enviar o fork, habilite Actions e configure Settings → Actions → General → Workflow permissions como **Read and write permissions**. Execute `sync-upstream` manualmente uma vez; ele cria a primeira release se ela ainda não existir. Depois disso, a verificação 4x ao dia acompanha novas versões automaticamente.

---

## ⬆️ **Atualização**

```bash
npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz
# ou:
opencode-termux update
```

> ℹ️ Vale para os dois métodos: via npm, `update`/`version`/`doctor` são do shim Node; via `installer.sh`, o wrapper shell trata os mesmos comandos (`update` usa npm se existir; sem npm, indica baixar o instalador da release mais recente).

> ℹ️ O **`/update` na TUI** é comando do upstream (`upgrade`) e não conhece o pacote Termux. O wrapper troca o erro por `Update: opencode-termux update` — rode isso no terminal.

> ℹ️ **Exportar sessão para o editor** (`<leader>x` ou `/editor`) usa `os.tmpdir()`; o wrapper redireciona o `TMPDIR` para **`$HOME/.cache/opencode/tmp`**. O arquivo é temporário (apagado ao fechar o editor). Local ativo: `opencode-termux doctor`.

> ℹ️ **Login na web UI (`serve`)**: **`opencode-termux pair`** gera link de uso único (5 min). A senha fica em `~/.local/state/opencode/service.json`. De outro aparelho: `opencode-termux service set hostname 0.0.0.0` e `http://<ip-do-celular>:<porta>` (porta via `opencode-termux service status`).

---

## 🏗️ **Arquitetura: por que este pacote existe?**

O instalador oficial falha no Termux porque não reconhece `process.platform === "android"` e não oferece build para **Bionic libc** (o Termux usa Bionic, não glibc).

```
opencode-termux (shim Node)
   └─ vendor/opencode       ← binário oficial opencode-linux-arm64-musl
        ⤳ PT_INTERP → vendor/ld-musl.so (só interp, SEM RPATH)
           libstdc++/libgcc via LD_LIBRARY_PATH=vendor
           (--set-rpath comprovadamente dá SIGSEGV em binário de 200MB+)
```

\* `/etc/resolv.conf` e `/etc/hosts` são ajustados na compilação para `$PREFIX/etc/` — **DNS sem root**.

**Por que só interp?** `--set-rpath` corrompe binários grandes (SIGSEGV); invocar via loader quebra o re-exec do servidor em background (`/proc/self/exe` = loader). Só `--set-interpreter` + `LD_LIBRARY_PATH` resolve: patch na instalação quando nativo, ou na primeira execução em cross-build.

**Auto-heal:** se o `postinstall` foi pulado/bloqueado, o binário instala na primeira execução. **Auto-stop:** se a TUI iniciou o servidor em background, ele desliga junto ao sair; se já estava rodando, é mantido.

---

## 📦 **Artefatos da release (6 — só a release mais recente fica disponível)**

| Arquivo | Formato | Alvo | Descrição |
|------|--------|--------|-----------|
| `opencode-termux.tgz` | `.tgz` | npm | Pacote para `npm install -g` |
| `opencode-termux-{v}-aarch64.tar.gz` | `.tar.gz` | Termux ARM64 | **Bundle offline completo** |
| `opencode-termux-{v}-x86_64.tar.gz` | `.tar.gz` | Emulador/x64 | Bundle offline x64 |
| `opencode-config.zip` | `.zip` | Manual | Só a config padrão |
| `opencode-termux-installer.sh` | `.sh` | Universal | **Instalador POSIX sh** (sem Node, offline) |
| `SHA256SUMS.txt` | `.txt` | Verificação | Checksum sha256 de todos acima |

---

## 🚀 **Instalação rápida**

### **Online (GitHub Releases — recomendado)**
```bash
pkg update && pkg install nodejs-lts tar
npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz
opencode-termux --version
```

> ⚠️ **Importante (npm ≥ 12):** o npm 12 bloqueia por padrão baixar pacote de URL (`EALLOWREMOTE`, liberado por `--allow-remote=root`) e rodar scripts de instalação (`postinstall`). **Mesmo com as flags, o npm pode bloquear o `postinstall`** e mostrar um aviso do tipo "install scripts blocked" — isso é esperado, não é erro seu: o pacote instala sem o binário (`vendor/`). Rode `opencode-termux --version` (ou `opencode-termux update`) em seguida que o **auto-heal completa a instalação**. Sem as flags, ou falha ou instala sem o binário saindo com sucesso. npm antigo ignora as flags.

### **Offline (sem Node.js / sem internet)**

> ℹ️ Sem o bundle ao lado, o `installer.sh` baixa os arquivos sozinho (modo online) e precisa de `curl` ou `wget`: `pkg install curl`.

```bash
# Baixe das GitHub Releases: opencode-termux-installer.sh,
# opencode-termux-{v}-aarch64.tar.gz e SHA256SUMS.txt (opcional)
sha256sum -c SHA256SUMS.txt
sh opencode-termux-installer.sh
```

### **Por artefato** (das **[GitHub Releases](https://github.com/AngelordX/opencode-termux/releases)**, `{v}` = versão)

| # | Artefato | Como instalar / usar |
|---|---------|----------------------|
| 1 | `opencode-termux.tgz` | `npm install -g --force --allow-scripts=@nemoobc/opencode-termux ./opencode-termux.tgz` (ou da URL: `npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz`) |
| 2 | `opencode-termux-{v}-aarch64.tar.gz` | Bundle offline arm64: mesma pasta do instalador + `sh opencode-termux-installer.sh` (ou `tar xzf ... -C ~/.local/lib/opencode-termux --strip-components=1`) |
| 3 | `opencode-termux-{v}-x86_64.tar.gz` | Igual ao #2 para emulador/PC x64; manual: `./vendor/opencode --version` |
| 4 | `opencode-config.zip` | `unzip opencode-config.zip -d ~/.config/opencode` (não sobrescreve existente) |
| 5 | `opencode-termux-installer.sh` | `sh opencode-termux-installer.sh` — offline (bundle ao lado) ou online; destino Termux `$PREFIX/{lib,bin}`, fora `~/.local/{lib,bin}` |
| 6 | `SHA256SUMS.txt` | `sha256sum -c SHA256SUMS.txt` na pasta dos artefatos |

> **Sempre verifique antes:** `sha256sum -c SHA256SUMS.txt`.

O `.deb` foi removido na v1.20.3 (foco em npm + installer.sh + bundle) e não é mais distribuído; só a release mais recente fica disponível.

---

## ✅ **Verificação e diagnóstico**

```bash
opencode-termux --version   # versão do binário upstream
opencode-termux doctor      # diagnóstico completo do ambiente
opencode-termux version     # versão do pacote + binário
opencode-termux update      # reinstala da GitHub Release mais recente
```

| Saída do doctor | Significado | Ação |
|--------|------|----------|
| ✅ todas as linhas | Saudável | Pode usar |
| ❌ vendor completo | Bundle não existe | `opencode-termux update` |
| ❌ tar disponível | Utilitário faltando | `pkg install tar` |
| ⚠️ plataforma não é android | Fora do Android | Normal em CI/emulador |

---

## 🎯 **Primeiro uso**

```bash
mkdir -p ~/projeto-teste && cd ~/projeto-teste
opencode-termux
```

Config padrão com **modelo `opencode/big-pickle`** (sem API key) em `~/.config/opencode/opencode.json` — o instalador **nunca sobrescreve**. Keybind padrão **Tab = trocar de agente (build ↔ plan)** via `~/.config/opencode/cli.json` (`agent.cycle: tab`, reverso `shift+tab`); se já existir, não sobrescreve.

---

## 🧪 **Testes**

```bash
npm test              # estrutura + unitários (sem downloads grandes)
npm run drill         # drill do instalador offline (bundle falso + rollback)
npm run test:e2e      # E2E completo: bundle + smoke + subcomandos
```

CI: estrutura/unitários + drill offline a cada push; suíte `--e2e` em musl Alpine x64 e ARM64 real (`ubuntu-24.04-arm`).

---

## 🔒 **Segurança**

- v2: **pin sha256 por versão/arquitetura** (obrigatório quando existe, fail-closed) + gzip + ELF antes de executar.
- v1: **sha512** contra o registry npm oficial.
- Staging + smoke + rollback: instalação funcionando nunca é danificada.
- Downloads com retry, backoff e timeout de 10 min/tentativa.
- Binário upstream sem modificação funcional — só string `/update` e `PT_INTERP` (testados no CI).

---

## 📚 **Documentação**

| Arquivo | Descrição |
|------|-----------|
| **[INSTALACAO.md](docs/INSTALACAO.md)** | Guia ponta a ponta: requisitos → instalação → verificação → update/uninstall → troubleshooting → FAQ |
| **[RELEASE-HISTORY.md](RELEASE-HISTORY.md)** | Notas de todas as versões |
| **prebuilt/README.md** | Como recompilar o loader musl custom |

---

## 🛠 **Desenvolvimento e build**

```bash
git clone https://github.com/AngelordX/opencode-termux.git
cd opencode-termux
npm install --allow-scripts=@nemoobc/opencode-termux
./scripts/build-release.sh   # 6 artefatos em ./dist/
```

| Script | Função |
|--------|--------|
| `npm run postinstall` | Instala o bundle vendor |
| `npm test` / `npm run drill` / `npm run test:e2e` | Testes |
| `./scripts/build-release.sh` | Gera os 6 artefatos |
| `./scripts/generate-release-notes.sh` | Notas de release |
| `./scripts/build-install-guide.sh` | Guia completo de instalação |

---

## 📦 **Versões e releases**

[GitHub Releases](https://github.com/AngelordX/opencode-termux/releases) (release mais recente + 6 artefatos) · [RELEASE-HISTORY.md](RELEASE-HISTORY.md)

**Esquema:** `1.20.<patch>`; upstream no campo `opencodeUpstream` do `package.json`. O `sync-upstream` (4x ao dia) valida binários, atualiza pins/versão, faz commit/tag e inicia `release.yml`. Nada vai para o npm. Habilite Actions com **Read and write permissions**. Atualização manual: incremente `version`, crie tag `vX.Y.Z` e envie.

---

## 🤝 **Contribuindo**

Fork → branch → commit convencional (`feat:`/`fix:`/`docs:`/`chore:`) → push → PR. Ideias: docs em `docs/`, otimizar o loader musl, CI/CD.

## 📄 **Licença**

**MIT** — uso, modificação e distribuição livres. Binário oficial do upstream opencode-ai; este pacote só empacota e ajusta loader/wrapper.

## 🔗 **Links**

| Link | Descrição |
|------|-----------|
| [GitHub Repo](https://github.com/AngelordX/opencode-termux) | Código e issues |
| [GitHub Releases](https://github.com/AngelordX/opencode-termux/releases) | Artefatos da release mais recente |
| [Release mais recente](https://github.com/AngelordX/opencode-termux/releases/latest) | Instalação |
| [opencode-ai (upstream)](https://github.com/anomalyco/opencode) | **Fonte original — crédito principal** |
| [opencode.ai](https://opencode.ai) | Docs upstream |
| [Termux F-Droid](https://f-droid.org/en/packages/com.termux/) | O Termux certo (não Play Store) |

---

**Feito com ❤️ para a comunidade Termux/Android** · **Powered by [opencode-ai](https://github.com/anomalyco/opencode) — obrigado, equipe anomalyco!** 🙏

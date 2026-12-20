# 📥 Guia Completo de Instalação — opencode-termux

Guia ponta a ponta: requisitos → instalação → verificação → primeiro uso →
update/uninstall → troubleshooting → FAQ.

---

## 1️⃣ Requisitos

| Precisa | Valor | Como conferir |
|---|---|---|
| Aparelho | Android 9+ **arm64** | `uname -m` no Termux → deve ser `aarch64` |
| Termux | Build **F-Droid / GitHub** — *não* Play Store | veja o [FAQ](#-faq) |
| Espaço | ± 500 MB livres | `df -h $HOME \| tail -1` |
| Rede | Internet estável | o instalador tem retry automático |

> ⚠️ Aparelho arm32 (`uname -m` → `armv7*`/`armv8l`) **não é suportado**: o upstream não oferece binário musl para essa arquitetura.

## 2️⃣ Preparar o Termux

```bash
pkg update -y && pkg upgrade -y
pkg install -y nodejs-lts tar
node --version   # deve ser >= 18
```

## 3️⃣ Instalação

```bash
npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz
```

O instalador baixa o binário oficial do opencode (v2: pin **sha256** + gzip + checagem ELF; v1: **sha512** do registry), prepara loader musl + libstdc++/libgcc, ajusta o DNS sem root e roda um smoke test. O bundle é montado em staging: se falhar, a instalação antiga volta intacta (rollback). Leva ± 1 minuto numa rede normal.

> **Importante (npm ≥ 12):** o npm 12 bloqueia baixar pacote de URL (`EALLOWREMOTE` — liberado por `--allow-remote=root`) e rodar o `postinstall` sem aprovação. **Mesmo com as flags, o npm pode bloquear o `postinstall`** e mostrar um aviso do tipo "install scripts blocked" — isso é esperado, não é erro seu: o pacote instala sem o binário (`vendor/`). Rode `opencode-termux --version` (ou `opencode-termux update`) em seguida que o **auto-heal completa a instalação**. npm antigo ignora as flags.

### Alternativa sem instalação global

```bash
npm exec --yes --allow-remote=root --allow-scripts=@nemoobc/opencode-termux --package=https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz -- opencode-termux --version
```

### Alternativa sem Node / instalação offline

Para celular com dificuldade com `npm` (ou preparar o pacote no PC e transferir):

1. Baixe 2 arquivos das [Releases](https://github.com/AngelordX/opencode-termux/releases):
   - `opencode-termux-installer.sh`
   - `opencode-termux-<versão>-aarch64.tar.gz` (conforme a arquitetura)
2. Coloque **na mesma pasta** e rode:
   ```bash
   sh opencode-termux-installer.sh
   ```

O instalador detecta o bundle offline ao lado dele automaticamente — sem internet, sem Node.js; confira o checksum via `SHA256SUMS.txt`. Sem o bundle ao lado, ele baixa os arquivos sozinho (modo online) e precisa de `curl` ou `wget` instalado: `pkg install curl`.

### **Instalação por artefato (GitHub Releases)**

Todos os arquivos vêm das **[Releases](https://github.com/AngelordX/opencode-termux/releases)**. Troque `{v}` pela versão da release mais recente (ex.: `1.20.36`; só ela fica disponível) e `-aarch64` por `-x86_64` em emulador/PC. **Verifique antes de usar:** `sha256sum -c SHA256SUMS.txt`.

| # | Artefato | Como instalar / usar |
|---|---------|----------------------|
| 1 | `opencode-termux.tgz` | Pacote npm. `npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz` |
| 2 | `opencode-termux-{v}-aarch64.tar.gz` | **Bundle offline arm64.** Mesma pasta do instalador + `sh opencode-termux-installer.sh`. (Manual: `tar xzf ... -C ~/.local/lib/opencode-termux --strip-components=1`) |
| 3 | `opencode-termux-{v}-x86_64.tar.gz` | Bundle offline para emulador/PC x64. Igual ao #2. |
| 4 | `opencode-config.zip` | Só a config padrão. `unzip opencode-config.zip -d ~/.config/opencode` (não sobrescreve `opencode.json` existente). |
| 5 | `opencode-termux-installer.sh` | **Instalador universal.** `sh opencode-termux-installer.sh`. No Termux instala em `$PREFIX/lib/opencode-termux` + `$PREFIX/bin`; fora, em `~/.local/{lib,bin}`. Offline (bundle ao lado) ou online (baixa sozinho). |
| 6 | `SHA256SUMS.txt` | Verificação de integridade: `sha256sum -c SHA256SUMS.txt`. |

Exemplo completo offline:

```bash
# coloque os três arquivos numa pasta e rode:
sha256sum -c SHA256SUMS.txt          # tudo deve dar 'OK'
sh opencode-termux-installer.sh       # usa o bundle -aarch64 ao lado
```

> ⚠️ O artefato `.deb` foi removido desde a v1.20.3 (foco em npm + installer.sh + bundle) e não é mais distribuído; só a release mais recente fica disponível.

## 4️⃣ Verificação

```bash
opencode-termux --version   # ex.: 2.6.4
opencode-termux doctor      # diagnóstico completo do ambiente
```

Como ler o `doctor`:

| Saída | Significado | Ação |
|---|---|---|
| ✅ todas as linhas | saudável | pode usar |
| ❌ vendor completo | bundle ainda não existe | `opencode-termux update` |
| ❌ tar disponível | utilitário faltando | `pkg install tar` |
| ⚠️ plataforma não é android | você está fora do Android | normal em CI/emulador |
| ⚠️ DNS resolv.conf | arquivo ainda não existe | criado automaticamente ao rodar a CLI |

## 5️⃣ Primeiro uso

```bash
mkdir -p ~/projeto-teste && cd ~/projeto-teste
opencode-termux
```

A config padrão já vem com o **modelo `opencode/big-pickle`** (provider opencode-zen) — sem API key, em `~/.config/opencode/opencode.json` (do usuário; o instalador nunca sobrescreve).

Este pacote **não** traz agent/command/skill extras — ambiente limpo, sem conflito com o seu setup.

### Web UI e pairing (login)

`opencode-termux serve` sobe a API + web UI; o serviço em background usa porta própria (veja `opencode-termux service status`). O navegador pede **Server address + Password**:

```bash
opencode-termux pair     # imprime link de uso único (vale 5 min) — abra no navegador e já entra logado
```

A senha do serviço também fica em `~/.local/state/opencode/service.json` (campo `password`). De outro aparelho (celular/PC no mesmo WiFi): `opencode-termux service set hostname 0.0.0.0`, depois use `http://<ip-do-celular>:<porta>`.

Obs.: o serviço iniciado pela TUI desliga junto com ela — para a web UI continuar viva, rode `opencode-termux service start`.

## 6️⃣ Update e uninstall

Depois de enviar as alterações ao seu repositório, habilite GitHub Actions e configure `Settings → Actions → General → Workflow permissions` como `Read and write permissions`. Execute `sync-upstream` uma vez em Actions para gerar a primeira release. As próximas versões serão detectadas e publicadas automaticamente (verificação 4x ao dia).

```bash
opencode-termux update                        # reinstala a última release do GitHub
npm uninstall -g @nemoobc/opencode-termux     # remove o pacote instalado via npm
rm -rf "$PREFIX/lib/opencode-termux"          # (opcional) apaga o bundle local
```

Config e histórico em `~/.config/opencode/` não são tocados no uninstall.

> **Métodos de instalação:** via npm, `update`/`version`/`doctor` são do shim Node; via `installer.sh`, o wrapper shell trata os mesmos comandos (`update` usa npm se existir; sem npm, baixe o instalador da release mais recente e rode de novo).

---

## 🩺 Troubleshooting

| Sintoma | Causa | Solução |
|---|---|---|
| `EALLOWREMOTE` ao instalar | npm ≥ 12 bloqueia tarball por URL | use `--allow-remote=root` no comando de instalação (veja a seção 3) |
| `tar: not found` na instalação | utilitário tar faltando | `pkg install tar` e depois `opencode-termux update` |
| `EACCES` / permission denied | uso indevido de sudo | Termux não tem root — não use `sudo`; erro de postinstall? rode `npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz` |
| Timeout de DNS / host not found | resolv.conf ainda não criado | rode uma vez: `opencode-termux` (cria automaticamente); confira `$PREFIX/etc/resolv.conf` |
| Web UI pede senha / link pair "expired or already used" | senha do serviço não aparece; link é de uso único e vale 5 min | rode `opencode-termux pair` (de novo se expirou); a senha está em `~/.local/state/opencode/service.json` |
| `Exec format error` | CPU não é arm64/x64 | confira `uname -m`; arm32 não é suportado |
| Bundle falha ao baixar várias vezes | rede da operadora instável | tente WiFi / outro DNS; o instalador tenta 3x automaticamente |
| `integridade falhou` na instalação | download corrompido | rode `opencode-termux update` de novo — o hash é reverificado |
| Instalou mas `version` diz binário não instalado / aviso `install-scripts` bloqueado | npm ≥ 12 bloqueou o `postinstall`, então o `vendor/` não baixou | rode `npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz` ou `opencode-termux update` (auto-heal completa o vendor) |
| Erro Node `fetch is not defined` | Node < 18 | `pkg install nodejs-lts` (versão nova) |
| Termux da Play Store crasha/versão velha | build da Play Store descontinuada | migre para a [build F-Droid](https://f-droid.org/en/packages/com.termux/) |

## ❓ FAQ

**Precisa de root?** Não. Tudo roda no espaço do usuário do Termux.

**Por que não proot/chroot como os outros?** Dá, mas o overhead de I/O do proot no celular é grande. Este pacote roda o binário musl direto: mais rápido e econômico em bateria.

**Quais dados ficam salvos?**
- `~/.config/opencode/` — sua config e agents/commands
- `<npm-global>/@nemoobc/opencode-termux/vendor/` — binário + loader (± 200 MB)

**O binário é oficial?** Sim — baixado do CDN oficial opencode.ai (`opencode-linux-*-musl.tar.gz`), verificado por pin sha256 (quando disponível) + gzip + checagem ELF. Este pacote só empacota e ajusta o loader libc para o Termux.

**Funciona em emulador/Waydroid/x64?** Sim — rode manual com `OCX_ARCH=x64 OCX_FORCE=1 node install.mjs`.

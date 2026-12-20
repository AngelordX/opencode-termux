# 📱 opencode-termux

**[opencode](https://opencode.ai) CLI native di Termux/Android — tanpa proot, tanpa root.**

[![release](https://img.shields.io/github/v/release/AngelordX/opencode-termux?color=3B82F6)](https://github.com/AngelordX/opencode-termux/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/AngelordX/opencode-termux/test.yml?label=test&color=22C55E)](.github/workflows/test.yml)
[![platform](https://img.shields.io/badge/platform-Android%20%7C%20Termux-3DDC84)](#)
[![arch](https://img.shields.io/badge/arch-arm64-blue)](#)
[![sync upstream](https://img.shields.io/badge/sync-upstream%20otomatis-C9A227)](.github/workflows/sync-upstream.yml)
[![license](https://img.shields.io/badge/license-MIT-green)](#)

---

## 🙏 **Attribution & Terima Kasih**

### **Source Asli: opencode-ai (anomalyco)**
**opencode-termux HANYA membungkus & menyesuaikan binary resmi opencode-ai** agar jalan native di Termux/Android.

| Komponen | Source | Credit |
|----------|--------|--------|
| **Core CLI** | [opencode-ai](https://github.com/anomalyco/opencode) | 🏆 **FULL CREDIT** |
| **Agent System** | opencode-ai | 🏆 **FULL CREDIT** |
| **LLM Integration** | opencode-ai | 🏆 **FULL CREDIT** |
| **Architecture** | opencode-ai | 🏆 **FULL CREDIT** |
| **Musl Loader Build** | opencode-termux (custom) | nemoobc |
| **Termux Adaptation** | opencode-termux | nemoobc |
| **Offline Installer** | opencode-termux | nemoobc |
| **Automation (CI/CD)** | opencode-termux | nemoobc |

> **opencode-ai** adalah upstream asli — semua inovasi fundamental, arsitektur agent, integrasi LLM, dan core CLI berasal dari **tim opencode-ai (anomalyco)**. Kami hanya menambal agar jalan di Termux (musl libc, interp patch, DNS) dan menambah otomasi (CI sync, installer offline, wrapper).

🔗 **Upstream:** https://github.com/anomalyco/opencode  
📦 **npm:** https://www.npmjs.com/package/opencode-ai  
📖 **Docs:** https://opencode.ai  

---

## 🧹 **Tanpa Agent / Command / Skill Bawaan**

Paket ini **tidak** membundel agent, command, atau skill opencode — biar
lingkungan kamu bersih dan bebas konflik dengan setup sendiri. Kalau butuh,
pasang manual di `~/.config/opencode/`.

> `commands/` tidak ikut di package.json `files[]` — repo ini tidak punya
> command tambahan; `/update` di TUI ditangani langsung oleh wrapper (lihat
> bagian **Update**).

**Config default ikut terpasang:** model `opencode/big-pickle` — **tanpa API key**.

---

## 🔄 **Sync upstream automático**

O workflow `.github/workflows/sync-upstream.yml` verifica diariamente a versão estável de `@opencode/cli` no registry oficial do OpenCode. Quando encontra uma nova versão, baixa os binários oficiais ARM64 e x64, valida gzip e arquitetura ELF, calcula os SHA-256 e atualiza os pins. Depois incrementa a versão deste pacote, registra o histórico, cria uma tag e dispara o build da release neste repositório. Se ainda não houver uma release inicial, o workflow também a cria com o pin configurado.

A distribuição é feita apenas pelas **GitHub Releases de `AngelordX/opencode-termux`**. O workflow não publica no npm e não usa secrets npm. Depois de enviar o fork, habilite Actions e configure Settings → Actions → General → Workflow permissions como **Read and write permissions**. Execute `sync-upstream` manualmente uma vez; ele cria a primeira release se ela ainda não existir. Depois disso, a verificação diária acompanha novas versões automaticamente.

---

## ⬆️ **Update**

O comando instala a versão do pacote publicada na última GitHub Release do seu fork:

```bash
npm install -g --force --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz
# atau:
opencode-termux update
```

> ℹ️ Vale para os dois métodos de instalação: via npm, `update`/`version`/
> `doctor` são tratados pelo shim Node; via `installer.sh`, o wrapper shell
> trata os mesmos comandos (`update` usa npm se existir; sem npm, ele indica
> baixar o installer da release mais recente).

> ℹ️ **`/update` di TUI opencode** adalah command upstream (`upgrade`) yang tidak mengenali paket Termux. Wrapper mengganti pesan error dengan `Update: opencode-termux update`. Untuk memperbarui, jalankan perintah itu di terminal; paket akan diambil dari GitHub Releases milik fork ini.

> ℹ️ **Export sesi ke editor** (keybind `<leader>x`, atau slash `/editor`)
> menulis file sementara lewat `os.tmpdir()` — di Termux artinya `$PREFIX/tmp`,
> susah dijangkau dari home. Wrapper `opencode-termux` mengarahkan `TMPDIR`
> proses opencode ke **`$HOME/.cache/opencode/tmp`** — file mendarat di dalam
> home (gampang dibuka editor/aplikasi Android). File tetap sementara:
> dihapus otomatis saat editor ditutup — simpan (save-as) ke lokasi lain
> bila ingin disimpan permanen. Cek lokasi aktif: `opencode-termux doctor`.

> ℹ️ **Login web UI (`serve`)** — halaman browser meminta *Server address* +
> *Password*. Cara termudah: **`opencode-termux pair`** → buka link
> sekali-pakai (aktif 5 menit) di browser. Password service juga tersimpan di
> `~/.local/state/opencode/service.json`. Dari perangkat lain:
> `opencode-termux service set hostname 0.0.0.0`, lalu pakai
> `http://<ip-hp>:<port>` (port dari `opencode-termux service status`).

---

## 🏗️ **Arsitektur: Kenapa Paket Ini Ada?**

Installer resmi `opencode-ai` gagal di Termux karena:
1. Tidak mengenali `process.platform === "android"`
2. Tidak menyediakan build untuk **Bionic libc** (Termux pakai Bionic, bukan glibc)

**Solusi opencode-termux — tanpa trik aneh:**

```
opencode-termux (Node shim)
   └─ vendor/opencode       ← binary resmi opencode-linux-arm64-musl
        ⤳ PT_INTERP → vendor/ld-musl.so (interp-only, TANPA RPATH)
           libstdc++/libgcc dilayani LD_LIBRARY_PATH=vendor
           (--set-rpath terbukti SIGSEGV untuk binary 200MB+)
```

\* Path `/etc/resolv.conf` & `/etc/hosts` dipatch saat kompilasi menuju `$PREFIX/etc/` sehingga **DNS jalan tanpa root**.

**Kenapa interp-only (bukan invoke loader atau RPATH)?** `patchelf --set-rpath`
menambah/mengubah segment dinamis dan merusakkan binary besar (SIGSEGV —
terbukti di runner x64); invoke-via-loader membuat re-exec server gagal
(`/proc/self/exe` = loader). Solusinya: `--set-interpreter` saja (mengganti
string path yang sudah ada di ELF — tanpa segment baru), libstdc++/libgcc
dipenuhi `LD_LIBRARY_PATH` oleh wrapper. Patch saat install bila native; pada
cross-build (bundle rilis) di-patch saat first-run di perangkat.

**Terus background server-nya?** opencode v2 spawn server background dengan
**re-exec dirinya sendiri** — via loader, re-exec itu gagal
(`cannot load serve`, karena `/proc/self/exe` = loader). Solusinya: binary
di-patch `PT_INTERP`-nya saja ke loader vendor (interp-only, **tanpa RPATH**
— `--set-rpath` terbukti bikin SIGSEGV; lib dipenuhi via `LD_LIBRARY_PATH`).
Patch saat install bila native, atau otomatis saat first-run di perangkat
(`ensurePatched` di `bin/opencode-termux.js`, selalu native, idempoten).
Dengan INTERP benar, binary jalan langsung — re-exec ikut jalan, server
background normal.

**Auto-heal:** Kalau `postinstall` terlewat (mis. `--ignore-scripts`), binary dipasang otomatis saat pertama kali jalan.

**Auto-stop server:** Kalau TUI yang memulai server background, saat exit
(`/exit` / Ctrl-C) server ikut dimatikan otomatis (hemat RAM/baterai). Kalau
server sudah jalan duluan, dibiarkan — tidak membunuh sesi lain.

---

## 📦 **Paket Rilis (6 Artefak — Semua Versi Terpreservasi)**

Setiap rilis (via `release.yml` → `scripts/build-release.sh`) menghasilkan **6 artefak**:

| File | Format | Target | Deskripsi |
|------|--------|--------|-----------|
| `opencode-termux.tgz` | `.tgz` | npm | Package untuk `npm install -g` |
| `opencode-termux-{v}-aarch64.tar.gz` | `.tar.gz` | Termux ARM64 | **Offline bundle lengkap** (vendor musl + binary + source) |
| `opencode-termux-{v}-x86_64.tar.gz` | `.tar.gz` | Emulator/x64 | Offline bundle x64 |
| `opencode-config.zip` | `.zip` | Manual | Config default saja (bebas versi) |
| `opencode-termux-installer.sh` | `.sh` | Universal | **POSIX sh installer** (tanpa Node, offline-capable) |
| `SHA256SUMS.txt` | `.txt` | Verify | Checksum sha256 semua file di atas |

> 💡 **Philosophy:** Artefak bundle dan npm menyimpan versi di dalam rilis/tag; nama file paket npm dan installer dibuat stabil agar mudah dipasang dari rilis terbaru. Riwayat versi tersimpan di GitHub Releases.

---

## 🚀 **Instalasi Cepat**

### **Online (GitHub Releases — recomendado)**
```bash
pkg update && pkg install nodejs-lts tar
npm install -g --force --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz
opencode-termux --version
```

> ⚠️ **Penting (`--allow-scripts`):** npm ≥ 12 bloqueia scripts de
> instalação (`postinstall`) sem aprovação — sem a flag, o pacote instala
> mas o binário (`vendor/`) nunca é baixado, e o npm ainda sai com sucesso.
> A flag `--allow-scripts=@nemoobc/opencode-termux` no comando acima libera
> só este pacote (npm antigo ignora a flag). Se você já instalou sem ela e
> `opencode-termux version` diz que o binário não está instalado, rode o
> comando de instalação acima de novo — ele força a reinstalação completa.

### **Offline (Tanpa Node.js / Tanpa Internet)**
```bash
# 1. Download 2 file dari GitHub Releases:
#    - opencode-termux-installer.sh
#    - opencode-termux-{v}-aarch64.tar.gz
#    - SHA256SUMS.txt (opsional, untuk verifikasi)

# 2. Taruh di folder yang sama, verifikasi:
sha256sum -c SHA256SUMS.txt

# 3. Jalankan installer (POSIX sh, no Node):
sh opencode-termux-installer.sh
```

### **Instalasi Per-Artefak**

Semua file diunduh dari **[GitHub Releases](https://github.com/AngelordX/opencode-termux/releases)** (ganti `{v}` dengan versi, contoh `1.20.20`).

| # | Artefak | Cara Install / Pakai |
|---|---------|----------------------|
| 1 | `opencode-termux.tgz` | Paket npm. `npm install -g --force --allow-scripts=@nemoobc/opencode-termux ./opencode-termux.tgz` (atau simpan lalu `npm install -g --force --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz`) |
| 2 | `opencode-termux-{v}-aarch64.tar.gz` | **Bundle offline arm64.** Taruh di folder sama dengan installer lalu `sh opencode-termux-installer.sh` (atau ekstrak manual: `tar xzf opencode-termux-{v}-aarch64.tar.gz -C ~/.local/lib/opencode-termux --strip-components=1`) |
| 3 | `opencode-termux-{v}-x86_64.tar.gz` | Sama seperti #2, tapi untuk emulator/PC **x64**. Bisa dijalankan manual: `./vendor/opencode --version` |
| 4 | `opencode-config.zip` | **Config default saja.** Ekstrak ke `~/.config/opencode/`: `unzip opencode-config.zip -d ~/.config/opencode` (tidak menimpa `opencode.json` yang sudah ada) |
| 5 | `opencode-termux-installer.sh` | **Installer universal.** `sh opencode-termux-installer.sh`. Baca bundle `-{arch}.tar.gz` di folder yang sama (offline) atau unduh otomatis dari Releases (online). Target instalasi: Termux → `$PREFIX/{lib,bin}`, selain itu → `~/.local/{lib,bin}` |
| 6 | `SHA256SUMS.txt` | **Verifikasi.** Sebelum install, cek keutuhan: `sha256sum -c SHA256SUMS.txt` (jalankan di folder berisi semua file artefak) |

> **Selalu verifikasi dulu:** `sha256sum -c SHA256SUMS.txt` sebelum mengekstrak/menjalankan artefak apa pun yang diunduh.

### **Via .deb (Termux apt)**
```bash
pkg install ./opencode-termux_{v}_aarch64.deb
```
> ⚠️ Artefak `.deb` dihapus pada rilis v1.20.3 — paket kini fokus **npm + installer.sh + bundle tarball**. Kalau kamu butuh `.deb`, arahkan ke rilis lama.

---

## ✅ **Verifikasi & Diagnostik**

```bash
opencode-termux --version   # Versi binary upstream
opencode-termux doctor      # Diagnosis lengkap environment
opencode-termux version     # Info versi paket + binary
opencode-termux update      # reinstala pacote e binário da GitHub Release mais recente
```

**Doctor output interpretation:**
| Output | Arti | Tindakan |
|--------|------|----------|
| ✅ semua baris | Sehat | Lanjut pakai |
| ❌ vendor lengkap | Bundle belum ada | `opencode-termux update` |
| ❌ tar tersedia | Utilitas hilang | `pkg install tar` |
| ⚠️ platform bukan android | Di luar Android | Wajar di CI/emulator |

---

## 🎯 **Pemakaian Pertama**

```bash
mkdir -p ~/project-coba && cd ~/project-coba
opencode-termux
```

**Config default** sudah terpasang otomatis dengan **model `opencode/big-pickle`** — **tanpa API key**.  
Lokasi: `~/.config/opencode/opencode.json` (milik user; installer **tidak pernah menimpa**).

**Keybind default** ikut terpasang: **Tab = switch agent (build ↔ plan)**,
gaya v1. Di opencode v2 defaultnya `shift+tab` (Tab dipakai autocomplete) —
paket ini override lewat `~/.config/opencode/cli.json`:

```json
{
  "$schema": "https://opencode.ai/v2/cli.json",
  "keybinds": {
    "agent.cycle": "tab",
    "agent.cycle.reverse": "shift+tab"
  }
}
```

Tab ganti Build ↔ Plan, Shift+Tab balik. Verifikasi: footer TUI menampilkan
`tab agents`. Kalau `cli.json` user sudah ada, installer **tidak menimpa**.

---

## 🧪 **Testing**

```bash
npm test              # Struktur + unit (cepat, tanpa unduhan besar)
npm run drill         # Drill installer offline (ekstrak bundle palsu + rollback)
npm run test:e2e      # E2E penuh: install bundle + smoke test + subcommand
```

CI GitHub menjalankan:
- Struktur + unit test di setiap push, plus **drill installer offline** (`npm run drill` — tanpa jaringan)
- **Suite penuh `--e2e`** di musl Alpine **x64 dan ARM64 sungguhan** (runner `ubuntu-24.04-arm` — loader musl prebuilt Termux benar-benar dieksekusi; termasuk drill install-gagal-tidak-merusak-vendor)

---

## 🔒 **Keamanan**

- v2 (opencode.ai): **pin sha256 per versi/arsitektur** (`BIN_PINS` — bila pin
  tersedia WAJIB cocok, fail-closed) + verifikasi gzip + cek ELF sebelum exec.
- v1 (npm): tarball diverifikasi **sha512** terhadap metadata resmi registry npm.
- Instalasi ber-staging: vendor lama baru diganti setelah pengganti lolos
  smoke test; gagal → rollback — instalasi yang jalan tidak pernah dirusak.
- Unduhan memakai retry + backoff eksponensial + timeout 10 menit/percobaan.
- Binary upstream tidak dimodifikasi secara fungsional — hanya string pesan
  `/update` & `PT_INTERP` (keduanya diuji di CI e2e).

---

## 📚 **Dokumentasi Lengkap (Termasuk di Setiap Rilis)**

| File | Deskripsi |
|------|-----------|
| **[INSTALASI.md](docs/INSTALASI.md)** | Panduan end-to-end: persyaratan → install → verifikasi → update/uninstall → troubleshooting → FAQ |
| **[RELEASE-HISTORY.md](RELEASE-HISTORY.md)** | Release notes adaptif semua versi (auto-generated) |
| **prebuilt/README.md** | Cara rebuild musl loader custom |

---

## 🛠 **Development & Build**

```bash
# Clone & install deps
git clone https://github.com/AngelordX/opencode-termux.git
cd opencode-termux
npm install --allow-scripts=@nemoobc/opencode-termux

# Build semua artefak rilis (6 format)
./scripts/build-release.sh

# Output di ./dist/
ls -la dist/
```

**Scripts tersedia:**
| Script | Fungsi |
|--------|--------|
| `npm run postinstall` | Install bundle vendor (auto dijalankan npm) |
| `npm test` | Struktur + unit test |
| `npm run drill` | Drill installer offline (bundle palsu + rollback, tanpa jaringan) |
| `npm run test:e2e` | E2E test penuh |
| `./scripts/build-release.sh` | Build 6 artefak rilis |
| `./scripts/generate-release-notes.sh` | Generate release notes adaptive |
| `./scripts/build-install-guide.sh` | Generate panduan instalasi lengkap |

---

## 📦 **Versi & Rilis**

| Link | Deskripsi |
|------|-----------|
| [GitHub Releases](https://github.com/AngelordX/opencode-termux/releases) | **Semua versi** (termasuk lama) + 6 artefak per versi |
| [RELEASE-HISTORY.md](RELEASE-HISTORY.md) | Release notes/riwayat perubahan per versi |

**Skema de versão:** `1.20.<patch>` — o patch sobe a cada sincronização; a versão upstream fica no campo `opencodeUpstream` do `package.json`.

### 🔄 Alur de release automático

O workflow `sync-upstream` monitora a versão mais recente de `@opencode/cli` diariamente. Quando há atualização, ele valida os binários ARM64 e x64, atualiza pins SHA-256 e versão do pacote, faz commit/tag no seu repositório e inicia `release.yml`, que cria seis artefatos nas GitHub Releases. Nada é publicado no npm; não é preciso criar `NPM_TOKEN`.

Para a sincronização automática funcionar, habilite Actions no fork e permita **Read and write permissions** para os workflows. Atualizações manuais de código podem ser publicadas ao incrementar `version` no `package.json`, criar uma tag `vX.Y.Z` e enviá-la ao GitHub.
---

## 🤝 **Kontribusi**

1. Fork & branch
2. Commit conventional (`feat:`, `fix:`, `docs:`, `chore:`)
3. Push & buat PR
4. CI otomatis jalan (test + build)
5. Review & merge

**Ide kontribusi:**
- Perbaiki docs di `docs/`
- Optimasi musl loader build
- CI/CD improvement

---

## 📄 **Lisensi**

**MIT License** — bebas pakai, modifikasi, distribusi.

**Binary opencode resmi** dari upstream opencode-ai — paket ini hanya membungkus + menambal loader/wrapper. Bebas konflik dengan setup agent kamu sendiri.

---

## 🔗 **Link Penting**

| Link | Deskripsi |
|------|-----------|
| [GitHub Repo](https://github.com/AngelordX/opencode-termux) | Source code & issues |
| [GitHub Releases](https://github.com/AngelordX/opencode-termux/releases) | **Semua artefak rilis terpreservasi** |
| [Pacote instalável](https://github.com/AngelordX/opencode-termux/releases/latest) | Instalação pela release mais recente |
| [opencode-ai (Upstream)](https://github.com/anomalyco/opencode) | **Source asli — credit utama** |
| [opencode.ai Docs](https://opencode.ai) | Dokumentasi upstream |
| [Termux F-Droid](https://f-droid.org/en/packages/com.termux/) | Termux yang benar (bukan Play Store) |

---

**Dibangun dengan ❤️ untuk komunitas Termux/Android**  
**Powered by [opencode-ai](https://github.com/anomalyco/opencode) — terima kasih tim anomalyco!** 🙏

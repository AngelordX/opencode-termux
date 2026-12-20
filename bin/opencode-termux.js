#!/data/data/com.termux/files/usr/bin/env node
import { spawnSync } from "child_process"
import fs from "fs"
import os from "os"
import path from "path"
import { fileURLToPath } from "url"
import { patchBinaryMessages } from "../lib/msgpatch.mjs"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, "..")
const vendor = path.join(root, "vendor")
const loader = path.join(vendor, "ld-musl.so")
const bin = path.join(vendor, "opencode")
const PKG = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"))
const PREFIX = process.env.TERMUX_PREFIX || "/data/data/com.termux/files/usr"

function readyAt(pkgRoot) {
  return fs.existsSync(path.join(pkgRoot, "vendor", "ld-musl.so")) &&
    fs.existsSync(path.join(pkgRoot, "vendor", "opencode"))
}

function ready() {
  return readyAt(root)
}

// Auto-heal: se o postinstall foi pulado/bloqueado, instala agora.
// pkgRoot é a pasta DO PACOTE a curar — no update é a instalação global,
// nunca a pasta de onde o comando foi chamado (ex.: um clone do repo).
function healAt(pkgRoot) {
  if (readyAt(pkgRoot)) return true
  console.log("[opencode-termux] vendor ainda não existe — rodando o instalador…")
  const r = spawnSync(process.execPath, [path.join(pkgRoot, "install.mjs")], {
    stdio: "inherit",
    env: process.env,
  })
  if (r.status !== 0 || !readyAt(pkgRoot)) {
    console.error("[opencode-termux] instalação do bundle falhou. Tente manualmente:")
    console.error("  npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz")
    return false
  }
  return true
}

function heal() {
  return healAt(root)
}

// Pasta do pacote na instalação global do npm — é ela que o update instala
// e que precisa ter o vendor curado/verificado.
function globalPackageRoot(env) {
  const candidates = []
  if (process.env.OCX_GLOBAL_ROOT) candidates.push(process.env.OCX_GLOBAL_ROOT)
  const r = spawnSync("npm", ["root", "-g"], { encoding: "utf8", env })
  if (!r.error && r.status === 0 && r.stdout.trim())
    candidates.push(path.join(r.stdout.trim(), "@nemoobc", "opencode-termux"))
  candidates.push(path.join(PREFIX, "lib", "node_modules", "@nemoobc", "opencode-termux"))
  candidates.push("/usr/local/lib/node_modules/@nemoobc/opencode-termux")
  return candidates.find(c => fs.existsSync(path.join(c, "package.json"))) || null
}

// Correção de DNS: o musl do nosso build lê a config do prefixo do Termux —
// garante que o arquivo exista (dá pra escrever sem root).
function ensureDns() {
  try {
    const etc = path.join(PREFIX, "etc")
    fs.mkdirSync(etc, { recursive: true })
    const rc = path.join(etc, "resolv.conf")
    if (!fs.existsSync(rc)) fs.writeFileSync(rc, "nameserver 1.1.1.1\nnameserver 8.8.8.8\n")
    const hh = path.join(etc, "hosts")
    if (!fs.existsSync(hh)) fs.writeFileSync(hh, "127.0.0.1 localhost\n")
  } catch {}
}

function cleanEnv() {
  // O LD_PRELOAD padrão do Termux (libtermux-exec) é feito para Bionic e
  // falha na relocação se for carregado no processo musl — sempre limpo.
  const { LD_PRELOAD, LD_PRELOAD_32BIT, ...rest } = process.env
  return rest
}

// TMPDIR: /tmp di Termux read-only. Juga: <leader>x / /editor (export sesi ke
// editor) menulis file sementara lewat os.tmpdir() — di Termux = $PREFIX/tmp,
// susah dijangkau user. Wrapper mengarahkan TMPDIR proses opencode ke
// $HOME/.cache/opencode/tmp supaya file mendarat di dalam home. (Bukan via
// patch teks biner: modul export = @bytecode — patch teks inert di runtime;
// lihat catatan di lib/msgpatch.mjs.)
function ensureTmp() {
  let home = process.env.HOME || ""
  if (!home) { try { home = os.homedir() } catch {} }
  const t = home ? path.join(home, ".cache", "opencode", "tmp") : path.join(PREFIX, "tmp")
  try { fs.mkdirSync(t, { recursive: true }) } catch {}
  if (fs.existsSync(t)) { process.env.TMPDIR = t; return }
  const f = path.join(PREFIX, "tmp")
  fs.mkdirSync(f, { recursive: true })
  process.env.TMPDIR = f
}

function ocEnv(extra = {}) {
  // LD_LIBRARY_PATH memenuhi libstdc++/libgcc (RPATH dilarang: --set-rpath
  // = SIGSEGV). Hanya untuk anak opencode — process node sendiri tak tersentuh.
  return { ...cleanEnv(), ...extra, LD_LIBRARY_PATH: vendor };
}

function runOc(args, opts = {}) {
  // Exec langsung dulu (binary di-patch PT_INTERP saat install/first-run) —
  // re-exec background server butuh /proc/self/exe = binary opencode.
  // Fallback ke invoke via loader (cukup untuk perintah sekali-jalan).
  const env = ocEnv(opts.env);
  const direct = spawnSync(bin, args, { ...opts, env });
  if (!direct.error) return direct;
  return spawnSync(loader, ["--library-path", vendor, bin, ...args], { ...opts, env });
}

// True bila string PT_INTERP binary sudah menunjuk loader vendor lokal.
// .interp selalu di awal file → cukup baca 64KB pertama (murah, tiap run).
function interpPatched() {
  try {
    const fd = fs.openSync(bin, "r");
    const buf = Buffer.alloc(65536);
    fs.readSync(fd, buf, 0, 65536, 0);
    fs.closeSync(fd);
    return buf.includes(path.join(vendor, "ld-musl.so"));
  } catch { return false; }
}

// Bundle cross-build datang belum di-patch (install.mjs melewati patch saat
// cross). Patch INTERP SAJA di sini — selalu native (jalan di perangkat),
// TANPA --set-rpath (terbukti SIGSEGV). Idempoten: sekali saja.
function ensurePatched() {
  if (!ready() || interpPatched()) return true;
  const patcher = path.join(vendor, "patchelf");
  if (!fs.existsSync(patcher)) return false;
  console.log("[opencode-termux] aplicando patch PT_INTERP para o vendor local (sem RPATH)…");
  const env = ocEnv();
  const r = spawnSync(loader,
    ["--library-path", vendor, patcher, "--set-interpreter", loader, bin],
    { stdio: "ignore", env });
  const v = spawnSync(bin, ["--version"], { encoding: "utf8", env, stdio: ["ignore", "pipe", "ignore"] });
  if (r.error || r.status !== 0 || v.error || v.status !== 0 || !interpPatched()) {
    console.error("[opencode-termux] patch falhou — comandos únicos ainda funcionam, a TUI precisa do binário com patch.");
    return false;
  }
  return true;
}

// Logika /update bawaan ter-compile di binary (deteksi metode + target dari
// API opencode.ai) — tidak bisa diarahkan ke npm @nemoobc/opencode-termux.
// Yang bisa diubah: teks errornya (tabel MSG_PATCHES di lib/msgpatch.mjs,
// re-export agar test mengunci anchor); lokasi file export-ke-editor diatur
// lewat ensureTmp() (TMPDIR → $HOME/.cache/opencode/tmp). Idempoten; hanya
// jalan saat vendor/opencode BARU atau tabel patch berubah (sidik di marker)
// — marker menghindari scan 195MB setiap run; marker mencatat mtime+sidik
// BARU pasca-rename.
const MSG_MARKER = path.join(vendor, ".msg-patched");

function patchUpdateMsg() {
  if (!ready()) return;
  try {
    patchBinaryMessages({
      bin,
      marker: MSG_MARKER,
      log: () => {}, // patch de mensagem é rotina: sem log a cada abertura (warn de drift continua)
      warn: m => console.warn(`[opencode-termux] ⚠️ ${m}`),
    });
  } catch (e) {
    console.error("[opencode-termux] patch da mensagem /update pulado:", e.message);
  }
}

function runBinary(args) {
  ensureTmp();
  ensureDns();
  ensurePatched();
  patchUpdateMsg();
  const env = ocEnv();
  const interactive = args.length === 0 || args[0] === "mini";
  let serverWasRunning = false;
  if (interactive) {
    const s = runOc(["service", "status"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    serverWasRunning = !s.error && s.status === 0 && (s.stdout || "").trim() !== "stopped";
  }
  const r = runOc(args, { stdio: "inherit" });
  if (interactive && !serverWasRunning) {
    runOc(["service", "stop"], { stdio: "ignore", timeout: 15000 });
  }
  if (r.error) {
    console.error("[opencode-termux] falha ao executar o binário:", r.error.message)
    return 1
  }
  const sigExit = { SIGINT: 130, SIGQUIT: 131, SIGTERM: 143 }
  return r.status ?? sigExit[r.signal] ?? 1
}

async function cmdUpdate() {
  const rawRepo = PKG.repository?.url || "https://github.com/AngelordX/opencode-termux"
  const match = rawRepo.match(/github\.com[:/]([^/]+\/[^/#]+?)(?:\.git)?(?:#.*)?$/i)
  const repo = match ? match[1] : "AngelordX/opencode-termux"
  const tarball = `https://github.com/${repo}/releases/latest/download/opencode-termux.tgz`
  console.log(`[opencode-termux] atualizando pelo GitHub Releases: ${repo}`)
  const env = { ...process.env }
  delete env.LD_PRELOAD
  delete env.LD_PRELOAD_32BIT
  // --allow-remote=root: npm >= 12 recusa tarball por URL (EALLOWREMOTE)
  // sem essa liberação. --allow-scripts: npm >= 12 bloqueia o postinstall
  // sem aprovação e sai com código 0 mesmo sem baixar o binário; a flag
  // libera só este pacote (npm antigo ignora flags desconhecidas).
  // --force: força reinstalar mesmo se a versão já for a mais recente.
  const installArgs = ["install", "-g", "--force", "--allow-remote=root",
    "--allow-scripts=@nemoobc/opencode-termux", tarball]
  const r = spawnSync("npm", installArgs, { stdio: "inherit", env })
  if (r.error || r.status !== 0) {
    console.error("[opencode-termux] ❌ update falhou. Verifique internet e execute: pkg install nodejs-lts")
    console.error(`[opencode-termux] pacote: ${tarball}`)
    return 1
  }
  // npm pode sair 0 sem rodar o postinstall (script bloqueado) ou sem
  // reinstalar a mesma versão — só é sucesso se o vendor DA INSTALAÇÃO
  // GLOBAL existir de fato. Curar/verificar `root` aqui era o bug: rodando
  // de um clone, o heal instalava o vendor no clone e a global ficava sem.
  const globalRoot = globalPackageRoot(env)
  if (!globalRoot) {
    console.error("[opencode-termux] ❌ update incompleto: não achei o pacote na instalação global do npm.")
    console.error("[opencode-termux] Rode manualmente no Termux:")
    console.error(`  npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux ${tarball}`)
    return 1
  }
  if (!readyAt(globalRoot)) {
    console.log("[opencode-termux] vendor ausente após o npm — tentando instalar o binário (auto-heal)…")
    healAt(globalRoot)
  }
  if (!readyAt(globalRoot)) {
    console.error("[opencode-termux] ❌ update incompleto: o pacote instalou, mas o binário (vendor/) não existe.")
    console.error("[opencode-termux] Rode manualmente no Termux:")
    console.error(`  npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux ${tarball}`)
    return 1
  }
  console.log("[opencode-termux] ✅ update concluído — confira com 'opencode-termux version'.")
  return 0
}

function cmdDoctor() {
  let critical = 0
  const cek = (name, fn, { crit = true } = {}) => {
    try {
      const info = fn()
      console.log(`✅ ${name}${info ? ` — ${info}` : ""}`)
    } catch (e) {
      if (crit) critical++
      console.log(`${crit ? "❌" : "⚠️ "} ${name} — ${e.message}`)
    }
  }

  console.log(`[opencode-termux] doctor v${PKG.version} (upstream ${PKG.opencodeUpstream})`)
  cek("plataforma", () => {
    if (process.platform !== "android") throw new Error(`process.platform=${process.platform} (não é android)`)
    return "android"
  }, { crit: false })
  cek("arquitetura", () => {
    if (process.arch !== "arm64" && process.arch !== "x64") throw new Error(`${process.arch} não suportada`)
    return process.arch
  })
  cek("node >= 18", () => {
    const [M] = process.versions.node.split(".").map(Number)
    if (M < 18) throw new Error(`node ${process.versions.node}`)
    return process.versions.node
  })
  cek("tar disponível", () => {
    const r = spawnSync("tar", ["--version"], { stdio: "ignore" })
    if (r.error || r.status !== 0) throw new Error("não encontrado — pkg install tar")
  })
  cek("vendor completo", () => {
    if (!ready()) throw new Error("vendor/ incompleto — rode 'opencode-termux update'")
    return `${fs.readdirSync(vendor).length} arquivos`
  })
  cek("DNS resolv.conf", () => {
    const rc = path.join(PREFIX, "etc", "resolv.conf")
    if (!fs.existsSync(rc)) throw new Error(`${rc} ausente`)
    return "presente"
  }, { crit: false })
  cek("TMPDIR (exportar sessão para o editor)", () => {
    ensureTmp()
    if (!fs.existsSync(process.env.TMPDIR || "")) throw new Error(String(process.env.TMPDIR))
    return process.env.TMPDIR
  }, { crit: false })
  cek("rede do registry npm", () => {
    const r = spawnSync(process.execPath, ["-e", "fetch('https://registry.npmjs.org/-/ping').then(r=>{if(!r.ok)process.exit(1)})"], {
      timeout: 10000,
    })
    if (r.status !== 0) throw new Error("registry inacessível")
  }, { crit: false })
  cek("binário opencode", () => {
    if (!ready()) throw new Error("binário ainda não instalado")
    const out = runOc(["--version"], {
      encoding: "utf8",
      env: cleanEnv(),
    })
    if (out.error || out.status !== 0) throw new Error("falha ao executar")
    return out.stdout.trim()
  })

  console.log(critical === 0 ? "[opencode-termux] ✅ todos os componentes críticos saudáveis" : `[opencode-termux] ❌ ${critical} problema(s) crítico(s)`)
  return critical === 0 ? 0 : 1
}

function cmdVersion() {
  if (!ready()) {
    console.log(`opencode-termux v${PKG.version} (upstream opencode ${PKG.opencodeUpstream}, binário não instalado)`)
    console.error("[opencode-termux] ❌ binário/vendor ausente — a instalação não completou (postinstall pode ter sido bloqueado).")
    console.error("[opencode-termux] Corrija com: opencode-termux update")
    console.error("  ou: npm install -g --force --allow-remote=root --allow-scripts=@nemoobc/opencode-termux https://github.com/AngelordX/opencode-termux/releases/latest/download/opencode-termux.tgz")
    return 1
  }
  let binVer = "(não responde)"
  const out = runOc(["--version"], {
    encoding: "utf8",
    env: cleanEnv(),
  })
  if (!out.error && out.status === 0 && out.stdout.trim()) binVer = out.stdout.trim()
  console.log(`opencode-termux v${PKG.version} (upstream opencode ${PKG.opencodeUpstream}, binário ${binVer})`)
  return binVer === "(não responde)" ? 1 : 0
}

// Perintah-perintah yang SAH sebagai argumen pertama opencode (selain path/folder
// project). Argumen bareword lain yang bukan path = salah ketik → tolak ramah,
// supaya tidak jatuh ke chdir ENOENT yang membingungkan dari binary opencode.
const KNOWN_ARGS = new Set([
  "mini", "run", "serve", "auth", "agents", "agent", "models", "debug",
  "uninstall", "reset", "telemetry", "open", "restore", "menu",
  // "pair" = jalur login web UI (link sekali-pakai) yang dirujuk halaman
  // login serve; sisanya subcommand asli binary — jangan dihapus tanpa cek
  // `vendor/opencode --help`.
  "pair", "session", "service", "stats", "plugin", "mcp", "api", "acp", "reload",
])

function looksLikePath(a) {
  return a.includes("/") || a === "." || a === ".." || fs.existsSync(a)
}

function looksLikeFlag(a) {
  return a.startsWith("-")
}

// Subcommand bawaan wrapper não aceita argumentos extras — tolak ramah
// supaya salah ketik (mis. `update --force`) tidak diabaikan diam-diam.
function rejectExtra(cmd, extra) {
  if (extra.length === 0) return false
  console.error(`[opencode-termux] '${cmd}' não aceita argumentos extras: ${extra.join(" ")}`)
  console.error("Veja os comandos: 'opencode-termux help'")
  return true
}

async function main() {
  const arg = process.argv[2]
  const extra = process.argv.slice(3)
  if (arg === "update" || arg === "upgrade") {
    if (rejectExtra(arg, extra)) process.exit(2)
    process.exit(await cmdUpdate())
  }
  if (arg === "doctor") {
    if (rejectExtra(arg, extra)) process.exit(2)
    process.exit(cmdDoctor())
  }
  if (arg === "version") {
    if (rejectExtra(arg, extra)) process.exit(2)
    process.exit(cmdVersion())
  }
  if (arg === "help" || arg === "--help" || arg === "-h") {
    console.log(`opencode-termux v${PKG.version}
uso:
  opencode-termux [opsi/path]      roda a CLI do opencode (argumentos repassados)
  opencode-termux update|upgrade   atualiza pelas GitHub Releases do fork
  opencode-termux doctor           diagnóstico do ambiente e do bundle
  opencode-termux version          versão do pacote + binário
  opencode-termux pair             link de uso único para login na web UI (serve)`)
    process.exit(0)
  }
  if (arg !== undefined && !looksLikeFlag(arg) && !looksLikePath(arg) && !KNOWN_ARGS.has(arg)) {
    console.error(`[opencode-termux] comando desconhecido: '${arg}'`)
    console.error("Veja os comandos: 'opencode-termux help' — ou passe o caminho de uma pasta de projeto válida.")
    process.exit(1)
  }
  if (!heal()) process.exit(1)
  process.exit(runBinary(process.argv.slice(2)))
}

main().catch(e => {
  console.error("[opencode-termux]", e.message)
  process.exit(1)
})

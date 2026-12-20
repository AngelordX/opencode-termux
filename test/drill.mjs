#!/usr/bin/env node
/**
 * Drill installer offline — menjalankan scripts/installer.sh TANPA Node e
 * TANPA rede, usando um bundle simulado.
 *
 * O ambiente pai simula o LD_PRELOAD incompatível do termux-exec. O loader e o
 * patcher de teste exigem LD_PRELOAD vazio; o binário também exige que o
 * patcher tenha configurado o PT_INTERP simulado para o loader local.
 *
 * Cenários:
 *  1. instalação offline limpa → patcher, validação direta e smoke passam
 *  2. wrapper limpa LD_PRELOAD e executa OpenCode via loader configurado
 *  3. bundle corrompido falha e rollback restaura a instalação anterior
 *  4. nenhum diretório temporário/staging é deixado para trás
 *
 * Execute: npm run drill
 */
import fs from "fs"
import path from "path"
import { spawnSync, execFileSync } from "child_process"
import { fileURLToPath } from "url"

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
let pass = 0, fail = 0
const ok = (cond, msg) => { if (!cond) throw new Error(msg) }
const t = (name, fn) => {
  try { fn(); console.log(`✅ ${name}`); pass++ }
  catch (e) { console.log(`❌ ${name}\n   └─ ${e.message}`); fail++ }
}

const VER = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version
const ARCH = process.arch === "arm64" ? "aarch64" : "x86_64"
const SB = fs.mkdtempSync(path.join(root, ".build-drill-"))
const LIB = path.join(SB, "lib", "opencode-termux")
const BINDIR = path.join(SB, "bin")
const TEST_LD_PRELOAD = "/data/data/com.termux/files/usr/lib/libtermux-exec-ld-preload.so"

console.log(`🔩 drill installer offline — sandbox ${path.basename(SB)} (${ARCH}), LD_PRELOAD ativo no pai`)

const ENV = {
  ...process.env,
  OCX_LIBDIR: LIB, OCX_BINDIR: BINDIR,
  TERMUX_PREFIX: path.join(SB, "usr"), TMPDIR: path.join(SB, "tmp"),
  LD_PRELOAD: TEST_LD_PRELOAD,
}
fs.mkdirSync(ENV.TMPDIR, { recursive: true })

// Binário de teste sem marcador PT_INTERP no texto. O patcher grava o caminho
// esperado em um arquivo lateral para representar, no drill, o patch do ELF.
const fakeBody = () => `#!/bin/sh
if [ "$1" = "--version" ]; then
  EXPECTED_INTERP="$(dirname "$0")/ld-musl.so"
  ACTUAL_INTERP="$(cat "$0.interp" 2>/dev/null || true)"
  [ "$ACTUAL_INTERP" = "$EXPECTED_INTERP" ] || { echo "PT_INTERP não configurado" >&2; exit 42; }
  [ -z "\${LD_PRELOAD:-}" ] || { echo "LD_PRELOAD vazou para OpenCode" >&2; exit 43; }
  [ "$LD_LIBRARY_PATH" = "$(dirname "$0")" ] || { echo "LD_LIBRARY_PATH incorreto" >&2; exit 44; }
  echo "opencode v2.4.5"
  exit 0
fi
echo "DRILL_LD_LIBRARY_PATH=$LD_LIBRARY_PATH"
echo "DRILL_LD_PRELOAD=\${LD_PRELOAD-unset}"
exit 0
`

const fakeLoader = `#!/bin/sh
[ -z "\${LD_PRELOAD:-}" ] || { echo "LD_PRELOAD vazou para loader musl" >&2; exit 81; }
[ "$1" = "--library-path" ] || { echo "argumentos do loader incorretos" >&2; exit 82; }
LIBRARY_PATH=$2
shift 2
LD_LIBRARY_PATH="$LIBRARY_PATH" exec "$@"
`

const fakePatcher = `#!/bin/sh
[ -z "\${LD_PRELOAD:-}" ] || { echo "LD_PRELOAD vazou para patchelf" >&2; exit 91; }
[ -n "\${LD_LIBRARY_PATH:-}" ] || { echo "LD_LIBRARY_PATH ausente no patchelf" >&2; exit 92; }
[ "$1" = "--set-interpreter" ] || { echo "opção do patchelf incorreta" >&2; exit 93; }
[ "$2" = "$(dirname "$0")/ld-musl.so" ] || { echo "loader informado incorreto" >&2; exit 94; }
printf '%s\\n' "$2" > "$3.interp"
`

function makeBundle({ corrupt = false } = {}) {
  const stage = path.join(SB, "stage")
  fs.rmSync(stage, { recursive: true, force: true })
  const pkgDir = path.join(stage, "opencode-termux")
  fs.mkdirSync(path.join(pkgDir, "vendor"), { recursive: true })
  fs.mkdirSync(path.join(pkgDir, "bin"), { recursive: true })
  const oc = corrupt ? "#!/bin/sh\necho bundle-corrompido >&2\nexit 1\n" : fakeBody()
  const loader = corrupt ? "#!/bin/sh\nexit 1\n" : fakeLoader
  const patcher = corrupt ? "#!/bin/sh\nexit 1\n" : fakePatcher
  fs.writeFileSync(path.join(pkgDir, "vendor", "opencode"), oc)
  fs.writeFileSync(path.join(pkgDir, "vendor", "ld-musl.so"), loader)
  fs.writeFileSync(path.join(pkgDir, "vendor", "patchelf"), patcher)
  for (const f of ["opencode", "ld-musl.so", "patchelf"])
    fs.chmodSync(path.join(pkgDir, "vendor", f), 0o755)
  const bundle = path.join(SB, `opencode-termux-${VER}-${ARCH}.tar.gz`)
  execFileSync("tar", ["czf", bundle, "-C", stage, "opencode-termux"])
  return bundle
}

// Installer de release: substitui @VERSION@ como faz build-release.sh.
const tpl = fs.readFileSync(path.join(root, "scripts", "installer.sh"), "utf8")
fs.writeFileSync(path.join(SB, "installer.sh"), tpl.split("@VERSION@").join(VER))

const runInstaller = () =>
  spawnSync("sh", [path.join(SB, "installer.sh")], { env: ENV, encoding: "utf8" })
const wrap = (...args) =>
  spawnSync("sh", [path.join(BINDIR, "opencode-termux"), ...args], { env: ENV, encoding: "utf8" })

makeBundle()

t("instalação offline com LD_PRELOAD no pai: patcher e validação direta passam", () => {
  const r = runInstaller()
  ok(r.status === 0, `installer exit ${r.status}\n${r.stdout}\n${r.stderr}`)
  ok(/modo offline/.test(r.stdout), "bundle offline não foi usado")
  ok(/binário com patch/.test(r.stdout), "a etapa PT_INTERP não confirmou o patch")
  ok(fs.existsSync(path.join(LIB, ".interp-patched")), "marker .interp-patched não foi criado")
  const interp = fs.readFileSync(path.join(LIB, "vendor", "opencode.interp"), "utf8").trim()
  ok(interp === path.join(LIB, "vendor", "ld-musl.so"), `PT_INTERP simulado incorreto: ${interp}`)
})

t("wrapper: limpa LD_PRELOAD e retorna opencode v2.4.5", () => {
  const r = wrap("--version")
  ok(r.status === 0, `wrapper exit ${r.status}: ${r.stdout}\n${r.stderr}`)
  ok(/opencode v2\.4\.5/.test(r.stdout), `versão incorreta: ${r.stdout.trim()}`)
})

t("wrapper: mantém LD_LIBRARY_PATH no vendor e LD_PRELOAD vazio", () => {
  const r = wrap()
  ok(r.status === 0, `wrapper exit ${r.status}: ${r.stderr}`)
  ok(r.stdout.includes(`DRILL_LD_LIBRARY_PATH=${LIB}/vendor`), `LD_LIBRARY_PATH incorreto: ${r.stdout.trim()}`)
  ok(r.stdout.includes("DRILL_LD_PRELOAD="), `LD_PRELOAD não foi limpo: ${r.stdout.trim()}`)
})

t("bundle corrompido: falha e rollback preserva instalação anterior", () => {
  makeBundle({ corrupt: true })
  const r = runInstaller()
  ok(r.status !== 0, "installer com bundle corrompido deveria falhar")
  ok(/restaurada/.test(r.stdout + r.stderr), "não houve mensagem de rollback")
  const v = wrap("--version")
  ok(v.status === 0 && /opencode v2\.4\.5/.test(v.stdout), "instalação anterior não sobreviveu ao rollback")
})

t("rollback e instalação não deixam staging residual", () => {
  ok(!fs.existsSync(LIB + ".new"), "LIBDIR.new ficou no disco")
  ok(!fs.existsSync(LIB + ".old"), "LIBDIR.old ficou no disco")
  ok(!fs.existsSync(path.join(LIB, "vendor", "opencode.interp")) || fs.existsSync(path.join(LIB, ".interp-patched")), "estado do bundle restaurado é inconsistente")
})

console.log(`\n${"=".repeat(50)}\ndrill: ${pass} aprovados, ${fail} falhas`)
if (process.env.DRILL_KEEP === "1") console.log(`sandbox preservado: ${SB}`)
else fs.rmSync(SB, { recursive: true, force: true })
if (fail > 0) process.exit(1)

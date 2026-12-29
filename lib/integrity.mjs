/**
 * Verifikasi integritas file:
 *  - sha512 format registry npm ("sha512-<base64>") untuk paket v1.
 *  - sha256 hex + pin per versi/arsitektur untuk tarball opencode.ai v2
 *    (CDN tidak menyediakan checksum — pin di repo ini adalah satu-satunya
 *    acuan; bila pin ada → WAJIB cocok (fail-closed), bila tidak ada → skip).
 *  - verifikasi ELF minimal (magic/class/endian/machine) sebelum exec binary.
 */
import crypto from "crypto"
import fs from "fs"

export const expectedFromRegistry = (packument, version) => {
  const dist = packument?.versions?.[version]?.dist
  return dist?.integrity?.startsWith("sha512-") ? dist.integrity.slice(7) : null
}

export function verifySha512(filePath, expectedB64) {
  if (!expectedB64) throw new Error("tidak ada hash acuan (integrity) dari registry")
  const h = crypto.createHash("sha512")
  h.update(fs.readFileSync(filePath))
  const got = h.digest("base64")
  const a = Buffer.from(got)
  const b = Buffer.from(expectedB64)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error(`integritas gagal: file ≠ sha512 registry (${filePath})`)
  }
  return true
}

export const sha256File = (filePath) =>
  crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex")

export function verifySha256(filePath, expectedHex, label = "binary") {
  const got = sha256File(filePath)
  if (got !== expectedHex) {
    throw new Error(
      `integritas ${label} gagal: sha256 tidak cocok dengan pin\n` +
      `  diharapkan: ${expectedHex}\n  didapat:    ${got} (${filePath})`)
  }
  return true
}

/**
 * Pin sha256 tarball opencode.ai v2 (per versi/arsitektur) — dihitung dari
 * unduhan nyata CDN. Tidak ada di pin → verifikasi hanya gzip+ukuran.
 */
export const BIN_PINS = {
  "2.0.21/arm64": "2b91209518e7ee8b4e21022fa4a6f93b2f2514897cf125b0caf85979c997a97a",
  "2.0.30/arm64": "ff021dca8e4127154596324f2f5a82a5b8983fb530daf803dcf8140a149f3e19",
  "2.4.5/arm64": "77e69cecf73860933f9b6ef2f5950fb93c54a81ab8fa85908ca01f5167db9af5",
  "2.4.5/x64": "1e6462599dc1ba45bd94a5c8a30b7a58939a1296ef801512f962cdd1758ed546",
  "2.4.6/arm64": "24f69fdbc9ec6f407cc13ca62cdf4bc7b2bb44cfca1e48909495a677be7fbc6c",
  "2.4.6/x64": "3261f89b9e0a034b5718de4e507d4d7c9169dcfad811a1bb0dac491c37e14f93",
  "2.5.1/arm64": "befa94dd732dbb13cfc10c01bb5c84cba25885ee82b4fa8edf656d6958ff96d7",
  "2.5.1/x64": "f63eb18f629813fa5a79585c054964bbb85d28423a70ca2602d1949b43c16ed2",
  "2.6.0/arm64": "3730ad4390ec5de4848eb852618a1d00fab6939f5f170639af98735bfb913817",
  "2.6.0/x64": "aaccf0335b2a22d6815aafcd968c0f59d611e132b6908e047490fc66e1ba4b0f",
  "2.6.4/arm64": "a6a3550d8d43f33e8060be859e170cba998dda924fcc870179f0a161f05f6776",
  "2.6.4/x64": "44dce88b7c3c451a78b082c430b2a554fa3abcd55df67f09fb0c3a0f45fda401",
  "2.6.5/arm64": "7b8361032ec25a5b43f7dcbcedc27fbc7a4f23a5a87f7b03e74da7bf2e952614",
  "2.6.5/x64": "d96aabf6de7f2cb4b2b80dd4124e2b2d57e23960f672cf051e7875cb0b3865aa",
  "2.6.6/arm64": "adeb76353e16f91794f16ee5c3c7caf547d3af40d598fe6e85a7b4256a9f9ee4",
  "2.6.6/x64": "117d1541f8474e1d0f3d1eac39e021d2797edd445f57a27ced0489a1dcab5ac3",
  "2.6.7/arm64": "5395ecbc685f6ead39d783c8fbb9cbdd0fbbd09b6435283e1ca7cb15f96074cc",
  "2.6.7/x64": "18c3cc58bf2b81da9722d435e7af45609d194b3a504dc2cbf5806785176451a6",
  "2.7.0/arm64": "f20b75477ccf5240b260adece64540e8b597f7999ee1ff7c0eee8fa029814202",
  "2.7.0/x64": "36e0e3b5ab6675c37cbbb5311b46c295526e64d3bff998725e2dffe44f352383",
}

export const pinFor = (version, arch) => BIN_PINS[`${version}/${arch}`] || null

/** verifikasi ELF minimal: magic, 64-bit, little-endian, machine sesuai arch */
export function verifyElf(filePath, arch) {
  const want = { arm64: 0xb7, x64: 0x3e }[arch]
  if (!want) throw new Error(`arsitektur ${arch} tidak dikenal untuk cek ELF`)
  const fd = fs.openSync(filePath, "r")
  const buf = Buffer.alloc(64)
  try { fs.readSync(fd, buf, 0, 64, 0) } finally { fs.closeSync(fd) }
  if (buf.subarray(0, 4).toString("latin1") !== "\x7fELF") throw new Error(`bukan ELF: ${filePath}`)
  if (buf[4] !== 2) throw new Error(`ELF bukan 64-bit (class=${buf[4]}): ${filePath}`)
  if (buf[5] !== 1) throw new Error(`ELF bukan little-endian (data=${buf[5]}): ${filePath}`)
  const machine = buf.readUInt16LE(0x12)
  if (machine !== want) throw new Error(`ELF machine 0x${machine.toString(16)} ≠ ${arch} (0x${want.toString(16)}): ${filePath}`)
  return true
}

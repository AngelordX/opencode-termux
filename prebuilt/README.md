# Guia para recompilar o loader musl prebuilt

O arquivo `ld-musl-aarch64-termux.so` é um loader musl customizado com patch para:
- Ler `/etc/resolv.conf` e `/etc/hosts` de `$PREFIX/etc/` (prefixo do Termux)
- Não de `/etc/` (exigiria root)

## Como recompilar

### Pré-requisitos
- Host Linux (pode ser WSL, VM ou CI)
- Docker instalado
- `aarch64-linux-musl` toolchain

### Passos do build

```bash
# 1. Clone o repo do musl (versão compatível com Alpine 3.21+)
git clone https://git.musl-libc.org/git/musl
cd musl
git checkout v1.2.5  # ou a tag usada pelo Alpine no CDN mais recente (v3.2x)

# 2. Patch em src/internal/dynlink.c para trocar os caminhos de resolv.conf e hosts
# Ache as linhas que definem RESOLV_CONF e HOSTS_PATH e troque por:
# #define RESOLV_CONF "/data/data/com.termux/files/usr/etc/resolv.conf"
# #define HOSTS_PATH  "/data/data/com.termux/files/usr/etc/hosts"

# 3. Build com cross-compiler aarch64
./configure --prefix=/out --target=aarch64-linux-musl --disable-shared
make -j$(nproc)
make install

# 4. Ambil ld-musl-aarch64.so.1 dari /out/lib/
# Rename ke ld-musl-aarch64-termux.so
cp /out/lib/ld-musl-aarch64.so.1 ../prebuilt/ld-musl-aarch64-termux.so
chmod +x ../prebuilt/ld-musl-aarch64-termux.so
```

### Alternativa: build via Docker (mais limpo)

```dockerfile
# Dockerfile.build-musl
FROM alpine:3.21 AS builder
RUN apk add --no-cache build-base linux-headers git
WORKDIR /musl
RUN git clone https://git.musl-libc.org/git/musl . && git checkout v1.2.5
# Aplique o patch aqui (sed ou arquivo de patch)
RUN sed -i 's|/etc/resolv.conf|/data/data/com.termux/files/usr/etc/resolv.conf|g' src/internal/dynlink.c
RUN sed -i 's|/etc/hosts|/data/data/com.termux/files/usr/etc/hosts|g' src/internal/dynlink.c
RUN ./configure --prefix=/out --target=aarch64-linux-musl --disable-shared && make -j$(nproc) && make install

FROM scratch
COPY --from=builder /out/lib/ld-musl-aarch64.so.1 /ld-musl-aarch64-termux.so
```

```bash
docker build -f Dockerfile.build-musl -t musl-builder .
docker create --name temp musl-builder
docker cp temp:/ld-musl-aarch64-termux.so ./prebuilt/ld-musl-aarch64-termux.so
docker rm temp
```

### Verificação

```bash
# Confira o ELF
file prebuilt/ld-musl-aarch64-termux.so
# Output: ELF 64-bit LSB shared object, ARM aarch64, version 1 (SYSV), dynamically linked

# Confira as strings do patch
strings prebuilt/ld-musl-aarch64-termux.so | grep -E 'resolv.conf|hosts'
# Deve aparecer o caminho do prefixo do Termux
```

### Notas
- Este loader é **só para ARM64 (aarch64)**. Para x64, o install.mjs pega automaticamente do minirootfs Alpine.
- Se o Alpine subir de versão major (ex.: 3.22), pode ser preciso recompilar o loader para compatibilidade.
- Salve o binário gerado em `prebuilt/ld-musl-aarch64-termux.so` e commite.
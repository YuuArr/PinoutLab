# Lingkungan GitHub Codespaces untuk menyalakan server kompilasi saat demo.
# Toolchain sama dengan compiler/Dockerfile (Ubuntu 24.04), yang dipakai tes dan precompile.
FROM node:22-bookworm-slim AS node

FROM mcr.microsoft.com/devcontainers/base:ubuntu-24.04
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends emscripten gcc-avr avr-libc arduino-core-avr binutils-avr \
 && rm -rf /var/lib/apt/lists/*

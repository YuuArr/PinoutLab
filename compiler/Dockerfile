# Server kompilasi Rangkai (port dari $PORT, bawaan 7860).
# Ubuntu 24.04 dipilih agar versi emscripten dan avr-gcc sama dengan yang dipakai tes.
FROM node:22-bookworm-slim AS node

FROM ubuntu:24.04
COPY --from=node /usr/local/bin/node /usr/local/bin/node

RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends emscripten gcc-avr avr-libc arduino-core-avr binutils-avr \
 && rm -rf /var/lib/apt/lists/*

# Berjalan sebagai uid 1000, bukan root. Image Ubuntu sudah punya pengguna "ubuntu" dengan uid itu.
RUN userdel -r ubuntu \
 && useradd -m -u 1000 rangkai \
 && install -d -o rangkai -g rangkai /home/rangkai/app /home/rangkai/build
USER rangkai
ENV HOME=/home/rangkai RANGKAI_BUILD_DIR=/home/rangkai/build PORT=7860 NODE_ENV=production
WORKDIR /home/rangkai/app
COPY --chown=rangkai:rangkai . .

# Bangun SDK ESP32 dan core Arduino sekali saat image dibuat, agar kompilasi pertama cepat.
RUN node -e "import('./compile.mjs').then(async (m) => { for (const [b, s] of [['esp32', 'void setup(){}\nvoid loop(){}\n'], ['uno', 'void setup(){}\nvoid loop(){}\n']]) { const r = await m.compile(b, s); if (!r.ok) { console.error(b, JSON.stringify(r.errors)); process.exit(1); } } })"

EXPOSE 7860
CMD ["node", "server.mjs"]

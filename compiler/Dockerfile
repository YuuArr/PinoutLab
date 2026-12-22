# Server kompilasi Rangkai untuk Hugging Face Spaces (SDK Docker, port 7860).
FROM node:22-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends emscripten gcc-avr avr-libc arduino-core-avr binutils-avr \
 && rm -rf /var/lib/apt/lists/*

# Spaces menjalankan kontainer sebagai uid 1000.
RUN useradd -m -u 1000 rangkai || true
USER 1000
ENV HOME=/home/rangkai RANGKAI_BUILD_DIR=/home/rangkai/build PORT=7860 NODE_ENV=production
WORKDIR /home/rangkai/app
COPY --chown=1000 . .

# Bangun SDK ESP32 dan core Arduino sekali saat image dibuat, agar kompilasi pertama cepat.
RUN node -e "import('./compile.mjs').then(async (m) => { for (const [b, s] of [['esp32', 'void setup(){}\nvoid loop(){}\n'], ['uno', 'void setup(){}\nvoid loop(){}\n']]) { const r = await m.compile(b, s); if (!r.ok) { console.error(b, JSON.stringify(r.errors)); process.exit(1); } } })"

EXPOSE 7860
CMD ["node", "server.mjs"]

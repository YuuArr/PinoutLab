#!/usr/bin/env bash
# Menyalakan server kompilasi di port 7860 setiap kali codespace dinyalakan.
# Log: /tmp/rangkai-compiler.log
cd "$(dirname "$0")/../compiler"
pkill -f "node server.mjs" 2>/dev/null || true
nohup node server.mjs > /tmp/rangkai-compiler.log 2>&1 &
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:7860/health > /dev/null 2>&1; then
    echo "Server kompilasi menyala di port 7860. Jadikan port 7860 Public di tab PORTS."
    exit 0
  fi
  sleep 1
done
echo "Server kompilasi belum menjawab. Lihat /tmp/rangkai-compiler.log" >&2

#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js belum terpasang. Download versi LTS di https://nodejs.org lalu jalankan file ini lagi."
  open https://nodejs.org
  read -p "Tekan Enter untuk menutup..."
  exit 1
fi
echo "Aanjutawan Tiket sedang berjalan. JANGAN tutup jendela ini selama website dipakai."
(sleep 2; open http://localhost:3000) &
node server.js

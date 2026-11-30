@echo off
title Aanjutawan Tiket
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js belum terpasang di komputer ini.
  echo Browser akan membuka nodejs.org. Download versi LTS, install, lalu klik dua kali MULAI.bat lagi.
  start "" https://nodejs.org
  pause
  exit /b
)
echo.
echo ==============================================
echo   Aanjutawan Tiket sedang berjalan.
echo   JANGAN tutup jendela hitam ini selama website dipakai.
echo   Untuk berhenti: tutup jendela ini.
echo ==============================================
echo.
start "" cmd /c "timeout /t 2 >nul & start http://localhost:3000"
node server.js
pause

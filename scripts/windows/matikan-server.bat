@echo off
rem Mematikan server kompilasi Rangkai, Docker Desktop, dan WSL agar RAM laptop kembali lega.
rem Cara pakai: klik dua kali berkas ini.
chcp 65001 >nul
echo.
echo [1/3] Menghentikan server kompilasi...
where docker >nul 2>&1
if %errorlevel%==0 (
  for /f %%i in ('docker ps -q --filter "ancestor=rangkai-compiler" 2^>nul') do docker stop %%i >nul 2>&1
)

echo [2/3] Menutup Docker Desktop...
taskkill /IM "Docker Desktop.exe" /F >nul 2>&1
taskkill /IM "com.docker.backend.exe" /F >nul 2>&1
taskkill /IM "com.docker.build.exe" /F >nul 2>&1

echo [3/3] Mematikan WSL...
wsl --shutdown >nul 2>&1

echo.
echo Selesai. Server, Docker Desktop, dan WSL sudah mati.
echo.
pause

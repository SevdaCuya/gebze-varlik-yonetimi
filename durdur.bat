@echo off
chcp 65001 >nul
title GEBZE-EKYS Durdurucu
color 0c

echo.
echo ======================================================================
echo    GEBZE-EKYS SERVISLERI DURDURULUYOR...
echo ======================================================================
echo.

echo [*] Port 8080 (Backend) ve Port 5173 (Frontend) durduruluyor...

powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 8080, 5173 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"

echo.
echo [OK] Backend ve Frontend servisleri basariyla durduruldu.
echo.
echo (Not: Oracle veritabani konteyneri arka planda verilerinizi korumak uzere hazirda beklemektedir.)
echo.
pause

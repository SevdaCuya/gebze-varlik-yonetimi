@echo off
chcp 65001 >nul
title GEBZE-EKYS Durdurucu
color 0c
setlocal

set "ORA_CONTAINER=gebze-varlik-oracle23ai"

echo.
echo ======================================================================
echo    GEBZE-EKYS SERVISLERI DURDURULUYOR...
echo ======================================================================
echo.

echo [*] Backend ve Frontend pencereleri kapatiliyor...
taskkill /FI "WINDOWTITLE eq GEBZE-EKYS Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq GEBZE-EKYS Frontend*" /T /F >nul 2>&1

:: Pencere basligi degismis olabilir; portu hala dinleyen JAVA/NODE surecleri varsa onlari kapat.
:: Baska bir programa ait surecler (ornegin Docker) kesinlikle oldurulmez.
powershell -NoProfile -Command "Get-NetTCPConnection -State Listen -LocalPort 8080,5173 -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -match '^(java|javaw|node)$') { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; Write-Host ('    durduruldu: ' + $p.ProcessName + ' PID ' + $p.Id + ' port ' + $_.LocalPort) } elseif ($p) { Write-Host ('    ATLANDI: port ' + $_.LocalPort + ' baska programa ait: ' + $p.ProcessName) } }"

timeout /t 2 /nobreak >nul
powershell -NoProfile -Command "if (Get-NetTCPConnection -State Listen -LocalPort 8080,5173 -ErrorAction SilentlyContinue) { exit 1 } else { exit 0 }"
if errorlevel 1 goto PORTS_STILL_OPEN

echo [OK] Backend ve Frontend durduruldu.
goto ASK_ORACLE

:PORTS_STILL_OPEN
echo [UYARI] 8080 veya 5173 hala dinleniyor. Baska bir program kullaniyor olabilir.
echo         Kontrol icin: netstat -ano ^| findstr ":8080 :5173"

:ASK_ORACLE
echo.
choice /C EH /N /M "Oracle veritabani konteyneri de durdurulsun mu? [E/H]: "
if errorlevel 2 goto KEEP_ORACLE

echo [*] Oracle guvenli sekilde kapatiliyor, 60 sn'ye kadar surebilir...
docker stop -t 60 %ORA_CONTAINER% >nul 2>&1
if errorlevel 1 (
    echo [UYARI] Oracle konteyneri durdurulamadi. Docker kapali veya ad yanlis olabilir.
) else (
    echo [OK] Oracle konteyneri durduruldu. Veriler korunuyor.
)
goto END

:KEEP_ORACLE
echo [i] Oracle konteyneri calismaya devam ediyor. Veriler korunuyor.

:END
echo.
pause
exit /b 0
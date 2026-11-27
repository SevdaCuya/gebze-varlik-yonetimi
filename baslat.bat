@echo off
chcp 65001 >nul
title GEBZE-EKYS Baslatici
color 0b

echo.
echo ======================================================================
echo    T.C. GEBZE BELEDIYESI - KURUMSAL VARLIK VE TASINIR YONETIMI (EKYS)
echo ======================================================================
echo.

cd /d "C:\Users\Asus\gebze-varlik-yonetimi"

:: 1. DOCKER KONTROLU
echo [*] 1/3 - Docker Desktop ve Veritabani kontrol ediliyor...
docker ps >nul 2>&1
if %ERRORLEVEL% equ 0 goto DOCKER_IS_UP

echo [!] Docker Desktop henuz acik degil. Baslatiliyor...
start "" "C:\Users\Asus\AppData\Local\Programs\DockerDesktop\Docker Desktop.exe"
echo [*] Docker motorunun hazir olmasi bekleniyor (lutfen bekleyin)...

set DOCKER_WAIT=0
:WAIT_DOCKER
timeout /t 3 /nobreak >nul
docker ps >nul 2>&1
if %ERRORLEVEL% equ 0 goto DOCKER_IS_UP
set /a DOCKER_WAIT+=3
if %DOCKER_WAIT% geq 60 goto DOCKER_FAILED
echo     ... Docker bekleniyor (%DOCKER_WAIT% sn)
goto WAIT_DOCKER

:DOCKER_FAILED
echo.
echo ======================================================================
echo [HATA] Docker Desktop otomatik baslatilamadi!
echo Lutfen Windows baslat menusunden veya masaustunden DOCKER DESKTOP'u
echo kendiniz acin ve acildiktan sonra bu baslat.bat dosyasina tekrar basin.
echo ======================================================================
echo.
pause
exit /b 1

:DOCKER_IS_UP
echo [OK] Docker Desktop calisiyor.

:: 2. ORACLE CONTAINER KONTROLU
echo [*] Oracle 23ai konteyneri kontrol ediliyor...
docker start gebze-varlik-oracle23ai >nul 2>&1

:: 3. ORACLE PORT 1521 KONTROLU
echo [*] Veritabani portu (1521) dogrulaniyor...
set PORT_WAIT=0
:WAIT_PORT
powershell -NoProfile -Command "if (Test-NetConnection -ComputerName 127.0.0.1 -Port 1521 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %ERRORLEVEL% equ 0 goto ORACLE_READY
set /a PORT_WAIT+=2
timeout /t 2 /nobreak >nul
if %PORT_WAIT% geq 30 goto ORACLE_READY
echo     ... veritabani hazirlaniyor (%PORT_WAIT% sn)
goto WAIT_PORT

:ORACLE_READY
echo [OK] Oracle 23ai veritabani baglantilari kabul ediyor.

echo.
:: 4. Backend (Spring Boot) Baslatma
echo [*] 2/3 - Backend (Java Spring Boot) baslatiliyor...
start "GEBZE-EKYS Backend (Port 8080)" cmd /k "cd /d C:\Users\Asus\gebze-varlik-yonetimi && .\mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=dev"

echo.
:: 5. Frontend (React + Vite) Baslatma
echo [*] 3/3 - Frontend (React + Vite) baslatiliyor...
start "GEBZE-EKYS Frontend (Port 5173)" cmd /k "cd /d C:\Users\Asus\gebze-varlik-yonetimi\frontend && npm run dev"

:: 6. Yerel IP Adresini Bul
for /f "tokens=*" %%a in ('powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notlike '*Loopback*' -and $_.InterfaceAlias -notlike '*vEthernet*' -and $_.IPAddress -notlike '169.254*' } | Select-Object -First 1).IPAddress"') do set LOCAL_IP=%%a

echo.
echo ======================================================================
echo    SISTEM BASARIYLA AYAGA KALDIRILDI!
echo ======================================================================
echo.
echo    [1] Bu Bilgisayardan Giris:
echo        http://localhost:5173
echo.
if defined LOCAL_IP (
    echo    [2] Telefondan veya Diger Cihazlardan Giris:
    echo        http://%LOCAL_IP%:5173
) else (
    echo    [2] Telefondan Giris: (Ayni Wi-Fi/Hotspot aginda IP adresinizle baglanin)
)
echo.
echo ======================================================================
echo    Kapatmak istediginizde durdur.bat dosyasini calistirabilirsiniz.
echo ======================================================================
echo.

:: 6 saniye bekle ve tarayicida ac
powershell -NoProfile -Command "Start-Sleep -Seconds 6"
start http://localhost:5173

pause

@echo off
chcp 65001 >nul
title GEBZE-EKYS Baslatici
color 0b
setlocal

:: ======================= AYARLAR =======================
set "ORA_CONTAINER=gebze-varlik-oracle23ai"
set "SPRING_PROFILE=dev"
set "BACKEND_PORT=8080"
set "FRONTEND_PORT=5173"
set "DOCKER_TIMEOUT=90"
set "ORACLE_TIMEOUT=180"
set "BACKEND_TIMEOUT=240"
set "FRONTEND_TIMEOUT=60"
:: Bu dosya proje klasorunun (mvnw.cmd ile ayni yer) icinde olmalidir
set "ROOT=%~dp0."
set "DOCKER_EXE=%LocalAppData%\Programs\DockerDesktop\Docker Desktop.exe"
if not exist "%DOCKER_EXE%" set "DOCKER_EXE=%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
:: =======================================================

echo.
echo ======================================================================
echo    T.C. GEBZE BELEDIYESI - KURUMSAL VARLIK VE TASINIR YONETIMI (EKYS)
echo ======================================================================
echo.

if not exist "%ROOT%\mvnw.cmd" goto ROOT_FAILED
if not exist "%ROOT%\frontend\package.json" goto ROOT_FAILED
cd /d "%ROOT%"

:: ---------------- 1. DOCKER ----------------
echo [*] 1/4 - Docker Desktop kontrol ediliyor...
docker ps >nul 2>&1
if not errorlevel 1 goto DOCKER_IS_UP

if not exist "%DOCKER_EXE%" goto DOCKER_FAILED
echo [!] Docker Desktop acik degil. Baslatiliyor...
start "" "%DOCKER_EXE%"
set /a DOCKER_WAIT=0

:WAIT_DOCKER
timeout /t 3 /nobreak >nul
docker ps >nul 2>&1
if not errorlevel 1 goto DOCKER_IS_UP
set /a DOCKER_WAIT+=3
if %DOCKER_WAIT% geq %DOCKER_TIMEOUT% goto DOCKER_FAILED
echo     ... Docker bekleniyor (%DOCKER_WAIT% sn)
goto WAIT_DOCKER

:DOCKER_IS_UP
echo [OK] Docker Desktop calisiyor.
echo.

:: ---------------- 2. ORACLE ----------------
echo [*] 2/4 - Oracle 23ai konteyneri baslatiliyor...
docker inspect %ORA_CONTAINER% >nul 2>&1
if errorlevel 1 goto ORACLE_MISSING
docker start %ORA_CONTAINER% >nul 2>&1
if errorlevel 1 goto ORACLE_FAILED

set "ORA_STARTED="
for /f "delims=" %%t in ('docker inspect -f "{{.State.StartedAt}}" %ORA_CONTAINER%') do set "ORA_STARTED=%%t"
set /a ORA_WAIT=0

:WAIT_ORACLE
set "ORA_STATUS="
for /f "delims=" %%s in ('docker inspect -f "{{if .State.Health}}{{.State.Health.Status}}{{else}}nohc{{end}}" %ORA_CONTAINER% 2^>nul') do set "ORA_STATUS=%%s"
if /i "%ORA_STATUS%"=="healthy" goto ORACLE_READY
if /i "%ORA_STATUS%"=="nohc" (
    docker logs --since %ORA_STARTED% %ORA_CONTAINER% 2>&1 | findstr /C:"DATABASE IS READY TO USE" >nul
    if not errorlevel 1 goto ORACLE_READY
    docker exec %ORA_CONTAINER% healthcheck.sh >nul 2>&1
    if not errorlevel 1 goto ORACLE_READY
)
if %ORA_WAIT% geq %ORACLE_TIMEOUT% goto ORACLE_TIMEOUT
timeout /t 5 /nobreak >nul
set /a ORA_WAIT+=5
echo     ... veritabani hazirlaniyor, durum: %ORA_STATUS% - %ORA_WAIT% sn
goto WAIT_ORACLE

:ORACLE_READY
echo [OK] Oracle 23ai veritabani hazir.
echo.

:: ---------------- 3. BACKEND ----------------
echo [*] 3/4 - Backend (Spring Boot, profil: %SPRING_PROFILE%) baslatiliyor...
call :WAIT_PORT %BACKEND_PORT% 0 Backend
if not errorlevel 1 (
    echo [OK] Backend zaten calisiyor, yeniden baslatilmadi.
    goto START_FRONTEND
)
start "GEBZE-EKYS Backend [Port %BACKEND_PORT%]" /D "%ROOT%" cmd /k ".\mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=%SPRING_PROFILE%"
call :WAIT_PORT %BACKEND_PORT% %BACKEND_TIMEOUT% Backend
if errorlevel 1 goto BACKEND_FAILED
echo [OK] Backend hazir.
echo.

:: ---------------- 4. FRONTEND ----------------
:START_FRONTEND
echo [*] 4/4 - Frontend (React + Vite) baslatiliyor...
call :WAIT_PORT %FRONTEND_PORT% 0 Frontend
if not errorlevel 1 (
    echo [OK] Frontend zaten calisiyor, yeniden baslatilmadi.
    goto SHOW_INFO
)
start "GEBZE-EKYS Frontend [Port %FRONTEND_PORT%]" /D "%ROOT%\frontend" cmd /k "npm run dev"
call :WAIT_PORT %FRONTEND_PORT% %FRONTEND_TIMEOUT% Frontend
if errorlevel 1 goto FRONTEND_FAILED
echo [OK] Frontend hazir.

:: ---------------- BILGI ----------------
:SHOW_INFO
set "LOCAL_IP="
for /f "tokens=*" %%a in ('powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notlike '*Loopback*' -and $_.InterfaceAlias -notlike '*vEthernet*' -and $_.IPAddress -notlike '169.254*' } | Select-Object -First 1).IPAddress"') do set "LOCAL_IP=%%a"

echo.
echo ======================================================================
echo    SISTEM BASARIYLA AYAGA KALDIRILDI!
echo ======================================================================
echo.
echo    [1] Bu Bilgisayardan Giris:
echo        http://localhost:%FRONTEND_PORT%
echo.
if defined LOCAL_IP (
    echo    [2] Telefondan veya Diger Cihazlardan Giris:
    echo        http://%LOCAL_IP%:%FRONTEND_PORT%
) else (
    echo    [2] Telefondan Giris: Ayni Wi-Fi/Hotspot aginda IP adresinizle baglanin.
)
echo.
echo ======================================================================
echo    Kapatmak istediginizde durdur.bat dosyasini calistirabilirsiniz.
echo ======================================================================
echo.

start "" http://localhost:%FRONTEND_PORT%
pause
exit /b 0

:: ======================= HATA DURUMLARI =======================
:ROOT_FAILED
echo [HATA] Proje dosyalari bulunamadi: %ROOT%
echo        baslat.bat proje klasorunun icinde olmali; mvnw.cmd ve
echo        frontend\package.json ayni yerde bulunmali.
pause
exit /b 1

:DOCKER_FAILED
echo.
echo ======================================================================
echo [HATA] Docker Desktop otomatik baslatilamadi!
echo Lutfen DOCKER DESKTOP'u kendiniz acin, tamamen yuklendikten sonra
echo bu baslat.bat dosyasini tekrar calistirin.
echo ======================================================================
pause
exit /b 1

:ORACLE_MISSING
echo [HATA] "%ORA_CONTAINER%" adli konteyner bulunamadi.
echo        Mevcut konteynerleri gormek icin: docker ps -a
echo        Ad farkliysa bu dosyanin basindaki ORA_CONTAINER degerini duzeltin.
pause
exit /b 1

:ORACLE_TIMEOUT
call :WAIT_PORT 1521 0 Oracle
if errorlevel 1 goto ORACLE_FAILED
echo [UYARI] Hazir olma mesaji dogrulanamadi ama 1521 portu acik, devam ediliyor.
goto ORACLE_READY

:ORACLE_FAILED
echo [HATA] Oracle konteyneri baslamadi veya %ORACLE_TIMEOUT% sn icinde hazir olmadi.
echo        Son kayitlar icin: docker logs --tail 50 %ORA_CONTAINER%
pause
exit /b 1

:BACKEND_FAILED
echo [HATA] Backend %BACKEND_TIMEOUT% sn icinde %BACKEND_PORT% portunda yanit vermedi.
echo        "GEBZE-EKYS Backend" penceresindeki hata mesajina bakin.
pause
exit /b 1

:FRONTEND_FAILED
echo [HATA] Frontend %FRONTEND_TIMEOUT% sn icinde %FRONTEND_PORT% portunda yanit vermedi.
echo        "GEBZE-EKYS Frontend" penceresindeki hata mesajina bakin.
echo        Ilk kurulumsa frontend klasorunde bir kez "npm install" calistirin.
pause
exit /b 1

:: ======================= YARDIMCI: PORT BEKLE =======================
:: Kullanim: call :WAIT_PORT PORT MAX_SANIYE ETIKET   (MAX=0 ise tek seferlik kontrol)
:: Cikis kodu: 0 = port acik, 1 = zaman asimi / kapali
:WAIT_PORT
set "WP_PORT=%~1"
set "WP_MAX=%~2"
set "WP_LABEL=%~3"
set /a WP_T=0
:WAIT_PORT_LOOP
powershell -NoProfile -Command "try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('localhost', %WP_PORT%); $c.Close(); exit 0 } catch { exit 1 }"
if not errorlevel 1 exit /b 0
if %WP_T% geq %WP_MAX% exit /b 1
timeout /t 3 /nobreak >nul
set /a WP_T+=3
echo     ... %WP_LABEL% bekleniyor - %WP_T% sn
goto WAIT_PORT_LOOP
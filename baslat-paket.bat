@echo off
chcp 65001 >nul
title GEBZE-EKYS Baslatici - Paket Modu
color 0b
setlocal

:: ======================= AYARLAR =======================
:: Kullanim:  baslat-paket.bat          -> jar yoksa derler, varsa direkt calistirir
::            baslat-paket.bat build    -> frontend'i ve jar'i her seferinde yeniden derler
::                                         (uygulama calisiyorsa once durdur.bat calistirin)
set "ORA_CONTAINER=gebze-varlik-oracle23ai"
set "JAR_FILE=target\varlik-yonetimi-0.1.0-SNAPSHOT.jar"
set "SPRING_PROFILE=dev"
set "APP_PORT=8080"
:: Vite'in hash'li dosyalari biriktirdigi klasor (vite.config assetsDir). Her build'de temizlenir.
set "ASSETS_DIR=app-assets"
set "DOCKER_TIMEOUT=90"
set "ORACLE_TIMEOUT=180"
set "APP_TIMEOUT=240"
set "ROOT=%~dp0."
set "STATIC_DIR=%~dp0.\src\main\resources\static"
set "DOCKER_EXE=%LocalAppData%\Programs\DockerDesktop\Docker Desktop.exe"
if not exist "%DOCKER_EXE%" set "DOCKER_EXE=%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
:: =======================================================

echo.
echo ======================================================================
echo    T.C. GEBZE BELEDIYESI - KURUMSAL VARLIK VE TASINIR YONETIMI (EKYS)
echo                          PAKET MODU - TEK PENCERE
echo ======================================================================
echo.

if not exist "%ROOT%\mvnw.cmd" goto ROOT_FAILED
cd /d "%ROOT%"

java -version >nul 2>&1
if errorlevel 1 goto JAVA_FAILED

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
:: NOT: Port 1521 burada hazirlik gostergesi olarak KULLANILMAZ. Docker portu,
:: veritabani hazir olmadan once de acar. Hazirlik log satirindan anlasilir;
:: konteyner zaten calisiyorsa log'da satir mevcut oldugu icin beklemeden gecer.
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
)
if %ORA_WAIT% geq %ORACLE_TIMEOUT% goto ORACLE_TIMEOUT
timeout /t 5 /nobreak >nul
set /a ORA_WAIT+=5
echo     ... veritabani hazirlaniyor - %ORA_WAIT% sn
goto WAIT_ORACLE

:ORACLE_TIMEOUT
call :WAIT_PORT 1521 0 Oracle
if errorlevel 1 goto ORACLE_FAILED
echo [UYARI] Hazir olma mesaji dogrulanamadi ama 1521 portu acik, devam ediliyor.

:ORACLE_READY
echo [OK] Oracle 23ai veritabani hazir.
echo.

:: ---------------- 3. JAR & FRONTEND ----------------
echo [*] 3/4 - Uygulama paketi kontrol ediliyor...
set "DO_BUILD="
if /i "%~1"=="build" set "DO_BUILD=1"
if not exist "%ROOT%\%JAR_FILE%" set "DO_BUILD=1"
if not defined DO_BUILD goto JAR_READY

:: Windows, calisan jar dosyasini kilitler; uygulama aciksa yeniden paketleme basarisiz olur.
call :WAIT_PORT %APP_PORT% 0 Uygulama
if not errorlevel 1 goto BUILD_WHILE_RUNNING

if not exist "%ROOT%\frontend\package.json" goto ROOT_FAILED

echo [!] 3a - Frontend arayuzu derleniyor...
cd /d "%ROOT%\frontend"
if exist node_modules goto NPM_BUILD
echo     node_modules yok, npm install calistiriliyor...
call npm install
if errorlevel 1 goto FRONTEND_BUILD_FAILED

:NPM_BUILD
call npm run build
if errorlevel 1 goto FRONTEND_BUILD_FAILED
cd /d "%ROOT%"
if not exist "%ROOT%\frontend\dist\index.html" goto FRONTEND_BUILD_FAILED

echo [!] 3b - Frontend ciktisi backend static klasorune kopyalaniyor...
:: Eski hash'li dosyalar birikmesin diye yalnizca Vite'in assets klasoru temizlenir;
:: static altindaki diger dosyalara dokunulmaz.
if exist "%STATIC_DIR%\%ASSETS_DIR%" rmdir /s /q "%STATIC_DIR%\%ASSETS_DIR%"
if not exist "%STATIC_DIR%" mkdir "%STATIC_DIR%"
xcopy /E /I /Y "%ROOT%\frontend\dist\*" "%STATIC_DIR%\" >nul
if errorlevel 1 goto FRONTEND_BUILD_FAILED

echo [!] 3c - JAR paketi derleniyor (mvnw package)...
call "%ROOT%\mvnw.cmd" -DskipTests package
if errorlevel 1 goto BUILD_FAILED
if not exist "%ROOT%\%JAR_FILE%" goto BUILD_FAILED

:JAR_READY
echo [OK] Paket hazir: %JAR_FILE%
echo.

:: ---------------- 4. UYGULAMA ----------------
echo [*] 4/4 - Uygulama baslatiliyor, profil: %SPRING_PROFILE% ...
call :WAIT_PORT %APP_PORT% 0 Uygulama
if not errorlevel 1 (
    echo [OK] Uygulama zaten calisiyor, yeniden baslatilmadi.
    goto SHOW_INFO
)

:: Calisma klasoru proje koku olmali: uploads\documents buradan hesaplaniyor.
start "GEBZE-EKYS Backend [Port %APP_PORT%]" /D "%ROOT%" cmd /k "java -jar %JAR_FILE% --spring.profiles.active=%SPRING_PROFILE%"
call :WAIT_PORT %APP_PORT% %APP_TIMEOUT% Uygulama
if errorlevel 1 goto APP_FAILED
echo [OK] Uygulama hazir.

:: ---------------- BILGI ----------------
:SHOW_INFO
set "LOCAL_IP="
for /f "tokens=*" %%a in ('powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notlike '*Loopback*' -and $_.InterfaceAlias -notlike '*vEthernet*' -and $_.IPAddress -notlike '169.254*' } | Select-Object -First 1).IPAddress"') do set "LOCAL_IP=%%a"

echo.
echo ======================================================================
echo    SISTEM BASARIYLA AYAGA KALDIRILDI! (PAKET MODU)
echo ======================================================================
echo.
echo    [1] Bu Bilgisayardan Giris:
echo        http://localhost:%APP_PORT%
echo.
if defined LOCAL_IP (
    echo    [2] Telefondan veya Diger Cihazlardan Giris:
    echo        http://%LOCAL_IP%:%APP_PORT%
) else (
    echo    [2] Telefondan Giris: Ayni Wi-Fi/Hotspot aginda IP adresinizle baglanin.
)
echo.
echo ======================================================================
echo    Kapatmak istediginizde durdur.bat dosyasini calistirabilirsiniz.
echo ======================================================================
echo.

start "" http://localhost:%APP_PORT%
pause
exit /b 0

:: ======================= HATA DURUMLARI =======================
:ROOT_FAILED
echo [HATA] Proje dosyalari bulunamadi: %ROOT%
echo        baslat-paket.bat proje klasorunun icinde olmali; mvnw.cmd ve
echo        frontend\package.json ayni yerde bulunmali.
pause
exit /b 1

:JAVA_FAILED
echo [HATA] Java bulunamadi. JDK kurulu ve PATH'e ekli olmali: java -version
pause
exit /b 1

:DOCKER_FAILED
echo.
echo [HATA] Docker Desktop otomatik baslatilamadi!
echo        Lutfen DOCKER DESKTOP'u kendiniz acin ve bu dosyayi tekrar calistirin.
pause
exit /b 1

:ORACLE_MISSING
echo [HATA] "%ORA_CONTAINER%" adli konteyner bulunamadi. Kontrol icin: docker ps -a
pause
exit /b 1

:ORACLE_FAILED
echo [HATA] Oracle konteyneri baslamadi veya %ORACLE_TIMEOUT% sn icinde hazir olmadi.
echo        Son kayitlar icin: docker logs --tail 50 %ORA_CONTAINER%
pause
exit /b 1

:BUILD_WHILE_RUNNING
echo [HATA] Uygulama su an %APP_PORT% portunda calisiyor.
echo        Windows calisan jar dosyasini kilitledigi icin yeniden derlenemez.
echo        Once durdur.bat dosyasini calistirin, sonra "baslat-paket.bat build" deyin.
pause
exit /b 1

:FRONTEND_BUILD_FAILED
cd /d "%ROOT%"
echo [HATA] Frontend derlenemedi veya frontend\dist\index.html olusmadi.
echo        Yukaridaki npm ciktisina bakin. Eski arayuzle paket OLUSTURULMADI.
pause
exit /b 1

:BUILD_FAILED
echo [HATA] Paket derlenemedi veya %JAR_FILE% olusmadi. Maven ciktisina bakin.
pause
exit /b 1

:APP_FAILED
echo [HATA] Uygulama %APP_TIMEOUT% sn icinde %APP_PORT% portunda yanit vermedi.
echo        "GEBZE-EKYS Backend" penceresindeki hata mesajina bakin.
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
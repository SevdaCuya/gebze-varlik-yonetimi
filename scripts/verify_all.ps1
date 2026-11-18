<#
.SYNOPSIS
  GEBZE-EKYS Tüm Entegrasyon, Güvenlik, Mevzuat ve Şema Doğrulama Paketi (Master Verify Runner).

.DESCRIPTION
  Bu betik tüm doğrulama paketini tek bir komutla sırayla çalıştırır:
  1. Çift Hatlı Migrasyon Eşdeğerliği (Dev V1..V21 vs Prod V1..V6 - Boş Şemada Sıfırdan)
  2. Maven Birim & KVKK Maskeleme Testleri
  3. Audit Log İmmutability & Oracle Bağlam (SYS_CONTEXT) Koruma Testi
  4. 126 Uç Nokta Güvenlik ve Yetkilendirme Matrisi (732 Kontrol, IDOR İzolasyonu)
  5. Kritik İş Mantığı, Vekaleten Onay (Pozitif & Negatif Senaryolar) ve Diff Testi
  6. KVKK Yüzey Alanı & Kişisel Veri Sızıntısı Tarama Testi
  7. OpenAPI Uç Nokta ve Güvenlik Envanteri Doğrulama Testi
  8. Frontend Production Bundle Derleme Doğrulaması
  9. Giriş Güvenliği, Hız Sınırlama & Parola Politikası Testi
  10. WCAG 2.1 AA Erişilebilirlik, i18n & Rapor/Webhook UI Testi

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/verify_all.ps1
#>

param(
  [switch]$SkipMigration = $false
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$startTime = Get-Date
$results = [System.Collections.Generic.List[PSCustomObject]]::new()

function Run-Step([string]$stepNumber, [string]$stepName, [scriptblock]$action) {
  Write-Host "`n===============================================================" -ForegroundColor Cyan
  Write-Host "ADIM $stepNumber : $stepName" -ForegroundColor Cyan
  Write-Host "===============================================================" -ForegroundColor Cyan
  $stepStart = Get-Date
  try {
    & $action
    $duration = [Math]::Round(((Get-Date) - $stepStart).TotalSeconds, 2)
    Write-Host "[BAŞARILI] $stepName ($duration s)" -ForegroundColor Green
    $results.Add([PSCustomObject]@{
      Adim = $stepNumber
      Test = $stepName
      Durum = "BAŞARILI"
      Sure = "$duration s"
    })
  }
  catch {
    $duration = [Math]::Round(((Get-Date) - $stepStart).TotalSeconds, 2)
    Write-Host "[BAŞARISIZ] $stepName ($duration s)" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    $results.Add([PSCustomObject]@{
      Adim = $stepNumber
      Test = $stepName
      Durum = "BAŞARISIZ"
      Sure = "$duration s"
    })
    throw "Doğrulama adımı başarısız oldu: $stepName"
  }
}

Write-Host "===============================================================" -ForegroundColor Yellow
Write-Host "GEBZE-EKYS TEK KOMUTLA TAM SİSTEM DOĞRULAMA (MASTER VERIFY)" -ForegroundColor Yellow
Write-Host "Başlama Zamanı: $($startTime.ToString('yyyy-MM-dd HH:mm:ss'))" -ForegroundColor Yellow
Write-Host "===============================================================" -ForegroundColor Yellow

# 1. Migrasyon Eşdeğerliği (Boş Şemada Sıfırdan Prod Testi)
if (-not $SkipMigration) {
  Run-Step "1" "Çift Hatlı Şema Eşdeğerliği (Dev V1..V21 <-> Prod V1..V6)" {
    powershell -ExecutionPolicy Bypass -File scripts/test_migration_equivalence.ps1
    if ($LASTEXITCODE -ne 0) { throw "test_migration_equivalence.ps1 hata kodu: $LASTEXITCODE" }
  }
} else {
  Write-Host "Adım 1: Migrasyon eşdeğerliği testi atlandı (-SkipMigration)." -ForegroundColor DarkGray
}

# 2. Maven Birim & KVKK Testleri
Run-Step "2" "Maven Birim & KvkkMasker Testleri" {
  & .\mvnw.cmd test -Dtest=KvkkMaskerTest
  if ($LASTEXITCODE -ne 0) { throw "mvnw test hata kodu: $LASTEXITCODE" }
}

# 3. Audit İmmutability & Bağlam Testi
Run-Step "3" "Denetim İzi İmmutability & Oracle Context Testi" {
  node scripts/test_audit_immutability.js
  if ($LASTEXITCODE -ne 0) { throw "test_audit_immutability.js hata kodu: $LASTEXITCODE" }
}

# 4. Güvenlik Matrisi (126 Uç Nokta, 5 Rol + Anonim)
Run-Step "4" "126 Uç Nokta Güvenlik ve IDOR Matris Testi (732 Kontrol)" {
  node scripts/test_security_matrix.js
  if ($LASTEXITCODE -ne 0) { throw "test_security_matrix.js hata kodu: $LASTEXITCODE" }
}

# 5. Kritik İş Mantığı & Vekaleten Onay (Negatif Senaryolar Dahil)
Run-Step "5" "Kritik İş Mantığı, Vekaleten Onay & Negatif Testler" {
  node scripts/test_business_logic.js
  if ($LASTEXITCODE -ne 0) { throw "test_business_logic.js hata kodu: $LASTEXITCODE" }
}

# 6. KVKK Yüzey Alanı & Maskeleme Taraması
Run-Step "6" "KVKK Yüzey Alanı & Kişisel Veri Sızıntı Taraması" {
  node scripts/test_kvkk_surface.js
  if ($LASTEXITCODE -ne 0) { throw "test_kvkk_surface.js hata kodu: $LASTEXITCODE" }
}

# 7. OpenAPI Uç Nokta ve Güvenlik Envanteri Testi
Run-Step "7" "OpenAPI Uç Nokta ve Güvenlik Envanteri Drift Testi" {
  node scripts/test_openapi_drift.js
  if ($LASTEXITCODE -ne 0) { throw "test_openapi_drift.js hata kodu: $LASTEXITCODE" }
}

# 8. Frontend Production Bundle Derlemesi
Run-Step "8" "Frontend Production Bundle (TypeScript + Vite) Derlemesi" {
  npm --prefix frontend run build
  if ($LASTEXITCODE -ne 0) { throw "frontend build hata kodu: $LASTEXITCODE" }
}

# 9. Giriş Güvenliği, Hesap Kilitleme ve Parola Politikası Testi
Run-Step "9" "Giriş Güvenliği, Hız Sınırlama & Parola Politikası Testi" {
  node scripts/test_auth_security.js
  if ($LASTEXITCODE -ne 0) { throw "test_auth_security.js hata kodu: $LASTEXITCODE" }
}

# 10. WCAG 2.1 AA Erişilebilirlik, i18n & Rapor/Webhook UI Testi
Run-Step "10" "WCAG 2.1 AA Erişilebilirlik, i18n & Rapor/Webhook UI Testi" {
  node scripts/test_wcag_accessibility.js
  if ($LASTEXITCODE -ne 0) { throw "test_wcag_accessibility.js hata kodu: $LASTEXITCODE" }
}

$totalDuration = [Math]::Round(((Get-Date) - $startTime).TotalSeconds, 2)
Write-Host "`n===============================================================" -ForegroundColor Yellow
Write-Host "TÜM DOĞRULAMA ADIMLARI %100 BAŞARIYLA TAMAMLANDI! ($totalDuration s)" -ForegroundColor Yellow
Write-Host "===============================================================" -ForegroundColor Yellow
$results | Format-Table -AutoSize

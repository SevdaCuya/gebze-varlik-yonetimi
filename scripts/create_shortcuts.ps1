$desktop = [Environment]::GetFolderPath('Desktop')
$wsh = New-Object -ComObject WScript.Shell

# 1. Paket Modu Kisayolu
$s3 = $wsh.CreateShortcut("$desktop\GEBZE-EKYS Paket Modu.lnk")
$s3.TargetPath = 'C:\Users\Asus\gebze-varlik-yonetimi\baslat-paket.bat'
$s3.WorkingDirectory = 'C:\Users\Asus\gebze-varlik-yonetimi'
$s3.Description = 'Gebze Belediyesi Kurumsal Varlik Yonetim Sistemi - Paket Modu (Tek Port 8080)'
$s3.IconLocation = 'shell32.dll,220'
$s3.Save()

Write-Output "Shortcuts updated on Desktop: $desktop"

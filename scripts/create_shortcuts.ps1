$desktop = [Environment]::GetFolderPath('Desktop')
$wsh = New-Object -ComObject WScript.Shell

# 1. Baslat Kisayolu
$s1 = $wsh.CreateShortcut("$desktop\GEBZE-EKYS Baslat.lnk")
$s1.TargetPath = 'C:\Users\Asus\gebze-varlik-yonetimi\baslat.bat'
$s1.WorkingDirectory = 'C:\Users\Asus\gebze-varlik-yonetimi'
$s1.Description = 'Gebze Belediyesi Kurumsal Varlik Yonetim Sistemi (EKYS) Baslatici'
$s1.IconLocation = 'shell32.dll,220'
$s1.Save()

# 2. Durdur Kisayolu
$s2 = $wsh.CreateShortcut("$desktop\GEBZE-EKYS Durdur.lnk")
$s2.TargetPath = 'C:\Users\Asus\gebze-varlik-yonetimi\durdur.bat'
$s2.WorkingDirectory = 'C:\Users\Asus\gebze-varlik-yonetimi'
$s2.Description = 'Gebze Belediyesi Kurumsal Varlik Yonetim Sistemi (EKYS) Durdurucu'
$s2.IconLocation = 'shell32.dll,27'
$s2.Save()

Write-Output "Shortcuts created on Desktop: $desktop"

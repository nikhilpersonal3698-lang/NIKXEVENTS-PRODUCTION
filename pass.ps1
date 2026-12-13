
$folder = "C:\Users\LENOVO\Downloads\WhatsApp Unknown 2026-12-13 at 9.07.02 PM"

$files = Get-ChildItem -Path $folder -File |
         Where-Object { $_.Extension -match '\.(jpg|jpeg|png|webp)$' } |
         Sort-Object Name

$i = 1
foreach ($file in $files) {
    $newName = if ($i -eq 1) { "demo.jpg" } else { "demo$i.jpg" }
    Rename-Item -LiteralPath $file.FullName -NewName $newName
    $i++
}

Write-Host "All photos renamed successfully!"

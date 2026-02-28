Add-Type -AssemblyName presentationCore

$soundPath = "C:\Users\Somesh_Sisodia\Desktop\ML\error-sound-malikmistakehogyi\media\error.mp3"

Write-Host "Testing MP3 file: $soundPath"
Write-Host "File exists: $(Test-Path $soundPath)"

$player = New-Object System.Windows.Media.MediaPlayer
$player.Open([uri]("file:///" + $soundPath.Replace("\", "/")))
$player.Play()

Write-Host "Playing... waiting 5 seconds"
Start-Sleep -Seconds 5

$player.Stop()
$player.Close()
Write-Host "Done!"

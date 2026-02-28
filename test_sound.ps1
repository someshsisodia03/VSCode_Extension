$wmp = New-Object -ComObject WMPlayer.OCX.7
$wmp.settings.volume = 100
$wmp.URL = 'C:\Users\Somesh_Sisodia\Desktop\ML\error-sound-malikmistakehogyi\media\error.mp3'
$wmp.controls.play()
Start-Sleep -Seconds 4
$wmp.controls.stop()
Write-Host "Done playing!"

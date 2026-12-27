# Turns every WAV file in a folder into a small MP3 file (used by make-voice.py).
param([string]$folder)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
# ---- Windows can turn WAV into small MP3 files ----
[void][Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime]
[void][Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime]
[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$ext = [System.WindowsRuntimeSystemExtensions].GetMethods()
$asOp = ($ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$asAct = ($ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' })[0]
function Wait-Op($op, $type) { $t = $asOp.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
function Convert-ToMp3($wav, $mp3) {
  [IO.File]::WriteAllBytes($mp3, [byte[]]@())
  $a = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($wav)) ([Windows.Storage.StorageFile])
  $b = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($mp3)) ([Windows.Storage.StorageFile])
  $p = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::Low)
  $p.Audio = [Windows.Media.MediaProperties.AudioEncodingProperties]::CreateMp3(24000, 1, 48000)
  $r = Wait-Op ((New-Object Windows.Media.Transcoding.MediaTranscoder).PrepareFileTranscodeAsync($a, $b, $p)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $r.CanTranscode) { throw "cannot convert: $($r.FailureReason)" }
  $asAct.MakeGenericMethod([double]).Invoke($null, @($r.TranscodeAsync())).Wait()
}
Get-ChildItem "$folder\*.wav" | ForEach-Object { Convert-ToMp3 $_.FullName ($_.FullName -replace 'wav$', 'mp3') }

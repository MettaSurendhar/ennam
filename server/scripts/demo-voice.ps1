# "Watch the demo": the speaker's voice in the demo (the brief, the spoken fix, the rehearsal), read by a
# Windows voice into WAV files with each word's time, so the demo's mic can play them and its recogniser
# can "hear" each word on time. Run from server/: powershell -File scripts/demo-voice.ps1
# A real recording replaces a clip with: npm run demo:timings -- <brief|fix|run> <file> (scripts/demo-timings.ts).
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
$out = Join-Path $PSScriptRoot "..\..\web\public\demo"
New-Item -ItemType Directory -Force $out | Out-Null

$lines = @{
  brief = "Hackathon judges munnadi naan build panna Ennam app pathi oru one minute talk venum. Ennam oru speaking coach. Tamil, Hindi illa Tanglish la yosikkravanga English la present panna adhu help pannum. Talk pathi endha language la sonnalum, audience ku etha maari English talk ezhudhi tharum. Rehearse pannumbodhu listen pannum, sonna ovvoru word um light up aagum, skip panna line report la varum. Voice store aagaadhu. Kadaisiya judges kitta, unga next talk ku Ennam try pannunga nu kekkanum."
  fix = "Opening-a Vanakkam judges nu start pannunga, konjam short-a."
  run = "Vanakkam judges, welcome! Let's see how Ennam can boost your English. I built the Ennam app as a speaking coach for people like us. Lights up each word that is clear, and flags the lines that are missed. When you rehearse, the app records your voice, compares it to the written script."
}

foreach ($name in $lines.Keys) {
  $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $synth.SelectVoice("Microsoft David Desktop")
  $synth.Rate = 1
  $words = New-Object System.Collections.ArrayList
  $handler = Register-ObjectEvent -InputObject $synth -EventName SpeakProgress -Action {
    [void]$Event.MessageData.Add(@{ word = $EventArgs.Text; startMs = [int]$EventArgs.AudioPosition.TotalMilliseconds })
  } -MessageData $words
  $format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
  $wav = Join-Path $out "$name.wav"
  $synth.SetOutputToWaveFile($wav, $format)
  $synth.Speak($lines[$name])
  $synth.SetOutputToNull()
  Start-Sleep -Milliseconds 300
  Unregister-Event -SourceIdentifier $handler.Name
  $synth.Dispose()
  $bytes = (Get-Item $wav).Length - 44
  $endMs = [int]($bytes / 32)
  $list = @($words | Sort-Object { $_.startMs })
  for ($i = 0; $i -lt $list.Count; $i++) {
    $next = if ($i + 1 -lt $list.Count) { $list[$i + 1].startMs } else { $endMs }
    $list[$i].endMs = [Math]::Max($list[$i].startMs + 120, $next - 40)
  }
  $json = @{ text = $lines[$name]; durationMs = $endMs; words = $list } | ConvertTo-Json -Depth 4 -Compress
  [System.IO.File]::WriteAllText((Join-Path $out "$name.json"), $json)
  Write-Output "$name : $($list.Count) words, $endMs ms"
}

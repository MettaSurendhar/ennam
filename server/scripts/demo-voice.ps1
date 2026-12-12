# "Watch the demo": the speaker's voice in the demo (the brief, the spoken fix, the rehearsal), read by a
# Windows voice into WAV files with each word's time, so the demo's mic can play them and its recogniser
# can "hear" each word on time. Run from server/: powershell -File scripts/demo-voice.ps1
# A real recording can replace a WAV later; its words' times then need updating to match.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
$out = Join-Path $PSScriptRoot "..\..\web\public\demo"
New-Item -ItemType Directory -Force $out | Out-Null

$lines = @{
  brief = "I'm presenting Ennam to the hackathon judges, about one minute. Ennam is a speaking coach for people who think in Tamil, Hindi or Tanglish but have to present in English. You just tell it about your talk, in any language, and it writes an English talk that fits your audience. Then it listens while you rehearse. Each word lights up when you say it, and if you skip a line it shows up in the report, so you know exactly what to practise. Your voice is never stored. I want to end by asking the judges to try it for their own next talk."
  fix = "Start the opening with Vanakkam judges, and make it shorter."
  run = "Vanakkam judges, imagine a coach that makes every word you speak show you're on track. I built Ennam, a speaking coach for people who think in Tamil, Hindi or Tanglish but need to present in English. And it creates a ready-made English script. During rehearsal Ennam listens and each word lights up as you say it."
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

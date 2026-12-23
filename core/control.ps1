# Sends play, pause, skip and seek to one music player through the Windows media controls.
# Reads one command per line, such as "seek<tab>905000000<tab>app id", and answers "ok" or "error ...".
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$Manager = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
$AsTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-For($operation, $type) {
  $task = $AsTask.MakeGenericMethod($type).Invoke($null, @($operation))
  if (-not $task.Wait(3000)) { throw 'timed out' }
  $task.Result
}
$sessions = Wait-For ($Manager::RequestAsync()) $Manager
[Console]::Out.WriteLine('ready')
while ($null -ne ($line = [Console]::In.ReadLine())) {
  try {
    $part = $line.TrimEnd().Split("`t")
    $player = $sessions.GetSessions() | Where-Object { $_.SourceAppUserModelId -eq $part[2] } | Select-Object -First 1
    if (-not $player) { throw 'the player is not open' }
    $done = switch ($part[0]) {
      'toggle' { Wait-For ($player.TryTogglePlayPauseAsync()) ([bool]) }
      'play' { Wait-For ($player.TryPlayAsync()) ([bool]) }
      'pause' { Wait-For ($player.TryPauseAsync()) ([bool]) }
      'next' { Wait-For ($player.TrySkipNextAsync()) ([bool]) }
      'previous' { Wait-For ($player.TrySkipPreviousAsync()) ([bool]) }
      'seek' { Wait-For ($player.TryChangePlaybackPositionAsync([long]$part[1])) ([bool]) }
      default { throw 'unknown command' }
    }
    if ($done) { [Console]::Out.WriteLine('ok') } else { [Console]::Out.WriteLine('error the player refused') }
  } catch { [Console]::Out.WriteLine('error ' + ($_.Exception.Message -replace '\s+', ' ')) }
}

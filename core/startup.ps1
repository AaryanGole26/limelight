# Reads or changes "start with Windows" for the Microsoft Store version, where Windows keeps that switch itself.
# Runs inside Limelight's package. Prints the state: Enabled, Disabled, DisabledByUser, DisabledByPolicy or EnabledByPolicy.
param([ValidateSet('get', 'on', 'off')][string]$Want = 'get')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$Task = [Windows.ApplicationModel.StartupTask, Windows.ApplicationModel, ContentType=WindowsRuntime]
$State = [Windows.ApplicationModel.StartupTaskState, Windows.ApplicationModel, ContentType=WindowsRuntime]
$AsTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-For($operation, $type) {
  $task = $AsTask.MakeGenericMethod($type).Invoke($null, @($operation))
  if (-not $task.Wait(8000)) { throw 'timed out' }
  $task.Result
}
$startup = Wait-For ($Task::GetAsync('LimelightStartup')) $Task
if ($Want -eq 'on') { $null = Wait-For ($startup.RequestEnableAsync()) $State }
if ($Want -eq 'off') { $startup.Disable() }
[Console]::Out.WriteLine([string]$startup.State)

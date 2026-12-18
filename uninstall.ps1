param(
  [ValidateSet('desktop', 'web')]
  [string]$Profile = 'desktop',
  [string]$DshCmd = ''
)

$ErrorActionPreference = 'Stop'

function Resolve-DshCmd {
  param([string]$Hint)
  if ($Hint -and (Test-Path -LiteralPath $Hint)) { return $Hint }
  $cmd = Get-Command dsh -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd'),
    (Join-Path $env:ProgramFiles 'DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd')
  )
  $backupFile = Join-Path (Split-Path -Parent $PSScriptRoot) 'welcome-splash\backup-deepseek-shortcuts.json'
  if (Test-Path -LiteralPath $backupFile) {
    try {
      $bk = Get-Content -LiteralPath $backupFile -Raw -Encoding UTF8 | ConvertFrom-Json
      foreach ($item in @($bk)) {
        if ($item.TargetPath) {
          $dir = Split-Path -Parent $item.TargetPath
          $candidates = @((Join-Path $dir 'resources\runtime\cli\bin\dsh.cmd')) + $candidates
        }
      }
    } catch {}
  }
  foreach ($c in $candidates) {
    if ($c -and (Test-Path -LiteralPath $c)) { return $c }
  }
  throw 'Could not locate dsh CLI (dsh.cmd). Add dsh to PATH or pass -DshCmd <path-to-dsh.cmd>.'
}

if ($Profile -eq 'desktop') {
  $running = Get-Process | Where-Object { $_.ProcessName -match '^DeepSeek' }
  if ($running) {
    Write-Error 'DeepSeek Harness Desktop is currently running. Please fully quit it first, then re-run uninstall.ps1.'
    exit 1
  }
}

$dsh = Resolve-DshCmd -Hint $DshCmd
$homeBase = if ($env:USERPROFILE) { $env:USERPROFILE } else { $HOME }
$dshHome = if ($env:DSH_HOME -and $env:DSH_HOME.Trim()) { $env:DSH_HOME.Trim() } else { Join-Path $homeBase '.dsh' }
$pnpmArgs = @('remove', 'dsh-whale-welcome-splash', '--config.strict-dep-builds=false')
$modulesYaml = Join-Path $dshHome "profiles\$Profile\node_modules\.modules.yaml"
if (Test-Path -LiteralPath $modulesYaml) {
  try {
    $yamlText = Get-Content -LiteralPath $modulesYaml -Raw -Encoding UTF8
    $match = [regex]::Match($yamlText, "(?m)^storeDir:\s*[`"']?([^`"'\r\n]+)[`"']?\s*$")
    if ($match.Success) {
      $detectedStore = $match.Groups[1].Value.Trim()
      if ($detectedStore) {
        $pnpmArgs += @('--store-dir', $detectedStore)
      }
    }
  } catch {}
}
Write-Host "[uninstall] Removing dsh-whale-welcome-splash from profile: $Profile"
$prevEap = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
  & $dsh plugin --profile $Profile @pnpmArgs
  $dshExit = $LASTEXITCODE
} finally {
  $ErrorActionPreference = $prevEap
}
if ($dshExit -ne 0) { exit $dshExit }

Write-Host '[uninstall] Removed cleanly.'

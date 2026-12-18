param(
  [ValidateSet('desktop', 'web')]
  [string]$Profile = 'desktop',
  [string]$DshCmd = ''
)

$ErrorActionPreference = 'Stop'

function Resolve-DshCmd {
  param(
    [string]$Hint,
    [string]$TargetProfile = 'desktop'
  )
  if ($Hint -and (Test-Path -LiteralPath $Hint)) { return $Hint }

  $candidates = New-Object System.Collections.Generic.List[string]

  # 1) Existing Desktop / Start Menu shortcuts
  $shortcutPaths = @()
  if ($env:USERPROFILE) { $shortcutPaths += (Join-Path $env:USERPROFILE 'Desktop\DeepSeek Harness.lnk') }
  if ($env:APPDATA) { $shortcutPaths += (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\DeepSeek Harness.lnk') }
  if ($env:ProgramData) { $shortcutPaths += (Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs\DeepSeek Harness.lnk') }
  if ($shortcutPaths.Count -gt 0) {
    try {
      $wsh = New-Object -ComObject WScript.Shell
      foreach ($lnk in $shortcutPaths) {
        if ($lnk -and (Test-Path -LiteralPath $lnk)) {
          try {
            $sc = $wsh.CreateShortcut($lnk)
            if ($sc.TargetPath -and (Test-Path -LiteralPath $sc.TargetPath)) {
              $dir = Split-Path -Parent $sc.TargetPath
              [void]$candidates.Add((Join-Path $dir 'resources\runtime\cli\bin\dsh.cmd'))
            }
          } catch {}
        }
      }
    } catch {}
  }

  # 2) Windows Uninstall registry entries for DeepSeek Harness
  $regRoots = @(
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
  )
  foreach ($regRoot in $regRoots) {
    try {
      Get-ItemProperty -Path $regRoot -ErrorAction SilentlyContinue | Where-Object {
        $_.DisplayName -like '*DeepSeek Harness*'
      } | ForEach-Object {
        if ($_.InstallLocation) {
          [void]$candidates.Add((Join-Path $_.InstallLocation 'resources\runtime\cli\bin\dsh.cmd'))
        }
        if ($_.DisplayIcon) {
          $iconExe = ($_.DisplayIcon -split ',')[0].Trim('"').Trim()
          if ($iconExe) {
            $iconDir = Split-Path -Parent $iconExe
            [void]$candidates.Add((Join-Path $iconDir 'resources\runtime\cli\bin\dsh.cmd'))
          }
        }
      }
    } catch {}
  }

  # 3) Nearby backup-deepseek-shortcuts.json if present
  $backupFile = Join-Path (Split-Path -Parent $PSScriptRoot) 'welcome-splash\backup-deepseek-shortcuts.json'
  if (Test-Path -LiteralPath $backupFile) {
    try {
      $bk = Get-Content -LiteralPath $backupFile -Raw -Encoding UTF8 | ConvertFrom-Json
      foreach ($item in @($bk)) {
        if ($item.TargetPath) {
          $dir = Split-Path -Parent $item.TargetPath
          [void]$candidates.Add((Join-Path $dir 'resources\runtime\cli\bin\dsh.cmd'))
        }
      }
    } catch {}
  }

  # 4) Standard install paths
  if ($env:LOCALAPPDATA) {
    [void]$candidates.Add((Join-Path $env:LOCALAPPDATA 'Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd'))
  }
  if ($env:ProgramFiles) {
    [void]$candidates.Add((Join-Path $env:ProgramFiles 'DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd'))
  }

  if ($TargetProfile -eq 'desktop') {
    foreach ($c in $candidates) {
      if ($c -and (Test-Path -LiteralPath $c)) { return $c }
    }
    $cmd = Get-Command dsh -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
  } else {
    $cmd = Get-Command dsh -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    foreach ($c in $candidates) {
      if ($c -and (Test-Path -LiteralPath $c)) { return $c }
    }
  }

  throw 'Could not locate dsh CLI (dsh.cmd). Add dsh to PATH or pass -DshCmd <path-to-dsh.cmd>.'
}

function Resolve-ProfileStoreDir {
  param([string]$ModulesYamlPath)
  if (-not $ModulesYamlPath -or -not (Test-Path -LiteralPath $ModulesYamlPath)) { return '' }
  try {
    $raw = Get-Content -LiteralPath $ModulesYamlPath -Raw -Encoding UTF8
    if (-not $raw) { return '' }
    try {
      $obj = $raw | ConvertFrom-Json -ErrorAction Stop
      if ($obj -and $obj.storeDir) {
        return ([string]$obj.storeDir).Trim()
      }
    } catch {}
    $match = [regex]::Match($raw, '(?m)^\s*["'']?storeDir["'']?\s*:\s*["'']?([^"'',\r\n]+)["'']?\s*,?\s*$')
    if ($match.Success) {
      return $match.Groups[1].Value.Trim()
    }
  } catch {}
  return ''
}

if ($Profile -eq 'desktop') {
  $running = Get-Process | Where-Object { $_.ProcessName -match '^DeepSeek' }
  if ($running) {
    Write-Error 'DeepSeek Harness Desktop is currently running. Please fully quit it first, then re-run uninstall.ps1.'
    exit 1
  }
}

$dsh = Resolve-DshCmd -Hint $DshCmd -TargetProfile $Profile
$homeBase = if ($env:USERPROFILE) { $env:USERPROFILE } else { $HOME }
$dshHome = if ($env:DSH_HOME -and $env:DSH_HOME.Trim()) { $env:DSH_HOME.Trim() } else { Join-Path $homeBase '.dsh' }
$pnpmArgs = @('remove', 'dsh-whale-welcome-splash', '--config.strict-dep-builds=false')
$modulesYaml = Join-Path $dshHome "profiles\$Profile\node_modules\.modules.yaml"
$detectedStore = Resolve-ProfileStoreDir -ModulesYamlPath $modulesYaml
if ($detectedStore) {
  $pnpmArgs += @('--store-dir', $detectedStore)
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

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

  # 1) Existing Desktop / Start Menu shortcuts (handles custom install directories like E:\...)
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

  # For 'desktop' profile, prefer Desktop's bundled CLI (global npm dsh refuses desktop profile)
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
    # pnpm v11+ (DSH 0.3.0) writes .modules.yaml as JSON; try JSON first
    try {
      $obj = $raw | ConvertFrom-Json -ErrorAction Stop
      if ($obj -and $obj.storeDir) {
        return ([string]$obj.storeDir).Trim()
      }
    } catch {}
    # Legacy pnpm v9/v10 YAML fallback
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
    Write-Error 'DeepSeek Harness Desktop is currently running. Please fully quit it first, then re-run install.ps1.'
    exit 1
  }
}

$dsh = Resolve-DshCmd -Hint $DshCmd -TargetProfile $Profile
Write-Host "[install] Using DSH CLI: $dsh"
Write-Host "[install] Target profile: $Profile"

# Pack a clean tarball into $DSH_HOME/vendor so the file: reference stays persistent and pure-ASCII
$homeBase = if ($env:USERPROFILE) { $env:USERPROFILE } else { $HOME }
$dshHome = if ($env:DSH_HOME -and $env:DSH_HOME.Trim()) { $env:DSH_HOME.Trim() } else { Join-Path $homeBase '.dsh' }
$stageDir = Join-Path $dshHome 'vendor\dsh-whale-welcome-splash'
if (-not (Test-Path -LiteralPath $stageDir)) {
  New-Item -ItemType Directory -Path $stageDir -Force | Out-Null
}

$pkgMeta = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$pkgVersion = [string]$pkgMeta.version

Push-Location -LiteralPath $PSScriptRoot
$prevEap = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
  $packOut = & npm pack --pack-destination $stageDir
  $packExit = $LASTEXITCODE
} finally {
  $ErrorActionPreference = $prevEap
  Pop-Location
}
if ($packExit -ne 0) {
  throw "npm pack failed with exit code $packExit"
}

$expectedTgz = Join-Path $stageDir ("dsh-whale-welcome-splash-$pkgVersion.tgz")
$tgz = if (Test-Path -LiteralPath $expectedTgz) {
  Get-Item -LiteralPath $expectedTgz
} else {
  $packedName = ($packOut | Select-Object -Last 1).ToString().Trim()
  if ($packedName -and (Test-Path -LiteralPath (Join-Path $stageDir $packedName))) {
    Get-Item -LiteralPath (Join-Path $stageDir $packedName)
  } else {
    Get-ChildItem -LiteralPath $stageDir -Filter 'dsh-whale-welcome-splash-*.tgz' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  }
}
if (-not $tgz) { throw 'Tarball was not generated by npm pack.' }

Write-Host "[install] Installing tarball: $($tgz.FullName)"
$pnpmArgs = @('add', $tgz.FullName, '--config.strict-dep-builds=false')
$modulesYaml = Join-Path $dshHome "profiles\$Profile\node_modules\.modules.yaml"
$detectedStore = Resolve-ProfileStoreDir -ModulesYamlPath $modulesYaml
if ($detectedStore) {
  Write-Host "[install] Detected profile pnpm storeDir: $detectedStore"
  $pnpmArgs += @('--store-dir', $detectedStore)
}

$prevEap = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
  & $dsh plugin --profile $Profile @pnpmArgs
  $dshExit = $LASTEXITCODE
} finally {
  $ErrorActionPreference = $prevEap
}
if ($dshExit -ne 0) {
  Write-Error "dsh plugin exited with code $dshExit. Note: dsh-whale-welcome-splash 1.2.x requires DSH >= 0.3.0-rc.3 (< 0.4.0)."
  exit $dshExit
}

# Remove stale older tarballs only after new tarball installation succeeded
Get-ChildItem -LiteralPath $stageDir -Filter 'dsh-whale-welcome-splash-*.tgz' -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -ne $tgz.FullName } |
  Remove-Item -Force -ErrorAction SilentlyContinue

# Ensure the bundle is enabled in profile package.json -> dsh.profile.bundles using atomic Node JSON update
$profilePkgPath = Join-Path $dshHome "profiles\$Profile\package.json"
if (Test-Path -LiteralPath $profilePkgPath) {
  try {
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if ($nodeCmd) {
      $nodeScript = @'
const fs = require('fs');
const p = process.argv[1];
const pkg = JSON.parse(fs.readFileSync(p, 'utf8'));
if (pkg && pkg.dsh && pkg.dsh.profile && Array.isArray(pkg.dsh.profile.bundles)) {
  if (!pkg.dsh.profile.bundles.includes('dsh-whale-welcome-splash')) {
    pkg.dsh.profile.bundles.push('dsh-whale-welcome-splash');
    const tmp = p + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
    fs.renameSync(tmp, p);
    console.log('[install] Enabled dsh-whale-welcome-splash in dsh.profile.bundles');
  }
}
'@
      & $nodeCmd.Source -e $nodeScript $profilePkgPath
      if ($LASTEXITCODE -ne 0) {
        Write-Warning "Could not auto-enable bundle in $profilePkgPath (node exit $LASTEXITCODE)"
      }
    } else {
      Write-Warning "Node.js not found on PATH; skipped auto-enabling bundle in $profilePkgPath"
    }
  } catch {
    Write-Warning "Could not auto-enable bundle in ${profilePkgPath}: $($_.Exception.Message)"
  }
}

Write-Host ''
Write-Host '[install] Done! Restart DeepSeek Harness and open Settings -> "蓝鲸启动动画" to customize text, font, and size.'

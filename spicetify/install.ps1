# Liquid Coverflow for Spotify (Spicetify) - Windows installer
#
#   Install:    iwr -useb https://raw.githubusercontent.com/kazi-kaz/covaflow/main/spicetify/install.ps1 | iex
#   Uninstall:  $env:LCF_UNINSTALL=1; iwr -useb https://raw.githubusercontent.com/kazi-kaz/covaflow/main/spicetify/install.ps1 | iex
#
# Run it in a normal (not "Run as administrator") PowerShell window.

& {
$ErrorActionPreference = "Continue"
$Name = "liquid-coverflow.js"
$Url  = "https://raw.githubusercontent.com/kazi-kaz/covaflow/main/spicetify/liquid-coverflow.js"

function Say($msg, $color = "Gray") { Write-Host $msg -ForegroundColor $color }
function Fail($msg) { Say "`n$msg" Red; throw "Coverflow install stopped." }

Say "`nLiquid Coverflow for Spotify" White

# Spicetify refuses to run as administrator
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($admin) { Fail "Please run this in a normal PowerShell window, not as administrator." }

# The Microsoft Store version of Spotify can't be modded
if ((Get-Command Get-AppxPackage -ErrorAction SilentlyContinue) -and (Get-AppxPackage -Name "SpotifyAB.SpotifyMusic" -ErrorAction SilentlyContinue)) {
  Fail "You have the Microsoft Store version of Spotify. Uninstall it, install Spotify from spotify.com/download, open it once, then run this again."
}

# Find (or install) Spicetify
function Find-Spicetify {
  $cmd = Get-Command spicetify -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  foreach ($p in @("$env:LOCALAPPDATA\spicetify\spicetify.exe", "$env:USERPROFILE\spicetify-cli\spicetify.exe")) {
    if (Test-Path $p) { return $p }
  }
  return $null
}
$sp = Find-Spicetify
if (-not $sp) {
  Say "Spicetify (the tool that lets Spotify load mods) isn't installed." Yellow
  $ans = Read-Host "Install it now? [Y/n]"
  if ($ans -match "^[Nn]") { Fail "Cancelled. Spicetify is needed: https://spicetify.app" }
  iwr -useb https://raw.githubusercontent.com/spicetify/cli/main/install.ps1 | iex
  $env:PATH = [Environment]::GetEnvironmentVariable("PATH", "User") + ";" + $env:PATH
  $sp = Find-Spicetify
  if (-not $sp) { Fail "Spicetify didn't install. Try again, or install it from https://spicetify.app" }
}

# Where Spicetify keeps extensions
$userdata = ""
try { $userdata = (& $sp path userdata 2>$null | Select-Object -Last 1).Trim() } catch {}
if (-not $userdata -or -not (Test-Path $userdata)) { $userdata = Join-Path $env:APPDATA "spicetify" }
$ext = Join-Path $userdata "Extensions"
New-Item -ItemType Directory -Force -Path $ext | Out-Null
$target = Join-Path $ext $Name

function Apply-Spicetify {
  & $sp apply
  if ($LASTEXITCODE -ne 0) {
    Say "First time setup: backing up Spotify, then applying..." Yellow
    & $sp backup apply
    if ($LASTEXITCODE -ne 0) { Fail "Spicetify couldn't apply. Make sure Spotify (from spotify.com) is installed and has been opened once, then try again." }
  }
}

if ($env:LCF_UNINSTALL) {
  $env:LCF_UNINSTALL = $null
  & $sp config extensions "$Name-" | Out-Null
  Remove-Item $target -ErrorAction SilentlyContinue
  Apply-Spicetify
  Say "`nLiquid Coverflow removed." Green
  return
}

Say "Downloading Coverflow..."
try { Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $target } catch { Fail "Couldn't download Coverflow. Check your internet connection." }

Say "Turning it on in Spicetify..."
& $sp config extensions $Name | Out-Null
Apply-Spicetify

Say "`nDone! Spotify will restart." Green
Say "Open Coverflow with the cover-flow button in Spotify's top bar, or press Ctrl+Shift+F."
Say "Run the same command again any time to update."
}

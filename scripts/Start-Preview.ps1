[CmdletBinding()]
param(
    [switch]$Software
)

$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') {
    throw 'This preview harness requires Windows.'
}

foreach ($previewCommand in @('node.exe', 'npm.cmd', 'cargo.exe', 'rustc.exe')) {
    if (-not (Get-Command $previewCommand -ErrorAction SilentlyContinue)) {
        throw "Required command is missing: $previewCommand. See README.md for setup."
    }
}
$previewRust = & rustc.exe --version --verbose
if ($LASTEXITCODE -ne 0 -or $previewRust -notcontains 'host: x86_64-pc-windows-msvc') {
    throw 'Use the x86_64-pc-windows-msvc Rust toolchain for this harness.'
}
$previewNode = & node.exe -p 'process.versions.node'
if ($LASTEXITCODE -ne 0 -or [version]$previewNode -lt [version]'22.12.0') {
    throw 'Install Node.js 22.12 or later.'
}

$previewOldBackend = $env:EDITOR_FORCE_WARP
$previewRoot = Split-Path -Parent $PSScriptRoot
Push-Location $previewRoot
try {
    if ($Software) {
        $env:EDITOR_FORCE_WARP = '1'
    } else {
        Remove-Item Env:EDITOR_FORCE_WARP -ErrorAction SilentlyContinue
    }
    & npm.cmd ci --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) {
        throw "npm ci failed with exit code $LASTEXITCODE."
    }
    & npm.cmd run tauri -- dev
    if ($LASTEXITCODE -ne 0) {
        throw "Tauri exited with code $LASTEXITCODE."
    }
} finally {
    if ($null -eq $previewOldBackend) {
        Remove-Item Env:EDITOR_FORCE_WARP -ErrorAction SilentlyContinue
    } else {
        $env:EDITOR_FORCE_WARP = $previewOldBackend
    }
    Pop-Location
}

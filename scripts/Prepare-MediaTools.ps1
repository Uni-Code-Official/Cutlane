[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$cutlaneRoot = Split-Path -Parent $PSScriptRoot
$cutlaneTarget = Join-Path $cutlaneRoot 'media-tools'
$cutlaneRelease = 'https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/autobuild-2026-11-30-12-45/ffmpeg-n8.1.3-1018-g945159fc5b-win64-lgpl-shared-8.1.zip'
$cutlaneExpected = 'ee25bbe9f737686b2184ff119cada3f3db3371e73d9a5839c63feaee84537d4e'
$cutlaneTemp = Join-Path ([System.IO.Path]::GetTempPath()) ("cutlane-tools-" + [System.Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $cutlaneTemp | Out-Null
try {
    $cutlaneZip = Join-Path $cutlaneTemp 'ffmpeg.zip'
    Invoke-WebRequest -UseBasicParsing -Uri $cutlaneRelease -OutFile $cutlaneZip
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $cutlaneZip).Hash.ToLowerInvariant() -ne $cutlaneExpected) {
        throw 'The FFmpeg archive does not match the pinned SHA-256.'
    }
    $cutlaneUnpacked = Join-Path $cutlaneTemp 'unpacked'
    Expand-Archive -LiteralPath $cutlaneZip -DestinationPath $cutlaneUnpacked
    $cutlaneBuilds = @(Get-ChildItem -LiteralPath $cutlaneUnpacked -Directory)
    if ($cutlaneBuilds.Count -ne 1) { throw 'Unexpected FFmpeg archive layout.' }
    $cutlaneBuild = $cutlaneBuilds[0].FullName
    New-Item -ItemType Directory -Path $cutlaneTarget -Force | Out-Null
    foreach ($cutlaneName in @('bin/ffmpeg.exe', 'bin/ffprobe.exe', 'LICENSE.txt')) {
        Copy-Item -LiteralPath (Join-Path $cutlaneBuild $cutlaneName) -Destination $cutlaneTarget -Force
    }
    Get-ChildItem -LiteralPath (Join-Path $cutlaneBuild 'bin') -Filter '*.dll' | Copy-Item -Destination $cutlaneTarget -Force
    @"
FFmpeg tools are distributed alongside Cutlane as separate programs.
Packaged build: $cutlaneRelease
SHA-256: $cutlaneExpected
Corresponding FFmpeg code: https://github.com/FFmpeg/FFmpeg/tree/945159fc5b
Build scripts: https://github.com/FFmpeg-Builds/FFmpeg-Builds
See LICENSE.txt for notices and redistribution terms.
"@ | Set-Content -LiteralPath (Join-Path $cutlaneTarget 'SOURCES.txt') -Encoding UTF8
} finally {
    Remove-Item -LiteralPath $cutlaneTemp -Recurse -Force
}

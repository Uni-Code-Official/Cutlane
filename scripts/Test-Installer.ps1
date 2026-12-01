[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $Installer,
    [Parameter(Mandatory)] [string] $Screenshot
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class CutlaneSetupTest {
    [StructLayout(LayoutKind.Sequential)]
    public struct Rect { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern IntPtr FindWindow(string name, string caption);
    [DllImport("user32.dll")]
    public static extern IntPtr GetDlgItem(IntPtr window, int id);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern IntPtr SendMessage(IntPtr window, uint message, IntPtr w, string text);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern IntPtr SendMessage(IntPtr window, uint message, IntPtr w, StringBuilder text);
    [DllImport("user32.dll")]
    public static extern bool PostMessage(IntPtr window, uint message, IntPtr w, IntPtr l);
    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr window, out Rect corners);
    [DllImport("user32.dll")]
    public static extern bool PrintWindow(IntPtr window, IntPtr dc, uint flags);
}
'@

$installTo = Join-Path $env:RUNNER_TEMP ('Cutlane setup test ' + [guid]::NewGuid().ToString('N'))
$app = Start-Process -FilePath (Resolve-Path -LiteralPath $Installer).Path -PassThru
$rootWindow = [IntPtr]::Zero
try {
    $deadline = [DateTime]::UtcNow.AddSeconds(25)
    do {
        if ($app.HasExited) { throw "The setup window closed early with code $($app.ExitCode)." }
        $rootWindow = [CutlaneSetupTest]::FindWindow('CutlaneSetup', 'Cutlane Setup')
        if ($rootWindow -ne [IntPtr]::Zero) {
            $install = [CutlaneSetupTest]::GetDlgItem($rootWindow, 103)
            $location = [CutlaneSetupTest]::GetDlgItem($rootWindow, 101)
            if ($install -ne [IntPtr]::Zero -and $location -ne [IntPtr]::Zero) { break }
        }
        Start-Sleep -Milliseconds 150
    } while ([DateTime]::UtcNow -lt $deadline)
    if (-not $install -or -not $location) { throw 'The Cutlane setup window did not open.' }

    [CutlaneSetupTest]::SendMessage($location, 0xC, [IntPtr]::Zero, $installTo) | Out-Null
    $bounds = New-Object CutlaneSetupTest+Rect
    if (-not [CutlaneSetupTest]::GetWindowRect($rootWindow, [ref]$bounds)) {
        throw 'Cannot read the setup window bounds.'
    }
    $bitmap = [System.Drawing.Bitmap]::new(($bounds.Right - $bounds.Left), ($bounds.Bottom - $bounds.Top))
    try {
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $dc = $graphics.GetHdc()
            try {
                if (-not [CutlaneSetupTest]::PrintWindow($rootWindow, $dc, 2)) {
                    throw 'Could not capture the installer window.'
                }
            } finally { $graphics.ReleaseHdc($dc) }
        } finally { $graphics.Dispose() }
        $bitmap.Save([System.IO.Path]::GetFullPath($Screenshot), [System.Drawing.Imaging.ImageFormat]::Png)
    } finally { $bitmap.Dispose() }

    # Use the same window commands as clicking the shortcut option and the Install button.
    [CutlaneSetupTest]::PostMessage($rootWindow, 0x111, [IntPtr]104, [IntPtr]::Zero) | Out-Null
    [CutlaneSetupTest]::PostMessage($rootWindow, 0x111, [IntPtr]103, $install) | Out-Null
    $deadline = [DateTime]::UtcNow.AddMinutes(3)
    do {
        if ($app.HasExited) { throw "Setup exited unexpectedly with code $($app.ExitCode)." }
        $caption = [System.Text.StringBuilder]::new(40)
        [CutlaneSetupTest]::SendMessage($install, 0xD, [IntPtr]40, $caption) | Out-Null
        $current = $caption.ToString()
        if ($current -eq 'Open Cutlane') { break }
        if ($current -eq 'Try again') { throw 'The setup window reported an installation failure.' }
        Start-Sleep -Milliseconds 400
    } while ([DateTime]::UtcNow -lt $deadline)
    if ($current -ne 'Open Cutlane') { throw 'The setup did not complete.' }
    foreach ($relative in @('cutlane.exe', 'uninstall.exe', 'media-tools/ffmpeg.exe', 'media-tools/avcodec-62.dll')) {
        if (-not (Test-Path -LiteralPath (Join-Path $installTo $relative) -PathType Leaf)) {
            throw "Installer did not write $relative to the requested location."
        }
    }
    $desktop = [System.Environment]::GetFolderPath('DesktopDirectory')
    if (Test-Path -LiteralPath (Join-Path $desktop 'Cutlane.lnk')) {
        throw 'The setup ignored the desktop shortcut option.'
    }
    [CutlaneSetupTest]::PostMessage($rootWindow, 0x10, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null
    if (-not $app.WaitForExit(10000)) { throw 'The setup window did not close.' }
    $uninstall = Start-Process -FilePath (Join-Path $installTo 'uninstall.exe') -ArgumentList '/S' -PassThru -Wait
    if ($uninstall.ExitCode -ne 0 -or (Test-Path -LiteralPath (Join-Path $installTo 'cutlane.exe'))) {
        throw 'The test installation could not be uninstalled.'
    }
    Write-Host 'Verified the custom setup window, install folder with spaces, shortcut option, payload and uninstaller.'
} finally {
    if (-not $app.HasExited -and $rootWindow -ne [IntPtr]::Zero) {
        [CutlaneSetupTest]::PostMessage($rootWindow, 0x10, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null
    }
}

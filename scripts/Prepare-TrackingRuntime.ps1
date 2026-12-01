$ErrorActionPreference = 'Stop'

$cutlanePythonVersion = '3.13.17'
$cutlanePythonHash = '9e35319bffedab8b36ad44d8f377cb4f1733bcec257a0b6d04d94f01486ddb38'
$cutlaneTracking = Join-Path $PSScriptRoot '../tracking'
$cutlaneRuntime = Join-Path $cutlaneTracking 'runtime'
$cutlaneArchive = Join-Path ([System.IO.Path]::GetTempPath()) "cutlane-python-$cutlanePythonVersion-$PID.zip"

try {
    Invoke-WebRequest -Uri "https://www.python.org/ftp/python/$cutlanePythonVersion/python-$cutlanePythonVersion-embed-amd64.zip" -OutFile $cutlaneArchive
    if ((Get-FileHash -LiteralPath $cutlaneArchive -Algorithm SHA256).Hash -ne $cutlanePythonHash) {
        throw 'The tracking Python archive did not match the expected SHA-256.'
    }
    Expand-Archive -LiteralPath $cutlaneArchive -DestinationPath $cutlaneRuntime -Force
    python -m pip install --disable-pip-version-check --no-compile --upgrade --only-binary=:all: --target $cutlaneRuntime -r (Join-Path $cutlaneTracking 'requirements.txt')
    if ($LASTEXITCODE -ne 0) { throw 'Could not stage the tracking wheels.' }
    $cutlaneEmbeddedPython = Join-Path $cutlaneRuntime 'python.exe'
    & $cutlaneEmbeddedPython -B -c 'import cv2; detector = cv2.HOGDescriptor(); detector.setSVMDetector(cv2.HOGDescriptor.getDefaultPeopleDetector()); print(cv2.__version__)'
    if ($LASTEXITCODE -ne 0) { throw 'Could not initialize the bundled OpenCV person detector.' }
} finally {
    Remove-Item -LiteralPath $cutlaneArchive -ErrorAction SilentlyContinue
}

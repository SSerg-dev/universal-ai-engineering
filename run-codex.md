###
function codex {
    $package = Get-AppxPackage -Name OpenAI.Codex
    $executable = Join-Path $package.InstallLocation "app\resources\codex.exe"
    & $executable --no-daemon @args
}

codex

### http://127.0.0.1:49925
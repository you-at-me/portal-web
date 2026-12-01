# Project runner: uses the verified Node 22, bypassing system Node 16.
# Usage:
#   .\run.ps1 dev       # dev server  http://localhost:5173
#   .\run.ps1 build     # typecheck + production build
#   .\run.ps1 preview   # preview production build  http://localhost:4173
#   .\run.ps1 typecheck # type check only
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('dev', 'build', 'preview', 'typecheck')]
  [string]$Task
)

$nodeDir = 'C:\Users\zyshu\.workbuddy\binaries\node\versions\22.22.2-6'
if (Test-Path "$nodeDir\node.exe") {
  $env:Path = "$nodeDir;$env:Path"
}
else {
  Write-Warning "Node 22 not found at $nodeDir, falling back to system Node (must be >= 18)"
}

Set-Location $PSScriptRoot
Write-Host ("Node version: " + (node -v))
npm run $Task

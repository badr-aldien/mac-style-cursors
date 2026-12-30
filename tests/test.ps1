# Runs MouseCursorSetup.exe against a scratch registry key and folder, so your own cursors don't change.
# Usage: pwsh tests/test.ps1
$ErrorActionPreference = 'Stop'

$exe = "$PSScriptRoot\..\MouseCursorSetup.exe"
$name = "MouseCursorTest$PID"
$root = "HKCU:\Software\$name"
$folder = "$env:TEMP\$name"
$cursors = "$root\Control Panel\Cursors"
$schemes = "$cursors\Schemes"
$accessibility = "$root\Software\Microsoft\Accessibility"
$roles = @(
    'Arrow', 'Help', 'AppStarting', 'Wait', 'Crosshair', 'IBeam', 'NWPen', 'No', 'SizeNS', 'SizeWE',
    'SizeNWSE', 'SizeNESW', 'SizeAll', 'UpArrow', 'Hand', 'Pin', 'Person'
)
$script:failed = 0

function Check($what, $ok) {
    if ($ok) {
        "  ok    $what"
    } else {
        $script:failed++
        "  FAIL  $what"
    }
}

# Returns the exit code.
function Setup {
    $arguments = @($args) + "--test-root=Software\$name" + "--test-folder=$folder"
    $process = Start-Process $exe -ArgumentList $arguments -PassThru -WindowStyle Hidden
    if (-not $process.WaitForExit(15000)) {
        $process.Kill()
        return 'timed out'
    }
    $process.ExitCode
}

# Every cursor setting under $base as text, to compare before and after.
function Snapshot($base) {
    $lines = foreach ($key in 'Control Panel\Cursors', 'Control Panel\Cursors\Schemes', 'Software\Microsoft\Accessibility') {
        if (-not (Test-Path "$base\$key")) { continue }
        $item = Get-Item -LiteralPath "$base\$key"
        foreach ($value in $item.GetValueNames() | Sort-Object) {
            $data = $item.GetValue($value, $null, 'DoNotExpandEnvironmentNames')
            "$key|$value|$($item.GetValueKind($value))|$data"
        }
    }
    $lines -join "`n"
}

function CursorValue($value) {
    (Get-Item $cursors).GetValue($value)
}

function IsInstalled($role) {
    $file = CursorValue $role
    if (-not $file -or -not (Test-Path $file)) { return $false }
    $original = "$PSScriptRoot\..\Cursors\$(Split-Path $file -Leaf)"
    (Get-FileHash $file).Hash -eq (Get-FileHash $original).Hash
}

$real = Snapshot 'HKCU:'
try {
    New-Item $cursors, $schemes, $accessibility -Force | Out-Null
    Set-ItemProperty $cursors '(default)' 'Windows Black'
    New-ItemProperty $cursors Arrow -Value '%SystemRoot%\cursors\arrow_r.cur' -PropertyType ExpandString | Out-Null
    New-ItemProperty $cursors Hand -Value '' -PropertyType ExpandString | Out-Null
    New-ItemProperty $cursors 'Scheme Source' -Value 2 -PropertyType DWord | Out-Null
    New-ItemProperty $cursors CursorBaseSize -Value 48 -PropertyType DWord | Out-Null
    New-ItemProperty $accessibility CursorSize -Value 2 -PropertyType DWord | Out-Null
    $before = Snapshot $root

    Check '--back fails when not installed' ((Setup --back) -eq 1 -and (Snapshot $root) -eq $before)
    Check 'unknown option is rejected' ((Setup --us) -eq 2 -and (Snapshot $root) -eq $before)
    Check 'bad size is rejected' ((Setup --use --size=40) -eq 2 -and (Snapshot $root) -eq $before)

    Check '--use' ((Setup --use) -eq 0)
    Check 'all 17 cursors installed' (@($roles | Where-Object { IsInstalled $_ }).Count -eq 17)
    Check 'size is kept' ((CursorValue CursorBaseSize) -eq 48)
    $expected = ($roles | ForEach-Object { CursorValue $_ }) -join ','
    Check 'scheme order' ((Get-Item $schemes).GetValue('Mac Black') -eq $expected)

    Check '--use --size=32' ((Setup --use --size=32) -eq 0)
    Check 'size is changed' ((CursorValue CursorBaseSize) -eq 32 -and (Get-Item $accessibility).GetValue('CursorSize') -eq 1)

    Check '--back restores everything' ((Setup --back) -eq 0 -and (Snapshot $root) -eq $before)
    Check 'no files left behind' (-not (Test-Path $folder))
    Check 'install and restore again' ((Setup --use) -eq 0 -and (Setup --back) -eq 0 -and (Snapshot $root) -eq $before)

    # With the backup gone, --back should fall back to the Windows default cursors.
    $null = Setup --use
    Remove-Item "$folder\before.json"
    Check 'does not back up its own cursors' ((Setup --use) -eq 0 -and -not (Test-Path "$folder\before.json"))
    Check '--back without a backup' ((Setup --back) -eq 0 -and (CursorValue '') -eq 'Windows Default' -and (CursorValue Arrow) -eq '')

    Check 'real settings untouched' ((Snapshot 'HKCU:') -eq $real)
}
finally {
    Remove-Item $root -Recurse -ErrorAction Ignore
    Remove-Item $folder -Recurse -ErrorAction Ignore
}

if ($script:failed) {
    "$($script:failed) failed"
    exit 1
}
'All passed'

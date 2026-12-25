# Tests the setup program on a copy of the cursor settings. The real settings and the cursor on the screen stay as they are.
#   pwsh tests/test.ps1
$ErrorActionPreference = 'Stop'
$exe = "$PSScriptRoot\..\MouseCursorSetup.exe"
$name = "MouseCursorTest$PID"; $root = "HKCU:\Software\$name"; $folder = "$env:TEMP\$name"
$script:bad = 0
function Check($what, $ok) { if ($ok) { "  ok    $what" } else { $script:bad++; "  FAIL  $what" } }
function Setup { $p = Start-Process $exe -ArgumentList (@($args) + "--test-root=Software\$name" + "--test-folder=$folder") -PassThru -WindowStyle Hidden; if (-not $p.WaitForExit(15000)) { $p.Kill(); return 'still running' }; $p.ExitCode }
function Values($r) { foreach ($k in "$r\Control Panel\Cursors", "$r\Control Panel\Cursors\Schemes", "$r\Software\Microsoft\Accessibility") { if (Test-Path $k) { $i = Get-Item -LiteralPath $k; $i.GetValueNames() | Sort-Object | ForEach-Object { "$($k.Substring($r.Length))|$_|$($i.GetValueKind($_))|$($i.GetValue($_, $null, 'DoNotExpandEnvironmentNames'))" } } } }
function Value($n) { (Get-Item "$root\Control Panel\Cursors").GetValue($n) }
$real = (Values 'HKCU:') -join "`n"
try {
    $keys = "$root\Control Panel\Cursors", "$root\Control Panel\Cursors\Schemes", "$root\Software\Microsoft\Accessibility"
    $keys | ForEach-Object { New-Item $_ -Force | Out-Null }
    $c = $keys[0]
    Set-ItemProperty $c '(default)' 'Windows Black'
    New-ItemProperty $c Arrow -Value '%SystemRoot%\cursors\arrow_r.cur' -PropertyType ExpandString | Out-Null
    New-ItemProperty $c Hand -Value '' -PropertyType ExpandString | Out-Null
    New-ItemProperty $c 'Scheme Source' -Value 2 -PropertyType DWord | Out-Null
    New-ItemProperty $c CursorBaseSize -Value 48 -PropertyType DWord | Out-Null
    New-ItemProperty $keys[2] CursorSize -Value 2 -PropertyType DWord | Out-Null
    $before = (Values $root) -join "`n"

    Check 'going back before it is used says no' ((Setup --back) -eq 1 -and ((Values $root) -join "`n") -eq $before)
    Check 'a typing mistake or a wrong size is an error and changes nothing' ((Setup --us) -eq 2 -and (Setup --use --size=40) -eq 2 -and ((Values $root) -join "`n") -eq $before)
    Check 'use works' ((Setup --use) -eq 0)
    $roles = 'Arrow Help AppStarting Wait Crosshair IBeam NWPen No SizeNS SizeWE SizeNWSE SizeNESW SizeAll UpArrow Hand Pin Person'.Split(' ')
    Check 'all 17 are set, and their files are the ones in Cursors' (@($roles | Where-Object { $f = Value $_; $f -and (Test-Path $f) -and (Get-FileHash $f).Hash -eq (Get-FileHash "$PSScriptRoot\..\Cursors\$(Split-Path $f -Leaf)").Hash }).Count -eq 17)
    Check 'the size stays as it was' ((Value CursorBaseSize) -eq 48)
    $list = (Get-Item $keys[1]).GetValue('Mac Black') -split ','
    Check 'the scheme lists them in the order of Windows' ((($roles | ForEach-Object { Value $_ }) -join ',') -eq ($list -join ','))
    Check 'another size can be chosen' ((Setup --use --size=32) -eq 0 -and (Value CursorBaseSize) -eq 32 -and (Get-Item $keys[2]).GetValue('CursorSize') -eq 1)
    Check 'going back restores everything, also after using it twice' ((Setup --back) -eq 0 -and ((Values $root) -join "`n") -eq $before)
    Check 'and leaves no files behind' (-not (Test-Path $folder))
    Check 'using it again after going back works' ((Setup --use) -eq 0 -and (Setup --back) -eq 0 -and ((Values $root) -join "`n") -eq $before)

    # Without the saved settings there must still be a way back.
    $null = Setup --use; Remove-Item "$folder\before.json"
    Check 'without saved settings, using it again does not save itself as the old set' ((Setup --use) -eq 0 -and -not (Test-Path "$folder\before.json"))
    Check 'and going back gives the cursors of Windows' ((Setup --back) -eq 0 -and (Value '') -eq 'Windows Default' -and (Value Arrow) -eq '')
    Check 'the real settings were not touched' (((Values 'HKCU:') -join "`n") -eq $real)
}
finally { Remove-Item $root -Recurse -ErrorAction Ignore; Remove-Item $folder -Recurse -ErrorAction Ignore }
if ($script:bad) { "$($script:bad) FAILED"; exit 1 } else { 'ALL PASSED' }

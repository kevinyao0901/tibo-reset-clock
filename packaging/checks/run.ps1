param([switch]$Live)
$ErrorActionPreference='Stop'
$package=Split-Path -Parent $PSScriptRoot
$work=Join-Path (Split-Path -Parent $package) '.packaging'
$java=$env:JAVA_HOME
if (!$java){$java=(Get-ChildItem -Directory "$work\jdk\jdk-17*" | Select-Object -First 1).FullName}
$jar=Join-Path $work 'json-test.jar'
$rules=Join-Path $package 'alert-rules.json'
$cases=Join-Path $work 'alert-cases.txt'
node "$PSScriptRoot\cases.mjs" $cases
if ($LASTEXITCODE) {throw 'Cannot create alert tests'}
& "$java\bin\javac.exe" -encoding UTF-8 -cp $jar -d $work "$package\android\AlertFeed.java" "$PSScriptRoot\Check.java"
if ($LASTEXITCODE) {throw 'Android check compile failed'}
& "$java\bin\java.exe" -cp "$jar;$work" io.github.kevinyao0901.tiboreset.Check $rules $cases
if ($LASTEXITCODE) {throw 'Android check failed'}
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /reference:System.Web.Extensions.dll "/out:$work\Check.exe" "$package\windows\AlertFeed.cs" "$package\windows\WindowsAlerts.cs" "$PSScriptRoot\Check.cs"
if ($LASTEXITCODE) {throw 'Windows check compile failed'}
$extra=@()
if ($Live) {$extra+='--live'}
& "$work\Check.exe" $rules $cases @extra
if ($LASTEXITCODE) {throw 'Windows check failed'}

$ErrorActionPreference='Stop'
$release=Join-Path (Split-Path -Parent $PSScriptRoot) 'release'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$apk=[IO.Compression.ZipFile]::OpenRead((Join-Path $release 'Tibo-Reset-1.2.0-Android.apk'))
$zip=[IO.Compression.ZipFile]::OpenRead((Join-Path $release 'Tibo-Reset-1.2.0-Windows-x64.zip'))
function Get-EntryDigest($entry) {
    if ($null -eq $entry) {throw 'Missing archive entry'}
    $inputStream=$entry.Open()
    $hash=[Security.Cryptography.SHA256]::Create()
    try { return [Convert]::ToBase64String($hash.ComputeHash($inputStream)) }
    finally {$hash.Dispose();$inputStream.Dispose()}
}
try {
    foreach($archive in @($apk,$zip)) {
        foreach($e in $archive.Entries){
            if($e.FullName -match '(\\|(^|/)\.\./|^/|\.dpapi|\.jks|\.p12|\.keystore|\.env|\.pfx|\.pem|\.git/)'){throw "Unexpected entry $($e.FullName)"}
        }
    }
    $app='Tibo Reset/'
    foreach($path in @('Tibo Reset.exe','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')){
        if(!$zip.GetEntry($app+$path)){throw "Missing $path"}
    }
    foreach($path in @('classes.dex','AndroidManifest.xml','assets/www/index.html','assets/www/lib/weekly.js','assets/www/alert-rules.json')){
        if(!$apk.GetEntry($path)){throw "Missing Android file $path"}
    }
    $count=0
    foreach($file in $zip.Entries){
        if(!$file.FullName.StartsWith($app+'www/') -or !$file.Name){continue}
        $path=$file.FullName.Substring($app.Length)
        if((Get-EntryDigest $file) -ne (Get-EntryDigest $apk.GetEntry('assets/'+$path))){throw "App mismatch $path"}
        $count++
    }
    if($count -lt 35){throw 'Missing website files'}
    foreach($line in Get-Content -LiteralPath (Join-Path $release 'SHA256SUMS.txt')){
        $hash,$path=$line -split '  '
        if((Get-FileHash -LiteralPath (Join-Path $release $path) -Algorithm SHA256).Hash -ne $hash){throw 'Checksum mismatch'}
    }
    Write-Output "Verified $count matching app assets, Windows launcher, Android entry points and release checksums."
} finally { $apk.Dispose(); $zip.Dispose() }

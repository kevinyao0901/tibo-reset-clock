$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$work = Join-Path $root '.packaging'
if (!$env:JAVA_HOME) {
    $env:JAVA_HOME = (Get-ChildItem -Directory "$work\jdk\jdk-17*" | Select-Object -First 1).FullName
}
if (!$env:ANDROID_BUILD_TOOLS) { $env:ANDROID_BUILD_TOOLS = "$work\tools\android-15" }
if (!$env:ANDROID_JAR) { $env:ANDROID_JAR = "$work\sdk\android-35\android.jar" }
foreach ($file in @("$env:JAVA_HOME\bin\javac.exe","$env:JAVA_HOME\bin\keytool.exe","$env:ANDROID_BUILD_TOOLS\aapt2.exe",$env:ANDROID_JAR,"$work\wv\lib\net462\Microsoft.Web.WebView2.Core.dll")) {
    if (!(Test-Path -LiteralPath $file)) { throw "Missing tool $file" }
}

# Use the same Android identity for updates. The encrypted password is tied to this Windows user.
$keyDir = Join-Path $env:LOCALAPPDATA 'TiboResetBuild'
$env:TIBO_STORE = Join-Path $keyDir 'tibo-release.p12'
$protected = Join-Path $keyDir 'pass.dpapi'
if (!(Test-Path -LiteralPath $keyDir)) { New-Item -ItemType Directory -Path $keyDir | Out-Null }
try {
    if (!(Test-Path -LiteralPath $protected)) {
        if (Test-Path -LiteralPath $env:TIBO_STORE) { throw 'Missing password for existing signing key' }
        $bytes = New-Object byte[] 36
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        $rng.GetBytes($bytes)
        $rng.Dispose()
        $secret = ConvertTo-SecureString -String ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
        $secret | ConvertFrom-SecureString | Out-File -LiteralPath $protected -NoClobber -Encoding ascii
    }
    $secret = ConvertTo-SecureString (Get-Content -LiteralPath $protected -Raw).Trim()
    $env:TIBO_STORE_PASSWORD = [Net.NetworkCredential]::new('', $secret).Password
    if (!(Test-Path -LiteralPath $env:TIBO_STORE)) {
        & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore $env:TIBO_STORE -storetype PKCS12 -storepass:env TIBO_STORE_PASSWORD -keyalg RSA -keysize 3072 -validity 10000 -alias tibo -dname "CN=Tibo Reset, O=Independent Project"
        if ($LASTEXITCODE) { throw 'Signing identity generation failed' }
    }
    node "$PSScriptRoot\assemble.mjs"
    if ($LASTEXITCODE) { throw 'Build failed' }
} finally {
    $env:TIBO_STORE_PASSWORD=$null
    $env:TIBO_STORE=$null
}

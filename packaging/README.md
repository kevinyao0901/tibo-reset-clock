# Tibo Reset desktop and Android packages

Both packages embed the same local HTML, scripts, globe textures, history and forecast inputs. Android serves assets inside a WebView and Windows uses a WebView2 virtual host. Neither starts a network listener. The packaged document allows data requests only to its local assets, local blobs and [Data: codex-reset.com](https://codex-reset.com/) at /api/feed. A visitor can open external links in their browser. The optional demo video is online.

There is no X token or hosted forecast endpoint in the synchronization path. The public mirror can be delayed or incomplete. The first successful sync builds this device's own next-week forecast. The app checks while visible and catches up when reopened. Forecasts, reminders and preferences stay in the app profile. Removing the Windows program folder leaves the profile under %LOCALAPPDATA%\TiboReset.

## Build on Windows x64

Use Node 24, PowerShell 7, Windows tar, .NET Framework 4.8 and the following dependencies. Place these in the ignored .packaging directory in the repository root.

- Use JDK 17 with JAVA_HOME set to the installation folder or unpack it as .packaging/jdk/jdk-17*.
- Point ANDROID_BUILD_TOOLS at the Android SDK Build Tools 35.0.0 folder and ANDROID_JAR at the SDK Platform 35 android.jar. The defaults are .packaging/tools/android-15 and .packaging/sdk/android-35/android.jar.
- Extract the [Microsoft.Web.WebView2 1.0.3537.50 NuGet package](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) under .packaging/wv. Include its LICENSE.txt.

From the repository root run

```powershell
node --test
pwsh -NoProfile -File packaging/build.ps1
pwsh -NoProfile -File packaging/verify.ps1
```

The release directory contains the APK, ZIP and SHA256SUMS.txt. The build checks APK signing, alignment and Android asset paths. Verification compares asset hashes between packages. Run the extracted Windows executable with --diagnostics for a hidden clean-profile check. Exit 0 indicates that the local calendar, history, live feed and weekly forecast loaded. Exit 1 means startup failed, 2 means timeout, 3 means offline and 4 means the mirror was unavailable or stale.

The first build creates a private Android signing identity in %LOCALAPPDATA%\TiboResetBuild. Its password is protected with Windows DPAPI for the current user. Keep a private recoverable backup of that signing identity for Android updates. Never upload it to a release. Independent builds use their own identity and cannot replace another developer's APK in place.

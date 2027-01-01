# Tibo Reset desktop and Android packages

Both packages embed the same local HTML, scripts, globe textures, history and forecast inputs. Android serves assets inside a WebView and Windows uses a WebView2 virtual host. Neither starts a network listener. The packaged document allows data requests only to its local assets, local blobs and [Data: codex-reset.com](https://codex-reset.com/) at /api/feed. A visitor can open external links in their browser. The optional demo video is online.

There is no X token or hosted forecast endpoint in the synchronization path. The public mirror can be delayed or incomplete. The first successful sync builds this device's own next-week forecast. While visible the apps reuse the public feed already fetched by the dashboard. With alerts enabled, Android registers one persisted network-constrained JobScheduler job at a requested 15-minute interval. Windows closes to a tray icon and uses its own HTTPS reader every five minutes. No autostart entry is added on Windows. Both keep opt-in times and deduplication keys on the device, reject stale feeds and ignore signals older than 48 hours. The app alerts on first detection of an eligible announcement. The ten-minute goal starts at the X post. It is neither a delay timer nor an expiry time. The app checks for a mirror observation separately from the announcement, including observations attached to earlier previews. When both appear in the same poll it sends the observed state only. Forecasts, reminders and preferences stay in the app profile. Removing the Windows program folder leaves the profile under %LOCALAPPDATA%\TiboReset.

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

The release directory contains the APK, ZIP and SHA256SUMS.txt. The build checks APK signing, alignment and Android asset paths. Verification compares asset hashes between packages. Run the extracted Windows executable with --diagnostics for a hidden clean-profile check. Exit 0 indicates that the local calendar, history, live feed, alert settings bridge and weekly forecast loaded. The test then closes the window with alerts on, polls from the background, restores the window and disables alerts in a temporary profile. No tray icon or real notifications are shown in this mode. Exit 1 means startup failed, 2 means timeout, 3 means offline and 4 means the mirror was unavailable or stale.

Codes 5–9 indicate a failure during the close, poll, restore or disable checks.

## Notification regression tests

Download [org.json 20250517](https://repo.maven.apache.org/maven2/org/json/json/20250517/json-20250517.jar) to .packaging/json-test.jar for JVM tests only. Android uses its own JSON classes. Run `pwsh -NoProfile -File packaging/checks/run.ps1` for the same 33 cases in Java and C#, including immediate detection and delayed delivery. Add `-Live` to verify the Windows background HTTP reader against the public mirror. The regression fixtures are synthetic and generate no OS notifications.

The first build creates a private Android signing identity in %LOCALAPPDATA%\TiboResetBuild. Its password is protected with Windows DPAPI for the current user. Keep a private recoverable backup of that signing identity for Android updates. Never upload it to a release. Independent builds use their own identity and cannot replace another developer's APK in place.

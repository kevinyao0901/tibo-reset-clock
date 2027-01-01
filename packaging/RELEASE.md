**Background alerts for Android and Windows**

Click the bell beside **Next reset**, choose **Tibo announces a reset**, **Reset observed**, or both, and select **Save changes**. Allow notifications if prompted. Use **Send test notification** to check delivery.

- **Android 9+** · Install the signed APK over v1.0.0. A current Android System WebView is required. Android schedules a network check every 15 minutes after the app closes. Battery settings can delay checks. Force stop suspends them until you reopen the app.
- **Windows 10/11 x64** · Exit the previous version, extract the complete ZIP and open **Tibo Reset.exe**. With alerts enabled, closing the window leaves Tibo Reset checking every five minutes in the system tray. Double-click the tray icon to reopen. **Quit and stop checks** exits. Open the app again after signing in. Requires [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The executable is unsigned.

The apps read @thsottiaux through the public mirror and keep alert preferences and deduplication history on the device. Notifications are off by default. The apps ignore events before opt-in, stale snapshots and events older than 48 hours. When a reset is already observed on first detection, only the observation is eligible. The observation comes from the mirror’s quota checks. Individual accounts can update later. Network and mirror delays may cause late or missed notifications.

**Android 和 Windows 后台提醒**

点击「下次重置」旁的「提醒」，选择「重置预告」「已观测到重置」或两者，点击「保存设置」。按提示允许通知，点击「发送测试通知」确认系统设置。

- **安卓 9 及以上** · 可直接覆盖安装旧版。关闭界面后，系统每 15 分钟安排一次联网检查。省电限制可能导致延迟。强行停止后需重新打开。
- **Windows 10/11 x64** · 退出旧版，完整解压 ZIP 后启动 **Tibo Reset.exe**。开启提醒后关闭窗口，程序在系统托盘每五分钟检查一次。双击图标可恢复窗口，右键可退出。重新登录后需再次启动。需要 WebView2 运行时，程序未做代码签名。

提醒默认关闭，设置与去重记录保存在本机。不会推送开启前的旧消息或超过 48 小时的记录。首次读取时如已观测到重置，仅提醒观测结果。镜像可能延迟或漏帖，个人账户到账时间可能不同。

**Verification** · 65 application tests and 24 alert cases per platform. Windows diagnostics exercised the local UI, close to tray, native live check, restore and disable with notification delivery suppressed. The APK signature and contents were checked. Android job execution and actual notification delivery on physical devices remain unverified.

[Data: codex-reset.com](https://codex-reset.com/) · [NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) · Independent project.

**Get two alerts for a Codex reset**

Turn on **Tibo announces a reset** and **Reset observed** with the bell beside **Next reset**. Select **Save changes**, allow notifications, then use **Send test notification**. Alerts are off by default.

- The first alert goes out as soon as the app detects an announcement. Our target is within 10 minutes of Tibo’s X post. A phrase like “in 24hours” counts from the original post, even if your device sees it later. A stated deadline takes priority.
- If the wording is unclear, a **Possible reset** alert shows Tibo’s original wording or an excerpt. Tap or click to read the full post on X.
- The second alert follows the mirror’s measured reset, even if it arrives before the deadline. Your account may update later. A forecast or passing deadline never triggers confirmation.

**Keep watch after closing the window**

- **Android 9+** · Install the signed APK over the previous version, open it once and check for the ongoing watch notification. It shows how long ago the app checked successfully. **Stop alerts** turns off monitoring. Reopen the app after a reboot or force stop. Requires a current Android System WebView. Live monitoring uses additional battery. Android also schedules a 15-minute backup job.
- **Windows 10/11 x64** · Quit the previous version from the tray, extract the complete ZIP to a new folder and run **Tibo Reset.exe**. With alerts on, closing the window keeps the tray icon active. Double-click to reopen. **Quit and stop checks** exits. Start the app again after signing in. Requires [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The Windows executable has no Authenticode signature.

The apps check the public mirror directly about every 3 minutes while the live watch or tray is running. Delivery within 10 minutes is a target. Device sleep, [Android Doze](https://developer.android.com/training/monitoring-device-state/doze-standby), network loss or a delayed mirror can make notifications late or prevent delivery. The apps ignore stale snapshots, events before opt-in and events over 48 hours old. If the first available check already shows an observation, only the observation alert is eligible. Preferences and notification history stay on the device.

**安卓与 Windows 后台提醒**

点击「下次重置」旁的「提醒」，同时开启「重置预告」和「已观测到重置」，保存并允许通知。点击「发送测试通知」检查设置。

- 发现预告后立即通知，目标为 Tibo 发帖后 10 分钟内送达。「24 小时后」按原帖发布时间计算，有明确截止时间时优先采用。措辞不确定时展示原文或节选，点击可查看 X 原帖。
- 镜像观测到重置后再次通知。预告到期或每周预测不会触发确认通知。若首次发现时已完成，仅提醒观测结果。个人账户到账可能稍晚。
- **安卓 9 及以上** · 可覆盖安装旧版。打开一次并确认常驻监测通知已出现。重启设备或强行停止后请重新打开。实时监测会增加耗电，系统另有 15 分钟备用任务。
- **Windows 10/11 x64** · 从托盘退出旧版，完整解压 ZIP 到新文件夹，再打开 **Tibo Reset.exe**。开启提醒后关闭窗口会继续在托盘运行。重新登录后需再次启动。需要 WebView2 运行时，程序未做代码签名。

实时监测和托盘运行时约每 3 分钟检查一次。休眠、网络、镜像延迟或系统限制可能导致提醒延迟或遗漏。设置与去重记录保存在本机。

**Verification** · 71 app tests, 82 alert cases per platform and 14 replay scenarios passed. In 1,365 simulated schedules per platform, detection took at most 9 minutes 15 seconds with a continuously running device, a 1-second network response and 0–6 minutes of mirror delay. This measures simulated detection only. The extracted Windows app passed a live mirror check, close-to-tray, background check, restore and disable in a temporary profile with notifications suppressed. The APK signature matches the earlier releases. Physical Android and real notification delivery remain unverified.

[Data: codex-reset.com](https://codex-reset.com/) · [NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) · Independent project.

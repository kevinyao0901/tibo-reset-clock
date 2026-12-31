# Tibo Reset · 全球重置时钟

在 3D 地球上选择城市，查看 @thsottiaux 公告中的 Codex 重置时间，追踪镜像观测并导出手机日历。独立项目，与 OpenAI 无隶属关系。

[打开网页版](https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/) · [重置历史和概率](https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/#history) · [16 秒竖屏介绍](https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/share.html) · [下载 MP4](https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/tibo-reset.mp4)

<a href="https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/share.html"><img src="public/tibo-cover.jpg" alt="下一次 Codex 重置，你这里是几点？" width="285"></a>

手机扫描 [二维码](mobile-qr.png) 或使用首页的「手机使用」菜单。Safari 通过分享菜单添加到主屏幕，Android 在浏览器菜单中安装或添加到主屏幕。

English is the default language. Use **中文** or **English** in the header to switch languages. The dashboard and video page share the preference. The original promo video has Chinese captions.

网页默认英文。点击顶部的「中文」或「English」即可切换，当前浏览器会记住语言与所选城市。

## [Forecast models](https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/#accuracy)

Tap the illustrated RESET button to compare seven forecasts. The button opens the dashboard and has no effect on account limits. Run `node scripts/backtest.mjs` to reproduce the comparison offline. Download the row-level CSV from **Models** to inspect individual cutoffs, outcomes and X post links.

| Model | 24h Brier (59 starts) | 48h Brier (58 starts) |
| --- | ---: | ---: |
| Weighted history + X mentions | **0.1185** | 0.1989 |
| Weighted history + open announcements | 0.1239 | 0.2052 |
| Weekday frequency | 0.1297 | **0.1679** |
| All-time frequency | 0.1297 | 0.1688 |
| Weighted history | 0.1404 | 0.2170 |
| Last 30 windows | 0.1493 | 0.2468 |
| Last 8 intervals | 0.1964 | 0.3315 |

Lower Brier scores mean smaller squared probability errors. The archive contains 69 distinct reset dates through December 30, 2026. Historical frequencies use completed UTC days. Weekday and rolling estimates include 10 and 5 observations at the all-time rate respectively. Weighted history uses exponential decay with a 21-day half-life. The interval method estimates the waiting time from the latest eight gaps. At each cutoff, the cumulative 48-hour probability is at least the 24-hour probability.

**Model selection.** March 5 through October 31, 2026 provided 241 midnight 24-hour starts and 240 midnight 48-hour starts. We selected weighted history by the lowest mean Brier score across both horizons. We then compared that control with two X rules on later dates. X calibration starts October 21 when all remaining observed resets have actual times. At each forecast, the conditional proportion uses earlier settled windows with the same signal plus five pseudo-observations at the control probability. Without a matching post it falls back to the control.

**Test period.** Forecasts start at 09:00 UTC daily from November 1 through December 29 for 24h and December 28 for 48h, near the daily logging time. Test outcomes use an observed global reset after the start through the end of the window. Days with only an archive date are excluded from intraday testing. Unreported resets can be missed. X rules are exploratory. The archive and post examples were available during development. Future logged predictions provide the independent check.

**Posts.** [Codex Reset News](https://www.codexreset-news.com/tibo?lang=en) provided 565 items, of which 443 were unedited direct X posts. Only post IDs, timestamps and derived features for relevant posts are stored. Each rule uses a 36-hour lookback from original publication, with eligibility delayed until the archive first saw the post. Mentions include recent confirmations and exclude banked resets. Previews require an unexpired parsed time or Pacific date and no subsequent observation. The CSV columns `instant` and `instantAdvance` show a hypothetical zero-delay feed. The [archive API](https://www.codexreset-news.com/developers?lang=en) can have gaps and late arrivals. To rebuild the features from a full snapshot, pass all JSON pages from `/api/v1/tibo/history` as file arguments to `node scripts/import-posts.mjs`. A later snapshot may differ.

**Limits.** Only 14 test starts had a recent mention. The 24-hour gain against weighted history fell from 15.6% to 5.9% for starts before December 24. Weekday frequency won on the earlier subset. Adjacent 48-hour windows overlap. Avoid inferring a reliable advantage from a holiday cluster. The live experiment uses [codex-reset.com](https://codex-reset.com/) for recent posts and observed resets. It keeps the historical X adjustment fixed, updates history from the feed and saves both estimates in new daily log entries at capture time. The existing provider odds stay separate.

## 重置历史和概率

热力图支持近 90 天、近 365 天和按年份查看。每列从周一开始，点击亮起的格子查看观测时间及原推，点击总次数打开按日期倒序排列的列表。手机上左右滑动可以浏览整年。按原推 ID 合并重复记录，个人添加的记录和未完成预告不计入历史。观测记录按所选城市的时区显示，只有日期的旧记录保留[镜像归档](https://codex-reset.com/api/timeline)的日期。热力图按观测时间归类，月历保留公告给出的预告时间。

实验性预测来自 [codex-reset.com 的公开接口](https://codex-reset.com/api/forecast)。[模型说明](https://tiboreset.com/forecast)介绍了近期重置间隔、@thsottiaux 的明确暗示和公开承诺如何影响估计。24 和 48 小时都是「至少发生一次全球重置」的累计概率，两者不能相加。区间表示估计的不确定性，不能推断个人到账时间。网页单独轮询预测，预测过期 30 分钟或落后于新预告和观测时隐藏数值。预测不写入日历或地球仪。

## [预测表现](https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/#accuracy)

展示 24 和 48 小时内至少观测到一次全球重置的概率。预测误差用 Brier 分数衡量，取每条概率和二元结果之差的平方的均值，越小越好。分组对比图同时显示每组的样本量。CSV 中的概率范围为 0 到 1，未核对的结果留空。

- **模型对比**并列显示五种历史模型与两种结合 X 的模型。首页卡通按钮直接打开对比。按 3 至 10 月的验证结果选出加权历史作对照，再用 11 至 12 月同一批日期测试。只使用当时已被归档站读取的原帖。点击「回测细节」查看节日影响与读取延迟，下载 CSV 可核对逐条预测。线上实验与服务方概率独立保存。
- **历史模拟**使用截至 2026-12-30 的 70 条归档及观测，按 UTC 合并成 69 个重置日。每天零点使用此前已完成的 8 个重置日间隔，按间隔结束距预测日的天数加权，半衰期 60 天。设加权平均间隔为 m 天，未来 d 天的概率为 1 − exp(−d/m)。基准为此前已结束的同长度窗口的经验发生率。未知日期按无记录处理，48 小时窗口重叠。无法还原历史 X 信号和服务方的精确公式。
- **实测记录**来自 [GitHub Actions](https://github.com/kevinyao0901/tibo-reset-clock/actions/workflows/forecast-log.yml) 留存的[公开日志](https://github.com/kevinyao0901/tibo-reset-clock/blob/forecast-log/forecast-log.json)。计划每天 UTC 09:17 读取一次，无须打开网页。每个 UTC 日仅保留第一条有效样本，同步带信号的显示值和同一时间的模型基准。观测时间落在预测时刻之后、窗口末尾及以前即记为发生。结束后 24 至 72 小时内要有一次有效的数据核对。缺少核对、只有日期且无法判定是否发生时排除。镜像延迟、漏记或工作流中断都可能影响结果。
- **镜像回测**单列服务方的 backtest 汇总值。公开接口没有注明预测时长或每次打分的明细，不能与本项目的回测直接比较。

实测日志由脚本 `node scripts/record.mjs <JSON路径>` 更新。工作流只推送到独立的 forecast-log 分支。静态网站读取该文件，网络中断时保留已校验的本地记录和采样时间。日志仅包含公开预测和核对数据。

## 时间与数据

Data: [codex-reset.com](https://codex-reset.com/) · [镜像开发文档](https://tiboreset.com/developers) · [数据接口](https://codex-reset.com/developers)

网页直接读取免费公开的 /api/feed，无需 X 账号、付费 API 或服务器密钥。页面在前台每 5 分钟检查一次，切回页面时会检查缓存是否到期。镜像服务负责后台归档。浏览器关闭时本应用不执行轮询或发送推送，重新打开时读取镜像能提供的近期公告与历史记录。点击动态旁的同步状态可以查看上次抓取时间、手动刷新或了解错误。请求遵守每分钟一次的限制和 Retry-After。浏览器离线时优先显示历史缓存，首次使用的备用数据取自 2026-12-30 的公开接口。

推文动态只记录能识别时间的 @thsottiaux 重置公告与有明确观测时间的记录。预告时刻与观测时间分别显示。仅公布日期时使用太平洋日历日。模糊暗示、重置卡、单独的完成通报不产生精确时间标记。历史记录可能不完整。12 月 11 日的历史摘要缺少时刻，按[公开时间轴](https://recodex.lol/zh/timeline)补录。

地球仪、平面地图、搜索和世界巡航共用一条重置预告。城市标签依据该次重置发生时的时区和夏令时换算。尚无下次预告时显示「待预告」。最新一条明确给出时间的 Tibo 公告一旦到达预告时间，就会由倒计时切换到「本次重置 · 待确认」，直到有对应的完成记录或更新的公告。时间对照表中分列推文发布与预告时间。已观测记录保留原预告截止时间，镜像观察时刻另外标明。若全球观测挂在早期预告下，仅在同一个美西日期、同一全球范围、观测时间落在唯一一条正式推文发布与截止之间时关联，标注为「已观测」。它不能证明所有账户都已到账。没有后续预告时，点击「回看上次」可对照各城市的观测时刻。个人记录在当前浏览器中单独标注。

首页支持拖动、缩放、开场动效重播和 12 站全屏世界巡航。首次使用默认跟随系统对动画的偏好，点击播放或暂停后记住选择。巡航中可用左右键切换并按 Esc 退出。地表来自 NASA 历史合成图，太阳位置由当前 UTC 时间计算。发光弧线用于视觉引导。

点击城市标签或地图附近选择时区，也可以按城市名、IANA 名称、UTC 偏移搜索。默认使用设备时区的代表城市。地图取最近收录城市，边境地区请按城市名核对。[地理数据说明](GEO.md)

个人记录、城市偏好与镜像缓存保存在当前浏览器。点击记录可查看原推和导出 ICS。对于未来的重置公告，文件附带提前 10 分钟的提醒，导入系统日历后由日历应用触发。导出的日程不会跟随后续推文自动修改。

## 本地开发

使用 Node.js 20 或更高版本。项目没有运行时包依赖。

```powershell
git clone https://github.com/kevinyao0901/tibo-reset-clock.git
Set-Location tibo-reset-clock
node --test
node server.mjs
```

本地服务仅监听 [127.0.0.1](http://127.0.0.1:4173/)。编辑 public、lib 或 data 后运行 `node build.mjs` 更新 site/dist。将 site/dist 发布到静态站点的根目录。若自行部署，请同时更新页面链接、二维码和分享页中的域名。

## 宣传短片

短片文件在 public/tibo-reset.mp4，1080 × 1920，30 fps，16 秒，静音中文字幕。以 2026 年 12 月 30 日的公开记录演示功能。地球影像由 NASA Earth Observatory 提供，见 [GEO.md](GEO.md)。可在安装了 Microsoft YaHei 字体的 Windows 开发环境中用以下命令重新渲染。

```powershell
Set-Location promo
npm install --ignore-scripts
node render.mjs
```

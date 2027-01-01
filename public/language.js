// Keep the city key stable across languages and translate only what visitors see.
const pref='tibo:language';
let language='en';
if(typeof document!=='undefined'){
  try{language=localStorage.getItem(pref)==='zh'?'zh':'en'}catch{}
  const override=new URL(location.href).searchParams.get('lang');
  if(override==='en'||override==='zh')language=override;
}
export const en=typeof document!=='undefined'&&language==='en';
export const t=(english,chinese)=>en?english:chinese;
export const cityName=c=>en?c.en:c.name;

const labels={
  "Explore Codex reset times by city, browse historical resets and check the forecast for next week.": "在地球上选择时区，浏览历史重置记录与下周预测。",
  "Tibo Reset · Global reset clock": "Tibo Reset · 全球重置时钟",
  "Select a city on the globe to see local Codex reset times.": "在地球仪上选择城市，查看各地的 Codex 重置时间。",
  "Main navigation": "主导航",
  "Overview": "总览",
  "History": "重置历史",
  "Calendar": "重置日历",
  "Posts": "推文动态",
  "Video": "分享短片",
  "Mobile": "手机使用",
  "Add reset": "添加记录",
  "Local time and upcoming reset": "当前时间与最近重置",
  "Choose city and time zone": "选择城市和时区",
  "Local time": "本地时间",
  "Use analog clock": "切换指针时钟",
  "Next reset": "下次重置",
  "Loading reset announcements…": "正在读取重置公告",
  "World time zones": "世界时区地图",
  "Drag to rotate the globe and select a city to change time zones": "拖动旋转地球，点击城市切换时区",
  "Select the nearest city on the map or search for a precise time zone": "点击地图切换到附近城市的时区，或用城市搜索精确选择",
  "Last reset": "回看上次",
  "Play": "播放动效",
  "Play the globe intro": "播放地球开场动画",
  "TIBO RESET　/　WORLD TOUR": "TIBO RESET　/　世界巡航",
  "End tour": "结束巡航",
  "Previous city": "上一站",
  "Pause tour": "暂停巡航",
  "Next city": "下一站",
  "Use this zone": "使用此时区",
  "Explore reset times in full screen": "全屏查看各地重置时间",
  "World tour": "世界巡航",
  "Flat map": "平面地图",
  "Find city": "搜索城市",
  "Zoom out": "缩小地图",
  "Zoom in": "放大地图",
  "Expand map": "展开地图",
  "View reset history": "查看重置历史列表",
  "Loading": "读取中",
  "History range": "重置历史时间范围",
  "365 days": "近 365 天",
  "90 days": "近 90 天",
  "M": "一",
  "W": "三",
  "F": "五",
  "S": "日",
  "Scroll the reset heatmap horizontally": "历史热力图，可左右滚动",
  "Choose a day with a reset": "选择有重置记录的日期",
  "None": "无记录",
  "Date only": "仅日期",
  "Observed": "已观测",
  "Multiple": "多次",
  "Reading the chart": "记录说明",
  "Reset odds": "重置概率",
  "Method": "预测依据",
  "Next week": "下周预测",
  "How it works": "如何预测",
  "Weekly track record": "每周预测表现",
  "Explore past weekly forecasts": "查看以往每周的预测和结果",
  "View results": "查看结果",
  "Ask cartoon Tibo for another tip": "让卡通 Tibo 再说一句",
  "Previous observation": "上一次观测",
  "Next observation": "下一次观测",
  "Observation details": "观测详情",
  "Share replay": "分享回放",
  "Copy replay link": "复制回放链接",
  "Exit replay": "退出回放",
  "Another tip": "换一句",
  "Psst… want a peek at next week?": "嘘……想提前看看下周吗？",
  "See forecast": "看看预测",
  "Experimental forecast": "实验性预测",
  "Forecast performance": "预测表现",
  "Forecast horizon": "预测时长",
  "24 hours": "24 小时",
  "48 hours": "48 小时",
  "Evaluation series": "评估数据",
  "Historical replay": "历史模拟",
  "Live record": "实测记录",
  "Scoring guide": "如何评分",
  "Loading forecast records…": "正在读取预测记录…",
  "Waiting for the provider’s backtest": "镜像回测数据待更新",
  "Previous month": "上个月",
  "Next month": "下个月",
  "Today": "今天",
  "Tu": "二",
  "Th": "四",
  "Sa": "六",
  "Announced": "重置预告",
  "Personal": "个人记录",
  "Archived": "归档",
  "Check sync status": "查看同步状态",
  "Connecting": "连接中",
  "All posts": "全部动态",
  "Independent project · Unaffiliated with OpenAI": "独立制作 · 非 OpenAI 官方产品",
  "Close": "关闭",
  "Search by city, time zone or UTC offset": "搜索城市、时区或 UTC 偏移",
  "Search for a city or time zone": "搜索城市或时区",
  "Title": "标题",
  "e.g. Codex reset": "例如，Codex 额度重置",
  "Reset time": "重置时间",
  "Time precision": "时间类型",
  "Exact time": "指定时间",
  "Deadline": "最晚时间",
  "Approximate time": "大致时间",
  "Confirmed reset": "已确认的重置时间",
  "Post URL": "推文链接",
  "Saved in this browser only.": "记录仅保存在当前浏览器。",
  "Save to calendar": "保存到日历",
  "Tibo Reset · Watch the demo": "Tibo Reset · 全球重置时钟｜介绍短片",
  "Choose a city, convert Tibo’s announced reset time and add it to your calendar.": "在地球上选一座城市，把 Tibo 公告里的 Codex 重置时间换算成当地时间，加入你的日历。",
  "Watch how to explore Codex reset times around the world.": "看一段短片，了解如何在世界地图上查看 Codex 重置时间。",
  "Tibo Reset video cover": "Tibo Reset 全球重置时钟短片封面",
  "GitHub": "GitHub 源码",
  "Stop Refreshing X. Catch the Next Codex Reset.": "别再刷 X 了！Codex 重置，让它提醒你",
  "Stop refreshing X.": "别再刷 X 了！",
  "Catch the next Codex reset.": "Codex 重置，让它提醒你",
  "Tibo Reset demo with instrumental music and Chinese captions": "Tibo Reset 介绍短片，纯音乐、中文字幕",
  "Android and Windows alert you as soon as they detect Tibo’s reset announcement on X. We aim to reach you within 10 minutes of his post.": "安卓和 Windows 应用一发现 Tibo 在 X 上发布的重置预告就会提醒你，目标是发帖后 10 分钟内送达。",
  "What affects alert timing?": "哪些因素会影响提醒时间？",
  "Enable both alerts for an announcement and a second alert when the mirror observes the reset. Unclear reset posts show Tibo’s own words and a link to X. Weekly forecasts never trigger alerts.": "开启两项提醒，分别在发现预告和镜像观测到重置时收到通知。措辞不确定时显示 Tibo 原话，可点击查看 X 原帖。每周预测不会触发提醒。",
  "Both apps check about every 3 minutes while active. Keep the Android live watch or Windows tray icon running when you close the window. Android has a 15-minute backup check. Sleep, mirror delays and network interruptions can delay alerts.": "两款应用运行时约每 3 分钟检查一次。关闭窗口后请保留安卓实时监测或 Windows 托盘图标。安卓另有 15 分钟备用检查。休眠、镜像延迟或断网可能影响送达。",
  "In the video, Tibo posted at 10:37 Tokyo time. The alert target was 10:47. The mirror observed the reset at 10:48, before the 11:00 deadline.": "以片中的东京时间为例，Tibo 在 10:37 发帖，提醒目标是 10:47 前送达。镜像在 10:48 观测到重置，早于预告的 11:00 截止时间。",
  "The optional calendar reminder is separate. It runs 10 minutes before the scheduled time saved in your calendar.": "日历提醒是另一项可选功能，会在导入日历的预定时间前 10 分钟触发。",
  "Loading video…": "视频加载中…",
  "Video format": "视频画幅",
  "Landscape 16:9": "横屏 16:9",
  "Portrait 9:16": "竖屏 9:16",
  "Jump to a scene": "跳转到片段",
  "World clock": "世界时钟",
  "Replay": "回放",
  "Forecast": "预测",
  "Alerts": "提醒",
  "Setup guide ↗": "安装说明 ↗",
  "AI-generated music": "AI 配乐",
  "Watch the video": "打开短片",
  "Global reset clock": "全球重置时钟",
  "Next reset.": "下一次重置，",
  "Your local time.": "你那里几点？",
  "Choose a city on the globe to see Tibo’s announced Codex reset in your time zone. Then add it to your phone’s calendar.": "在地球上选一座城市，查看 Tibo 公告里的 Codex 重置时间。换算成当地时间后，还能加入手机日历。",
  "Open reset clock": "打开重置时钟",
  "Copy link": "复制链接",
  "Press and hold to copy the video page URL": "长按复制短片页面链接",
  "Download video": "下载短片",
  "28s · Chinese captions · 1080p": "28 秒 · 中文字幕 · 1080p",
  "Independent, unofficial project": "独立制作 · 非官方项目"
};
function localize(parent){
  for(const el of parent.querySelectorAll('*')){
    if(el.tagName==='TEMPLATE')localize(el.content);
    for(const key of ['aria-label','placeholder','title','content']){
      const keyText=el.getAttribute(key);
      if(Object.hasOwn(labels,keyText))el.setAttribute(key,labels[keyText]);
    }
    for(const n of el.childNodes){
      if(n.nodeType!==3)continue;
      const key=n.data.trim();
      if(Object.hasOwn(labels,key))n.data=n.data.replace(key,labels[key]);
    }
  }
}
if(typeof document!=='undefined'){
  document.documentElement.lang=en?'en':'zh-CN';
  if(!en)localize(document);
  const button=document.querySelector('#language');
  button.textContent=t('中文','English');
  button.setAttribute('aria-label',t('Switch to Chinese','切换到英文'));
  button.title=button.getAttribute('aria-label');
  button.onclick=()=>{
    const next=t('zh','en'),url=new URL(location.href);
    try{localStorage.setItem(pref,next);url.searchParams.delete('lang')}
    catch{url.searchParams.set('lang',next)}
    if(url.href===location.href)location.reload();else location.replace(url);
  };
}

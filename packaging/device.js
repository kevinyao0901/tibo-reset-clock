// Translate only this app's blob downloads into an Android document picker.
if(window.TiboFiles){
  document.addEventListener('click',async event=>{
    const a=event.target.closest('a[download]');
    if(!a||!a.href.startsWith('blob:'+location.origin+'/'))return;
    event.preventDefault();
    try{
      const blob=await fetch(a.href).then(r=>r.blob());
      const reader=new FileReader();
      reader.onload=()=>window.TiboFiles.save(a.download,reader.result.split(',')[1]);
      reader.readAsDataURL(blob);
    }catch{
      const label=document.documentElement.lang==='en'?'Unable to save file':'无法保存文件';
      const parent=document.querySelector('dialog[open] #content')||document.body;
      const message=document.createElement('p');message.textContent=label;
      parent.append(message);
    }
  },true);
}
// Exit codes for a clean-profile Windows installation check. No personal data leaves the app.
if(location.search==='?check=1'&&window.chrome?.webview){
  const inspect=()=>{
    const state=document.querySelector('#sync')?.classList;
    const localReady=document.querySelector('#list .row')&&document.querySelector('#grid .day')&&document.querySelector('#weekResult strong');
    if(!localReady||!document.querySelector('#resetAlerts[data-ready]'))return;
    if(state.contains('live')&&document.querySelector('#odds .dial strong'))window.chrome.webview.postMessage('live');
    else if(state.contains('offline'))window.chrome.webview.postMessage('offline');
    else if(state.contains('error')||state.contains('limit')||state.contains('stale'))window.chrome.webview.postMessage('error');
  };
  setInterval(inspect,500);
}

// A local bridge carries only settings and a validated snapshot of the public feed.
document.addEventListener('DOMContentLoaded',()=>{
  const android=window.TiboAlerts,desktop=window.chrome?.webview;
  if(!android&&!desktop)return;
  const send=value=>android?android.message(value):desktop.postMessage(value);
  const zh=document.documentElement.lang.startsWith('zh');
  const t=(a,b)=>zh?b:a;
  const make=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text)el.textContent=text;
    return el;
  };
  let flags=0,checked=0,blocked=false;
  const bell=make('button','alertBell');
  bell.id='resetAlerts';bell.type='button';bell.setAttribute('aria-haspopup','dialog');
  bell.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 9a6 6 0 1 0-12 0c0 5-2.5 5-2.5 8h17C20.5 14 18 14 18 9ZM10 20a2.5 2.5 0 0 0 4 0M12 2v1"/></svg>';
  const caption=make('span');bell.append(caption);
  document.querySelector('.trackLabel').append(bell);
  const status=make('p','alertStatus');status.setAttribute('role','status');
  const panel=make('section','alertPanel');
  const row=(label,tip)=>{
    const line=make('label','alertRow');
    const input=make('input');input.type='checkbox';input.setAttribute('role','switch');
    input.setAttribute('aria-label',label);
    const block=make('span');block.append(make('strong','',label),make('small','',tip));
    line.append(block,input);panel.append(line);
    return input;
  };
  const announced=row(t('Tibo announces a reset','重置预告'),t('Alerts on detection. If the wording is unclear, tap the notification to read Tibo’s original post on X.','一发现预告就提醒。措辞不确定时，点通知查看 Tibo 的 X 原帖。'));
  const confirmed=row(t('Reset observed','已观测到重置'),t('When the mirror detects a quota update. Individual accounts may update later.','镜像观测到额度更新时提醒。各账户到账时间可能不同。'));
  const cadence=android?t('A live notification keeps watch after you close the app. Checks run about every 3 minutes. Sleep, network and battery limits can delay them. Force stop pauses checks. Reopen after a restart.',
    '关闭应用后，常驻通知会继续监测，约每 3 分钟检查一次。休眠、网络和省电限制可能造成延迟。强行停止会暂停检查，设备重启后请重新打开。'):
    t('Close the window to keep checking in the tray about every 3 minutes. Sleep and network delays can interrupt checks. Quit from the tray to stop.',
      '关闭窗口后会在系统托盘约每 3 分钟检查一次。休眠或网络延迟会影响检查。从托盘退出后停止。');
  const save=make('button','primary',t('Save changes','保存设置'));
  const test=make('button','plain',t('Send test notification','发送测试通知'));
  const settings=make('button','link',t('Open notification settings','打开通知设置'));
  const footer=make('div','alertFooter');
  const credit=make('a','credit','Data: codex-reset.com');credit.href='https://codex-reset.com/';credit.target='_blank';credit.rel='noreferrer';
  footer.append(test,settings,credit);
  panel.append(make('p','detail',cadence),status,save,footer);
  const selection=()=>Number(announced.checked)+Number(confirmed.checked)*2;
  function update(){
    bell.classList.toggle('active',!!flags&&!blocked);
    caption.textContent=blocked?t('Blocked','已拦截'):flags?t('Alerts on','提醒已开'):t('Alerts','提醒');
    bell.title=t('Reset notifications','重置通知')+' · '+caption.textContent;
    bell.setAttribute('aria-label',bell.title);
    save.disabled=selection()===flags&&!blocked;
    save.textContent=!selection()&&flags?t('Turn off alerts','关闭提醒'):t('Save changes','保存设置');
    test.hidden=!flags||blocked;
    settings.hidden=!android||!blocked;
  }
  function redraw(result){
    announced.checked=!!(flags&1);confirmed.checked=!!(flags&2);
    update();
    const time=checked?new Date(checked).toLocaleString(zh?'zh-CN':'en',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
    status.textContent=blocked?t('Notifications are blocked. Allow them in Android settings, then save your choices.','通知已被拦截。请在 Android 设置中允许通知，然后保存选择。'):
      result==='fallback'?t('Live watch unavailable. Android will use 15-minute checks.','实时监测不可用，安卓将改用 15 分钟检查。'):
      result==='failed'?t('Could not update alerts. Try again.','未能保存提醒，请重试。'):
      result==='test'?t('Test sent. Check your device’s notification settings if it didn’t appear.','已发送测试通知。如未收到，请检查系统通知设置。'):
      !flags?t('Alerts are off.','提醒已关闭。'):
      time?t('Alerts on · Last check ','提醒已开 · 上次检查 ')+time:t('Alerts on · Waiting for a fresh feed','提醒已开 · 等待最新数据');
  }
  window.tiboAlertState=(mode,last,result)=>{
    bell.dataset.ready='true';
    flags=Number(mode);checked=Number(last);blocked=result==='blocked';
    redraw(result);
  };
  if(!android)desktop.addEventListener('message',e=>{
    if(typeof e.data==='string'&&/^[0-3]\|\d+\|[a-z]+$/.test(e.data))window.tiboAlertState(...e.data.split('|'));
  });
  panel.onchange=update;
  save.onclick=()=>{save.disabled=true;send('save:'+selection())};
  test.onclick=()=>send('test');
  settings.onclick=()=>send('settings');
  const sync=()=>send(zh?'state:zh':'state:en');
  bell.onclick=()=>{
    const dialog=document.getElementById('modal');
    document.getElementById('modalTitle').textContent=t('Reset notifications','重置通知');
    document.getElementById('content').replaceChildren(panel);
    redraw('state');sync();dialog.showModal();dialog.scrollTop=0;
  };
  window.addEventListener('tibo-feed',event=>{
    if(flags&&!blocked)send('feed:'+JSON.stringify(event.detail));
  });
  redraw('state');sync();
});

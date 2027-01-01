import {showPostcard,postcardData} from './postcard.js';
import {pacificBounds,localSpan,dateExplorer} from './date-window.js';
import {en,t,cityName} from './language.js';
import { $, icon, node, pad, dayKey, parts, hm, offsetLabel, toInstant } from './ui.js';
import { upcoming,resetText,awaiting,mapTitle,recordedResets,replayId } from './reset.js';
import { mountInsights } from './insights.js?v=14';
import { mountMap } from './map.js';
import { onDevice, monitor, read, save, manual, updateManual } from './data.js';

const PACIFIC='America/Los_Angeles', modal=$('#modal'), box=$('#content');
const systemZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
const utc={name:'世界协调时',zone:'UTC',en:'UTC'};
const local={name:'本地时间',zone:systemZone,en:'Local'};
const cities=await fetch('/cities.json').then(r=>r.json()).catch(()=>[]);
const allZones=[...cities,utc];
const saved=read('tibo:city',null);
let old;try{old=localStorage.getItem('tibo-zone')}catch{}
const forZone=z=>allZones.find(c=>c.zone===z);
let current=allZones.find(c=>c.name===saved?.name&&c.zone===saved.zone)||
  forZone(old)||forZone(systemZone)||local;
let map, source={events:[]}, events=[], calendarEvents=[], nextEvent, cursor, currentDay, lastMinute, refresh;
let analog=read('tibo:analog',false), showAll=false, install;
const today=()=>dayKey(Date.now(),current.zone);
const observations=()=>recordedResets(events);
const archived=e=>e.type==='archive';
const eventDay=e=>e.type==='day'||archived(e)?e.date:dayKey(e.at,current.zone);
const monthName=m=>['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m)-1];
const dateString=(key,year=false)=>{
  const [y,m,d]=key.split('-');
  if(en)return monthName(m)+' '+Number(d)+(year?', '+y:'');
  return (year?y+' 年 ':'')+Number(m)+' 月 '+Number(d)+' 日';
};
const weekday=key=>{const i=new Date(key+'T12:00Z').getUTCDay();return en?['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][i]:'星期'+'日一二三四五六'[i]};
const when=(at,zone=current.zone)=>dateString(dayKey(at,zone))+' '+hm(at,zone);
const dayOnly=e=>e.type==='day';
const confirmed=e=>!!e.verifiedAt||e.type==='confirmed';
const personal=e=>e.source==='manual';
const suffix=e=>({before:t(" deadline",' 前'),around:t(" approx.",' 左右'),observed:t(" observed",' 观测到')}[e.precision]||'');
const translatedDetail=e=>{
  if(!en||!e.detail)return e.detail;
  if(e.precision==='observed')return 'The mirror detected a quota update. Timing may vary by account.';
  if(e.dateBasis==='relative')return 'Calculated from the original post time using “'+e.relative+'”.';
  if(e.type==='day')return 'Tibo gave a Pacific calendar date. The exact time is still unknown.';
  const stamp=e.detail.match(/为 (.*?) (?:前|左右)/)?.[1];
  if(stamp)return e.precision==='before'?'Tibo gave a deadline of '+stamp+'. The reset may arrive sooner.':'Tibo estimated '+stamp+'. The actual time may vary.';
  return 'See the original post for the wording of this announcement.';
};
const eventTitle=e=>!en||personal(e)?e.title:archived(e)?'Archived Codex reset':e.precision==='observed'?'Quota reset observed':e.precision==='before'?'Codex reset deadline':'Codex reset announcement';
const explanation=e=>e.id==='x-2138086935554113935'?t("The post said “by 6pm PST” without a date. It was posted at 17:37 Pacific on Dec 29, about 23 minutes before that deadline. The previous announcement also pointed to Dec 29.",'原推写了“by 6pm PST”，没有注明日期。发推时美西是 12 月 29 日 17:37，按当天 18:00 推算，相隔约 23 分钟。此前一条预告也指向美西 12 月 29 日。'):translatedDetail(e);
const fullTime=e=>archived(e)?dateString(e.date)+t(" (archived)",'（归档）'):dayOnly(e)?dateString(e.date)+t(" (Pacific)",'（太平洋时间）'):when(e.at)+suffix(e);
const status=e=>personal(e)?t("Personal",'个人记录'):e.verifiedAt?t("Observed",'已观测'):confirmed(e)?t("Confirmed",'已确认'):dayOnly(e)?t("Date only",'仅日期'):Date.parse(e.at)>Date.now()?t("Scheduled",'预告'):t("Pending",'待确认');
const color=e=>personal(e)?'me':confirmed(e)?'ok':'';
const credit=()=>link('Data: codex-reset.com','https://codex-reset.com/','credit');
function link(label,url,cls='link'){
  const el=node('a',cls,label);el.href=url;el.target='_blank';el.rel='noopener noreferrer';return el;
}
function button(label,action,cls='plain'){
  const b=node('button',cls,label);b.type='button';b.onclick=action;return b;
}
function icons(parent=document){
  parent.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
}
function toast(msg){
  const el=$('#toast');el.textContent=msg;el.classList.add('show');
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2800);
}
function open(title,template){
  $('#modalTitle').textContent=title;box.replaceChildren();
  if(template)box.append($(template).content.cloneNode(true));
  icons(box);
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;return box;
}
function selectCity(c){
  current=c===local?(forZone(systemZone)||local):c;
  save('tibo:city',{name:current.name,zone:current.zone});
  if(modal.open)modal.close();
  map?.change(current);currentDay=null;cursor=null;
  tick();syncBadge();toast(cityName(current)+' · '+offsetLabel(current.zone));
}
function picker(){
  const shown=map?.shown()??nextEvent;
  open(t("Choose a time zone",'选择时区'),'#zoneTemplate');
  const field=box.querySelector('input'),zones=$('#zones');
  const options=[local,utc,...cities];
  const list=options.map(c=>({c,offset:offsetLabel(c.zone,shown?.at)}));
  if(shown)zones.before(node('p','subtle',shown.source==='manual'?t("Local times for your personal entry",'右侧为个人记录的重置时间'):t("Local times · ",'右侧为各地时间 · ')+mapTitle(shown)));
  function search(){
    const query=field.value.trim().toLowerCase().replaceAll(' ','');
    zones.replaceChildren();
    for(const {c,offset} of list){
      const keyword=[c.name,c.en,c.zone,offset,c===cities[1]?'tibo 太平洋时间 PST PDT':''].join('|').toLowerCase().replaceAll(' ','');
      if(!keyword.includes(query))continue;
      const b=button('',()=>selectCity(c),'zoneOption');
      b.innerHTML=icon(c===current?'check':'globe');
      b.append(node('strong','',cityName(c)),node('small','',c===local?systemZone:(en?c.zone:c.en)+' · '+offset));
      if(shown)b.append(node('span','',resetText(shown,c.zone)));
      zones.append(b);
    }
    if(!zones.childElementCount)zones.append(node('p','subtle',t("No cities found. Try a name or UTC offset.",'找不到该地点，试试英文名或 UTC 偏移。')));
    zones.scrollTop=0;
  }
  field.oninput=search;search();field.focus();
}
function updateDial(){
  $('#time').hidden=analog;$('#dial').hidden=!analog;
  const b=$('#dialToggle');b.innerHTML=icon(analog?'digital':'clock');
  b.title=analog?t("Use digital clock",'切换数字时钟'):t("Use analog clock",'切换指针时钟');b.setAttribute('aria-label',b.title);
}
function tick(){
  const now=new Date(),p=parts(now,current.zone),key=today();
  $('#hm').textContent=p.hour+':'+p.minute;
  $('#ss').textContent=':'+p.second;
  $('.scale').style.setProperty('--second',Number(p.second)*100/60+'%');
  if(analog){
    const hands=$('#dial').children;
    [p.hour*30+p.minute*.5,p.minute*6+p.second*.1,p.second*6].forEach((v,i)=>hands[i].style.transform=`rotate(${v}deg)`);
    $('#dialToggle').setAttribute('aria-label',hm(now,current.zone)+t(" Use digital clock",' 切换数字时钟'));
  }
  if(currentDay!==key||lastMinute!==p.minute){
    if(!currentDay||cursor===currentDay.slice(0,7))cursor=key.slice(0,7);
    currentDay=key;lastMinute=p.minute;
    $('#dateLine').textContent=dateString(key,true)+'　'+weekday(key);
    $('#cityName').textContent=cityName(current);$('#utcOffset').textContent=offsetLabel(current.zone);
    map?.tick();render();
  }
  if(nextEvent?.type==='day'&&nextEvent.date<dayKey(now,PACIFIC))render();
  if(nextEvent?.at&&$('#nextTitle').classList.contains('count')){
    const diff=Math.ceil((Date.parse(nextEvent.at)-Date.now())/1000);
    if(diff<=0){render();return}
    const d=Math.floor(diff/86400);
    $('#nextTitle').textContent=(d?d+t("d ",' 天 '):'')+[Math.floor(diff%86400/3600),Math.floor(diff/60)%60,diff%60].map(pad).join(':');
  }
}
function tracker(){
  nextEvent=upcoming(events);
  const next=nextEvent?.at?nextEvent:undefined;
  const vague=nextEvent?.type==='day'?nextEvent:undefined;
  map?.schedule(nextEvent,observations());
  const latest=nextEvent||events.find(e=>!personal(e))||events[0];
  const pending=awaiting(next);
  $('#nextTitle').classList.toggle('count',!!next&&!pending);
  $('#trackerTitle').textContent=pending?t("Current reset",'本次重置'):next?.precision==='before'?t("Until deadline",'距预告截止'):next?t("Reset in",'距预定重置'):t("Next reset",'下次重置');
  $('#eventTag').hidden=!pending;
  $('#eventTag').textContent=pending?t("Pending",'待确认'):'';
  if(pending)$('#nextTitle').textContent=fullTime(next);
  else if(!next)$('#nextTitle').textContent=vague?dateString(vague.date)+t(" · Pacific",' · 太平洋时间'):t("Awaiting news",'等待下一次预告');
  const info=$('#nextDetail');info.replaceChildren();
  if(latest){
    if(vague){
      const bounds=pacificBounds(vague.date);
      if(bounds){
        const range=button('',()=>details(vague),'dateSpan');
        range.append(node('span','',t('Time TBD · Compare dates','时间待定 · 对照日期')));
        range.insertAdjacentHTML('beforeend',icon('right'));
        if(current.zone!==PACIFIC)range.append(node('small','',localSpan(bounds,current.zone,dateString)));
        info.append(range);return;
      }
    }
    const text=pending?t("Pacific time",'美西时间'):next?(personal(next)?t("Personal",'个人记录'):t("Announced",'预告时间')):vague?t("Time TBD",'具体时间待定'):latest.verifiedAt?t("Last observed",'上次观测'):t("Last announcement",'上次预告');
    info.append(node('span','',text));
    const b=button(pending?when(next.at,PACIFIC)+suffix(next):vague&&!next?t("Original post",'查看原推'):latest.verifiedAt?when(latest.verifiedAt):fullTime(latest),()=>details(latest),'');
    b.insertAdjacentHTML('beforeend',icon('right'));info.append(b);
  }else info.textContent=t("No announcement yet",'暂未读取到公告');
}
function calendar(){
  const [y,m]=cursor.split('-').map(Number);
  $('#month').textContent=en?monthName(m)+' '+y:y+' 年 '+m+' 月';
  const first=new Date(Date.UTC(y,m-1,1)),offset=(first.getUTCDay()+6)%7;
  const n=new Date(Date.UTC(y,m,0)).getUTCDate();
  const byDate=new Map();
  for(const e of calendarEvents){
    const day=eventDay(e);
    if(!byDate.has(day))byDate.set(day,[]);
    byDate.get(day).push(e);
  }
  const grid=$('#grid');grid.replaceChildren();
  for(let i=0;i<Math.ceil((offset+n)/7)*7;i++){
    const day=new Date(+first+(i-offset)*86400000).toISOString().slice(0,10);
    const items=byDate.get(day)||[],e=items[0];
    const b=button('',()=>showDay(day,items),'day');
    b.append(node('span','',Number(day.slice(-2))));
    if(day.slice(0,7)!==cursor)b.classList.add('dim');
    if(day===today()){b.classList.add('today');b.setAttribute('aria-current','date')}
    if(e){
      b.classList.add(archived(e)?'old':personal(e)?'personal':confirmed(e)?'yes':'mark');
      b.append(node('small','',items.length>1?items.length+t(" entries",' 条'):archived(e)?t("Archive",'归档'):dayOnly(e)?t("TBD",'待定'):hm(e.at,current.zone)));
    }
    b.title=day+(e?' · '+items.map(fullTime).join(' / '):'');
    b.setAttribute('aria-label',day+(en?', ':'，')+items.length+t(" reset records",' 条重置记录'));grid.append(b);
  }
}
function shift(n){
  const [y,m]=cursor.split('-').map(Number);
  cursor=new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);calendar();
}
const summaries={
  'x-2138086935554113935':t("Last reset in the series",'近期最后一次重置'),
  'x-2137685978311720999':t("Reset delivered as scheduled",'按计划发放重置额度'),
  'x-2136995950824673692':t("Plus restored, another reset tomorrow",'Plus 恢复，次日再重置'),
  'x-2136595292728484104':t("Second holiday reset",'假期第二次重置'),
  'x-2136547424890200433':t("Christmas reset announcement",'圣诞节重置预告'),
  'x-2134162240869916889':t("GPT-6.3 Astra reset",'GPT-6.3 Astra 重置预告'),
  'x-2131494304573215049':t("OpenAI anniversary reset",'OpenAI 周年重置')
};
function row(e){
  if(archived(e)){
    const b=button('',()=>insights.dayDetails(e.date,[e]),'row');
    const mark=node('span','rowIcon');mark.innerHTML=icon('calendar');
    const body=node('span');
    body.append(node('strong','',eventTitle(e)),node('small','',fullTime(e)+t(" · Date only",' · 仅日期')));
    b.append(mark,body);b.insertAdjacentHTML('beforeend',icon('right'));
    return b;
  }
  const b=button('',()=>details(e),'row');
  const badge=node('span','badge '+color(e),status(e));
  const mark=node('span','rowIcon '+color(e));
  mark.innerHTML=icon(personal(e)?'calendar':confirmed(e)?'check':'broadcast');
  const body=node('span'),head=node('strong','',personal(e)?e.title:summaries[e.id]||
    (
    e.precision==='observed'?t("Quota reset observed",'监测到额度重置'):e.precision==='before'?t("Codex reset deadline",'Codex 重置截止时间'):e.precision==='around'?t("Estimated Codex reset",'Codex 预计重置时间'):t("Codex reset announcement",'Codex 重置预告')));
  head.append(badge);
  const stamp=e.verifiedAt&&e.precision!=='observed'?t("Scheduled ",'预告 ')+fullTime(e)+t(" · Observed ",' · 观测 ')+(dayKey(e.verifiedAt,current.zone)===eventDay(e)?hm(e.verifiedAt,current.zone):when(e.verifiedAt)):fullTime(e);
  body.append(head,node('small','',stamp));
  b.append(mark,body);b.insertAdjacentHTML('beforeend',icon('right'));
  return b;
}
function render(){
  events=[...manual(),...source.events].sort((a,b)=>(b.postedAt||b.at).localeCompare(a.postedAt||a.at));
  const linked=new Set(events.flatMap(e=>[e.tweetUrl,e.previewUrl]));
  const archive=(source.archive||[]).filter(e=>!linked.has(e.tweetUrl)&&e.date<=currentDay);
  calendarEvents=[...events,...archive];
  tracker();calendar();feed();insights.update(source,current);
}
function feed(){
  const list=$('#list');list.replaceChildren();
  const items=events.filter(e=>!personal(e));
  for(const e of items.slice(0,showAll?items.length:4))list.append(row(e));
  if(!items.length)list.append(node('p','subtle',t("No records available. Check the sync status.",'当前没有可用记录，请检查同步状态。')));
  $('#all').hidden=items.length<=4;
  $('#all').innerHTML=showAll?t("Show fewer",'收起动态')+icon('down'):t("All posts",'全部动态')+icon('right');
}
function showDay(day,items){
  open(dateString(day)+' · '+weekday(day));
  if(!items.length)box.append(node('p','detail',t("No reset announcements recorded for this date.",'这一天没有已收录的重置公告。')));
  for(const e of items)box.append(row(e));
  if(items.some(e=>!personal(e)))box.append(credit());
  box.append(button(t("Add a reset on this date",'添加当天记录'),()=>add(day),'primary'));
}
function details(e){
  open(summaries[e.id]||eventTitle(e));
  const title=node('div','detailsTitle',fullTime(e));
  title.append(node('span','badge '+color(e),status(e)));box.append(title);
  if(!dayOnly(e))box.append(node('p','subtle',cityName(current)+' · '+offsetLabel(current.zone,e.at)));
  if(dayOnly(e)&&!e.verifiedAt){
    const explorer=dateExplorer(e.date,current,dateString);
    if(explorer)box.append(explorer);
  }
  if(!personal(e)&&e.at&&e.precision!=='observed'){
    const table=node('div','zoneCompare');
    const action=e.precision==='before'?t("Deadline",'预告截止'):e.precision==='around'?t("Estimated",'预计重置'):t("Scheduled",'预定重置');
    const zoneName=zone=>zone===PACIFIC?t("Pacific",'美西'):zone===current.zone?cityName(current):t("Tokyo",'东京');
    for(const zone of new Set([PACIFIC,current.zone,'Asia/Tokyo'])){
      const tr=node('div');
      const label=node('strong','',zoneName(zone));
      label.append(node('small','',offsetLabel(zone,e.at)));
      const times=node('span','',when(e.at,zone)+suffix(e));
      times.prepend(node('small','',action));
      if(e.postedAt){
        const posted=node('span','',when(e.postedAt,zone));
        posted.prepend(node('small','',t("Posted",'推文发布')));tr.append(label,posted,times);
      }else tr.append(label,times);
      table.append(tr);
    }
    box.append(table);
  }
  if(!dayOnly(e)&&explanation(e))box.append(node('p','detail',explanation(e)));
  if(e.verifiedAt&&e.precision!=='observed'){
    const via=e.observedVia==='preview'?t("The mirror linked this observation to the early notice. The main post has no separate confirmation. ",'镜像将这次观测记在早期预告下，正式推文仍缺少单独的完成确认。'):'';
    box.append(node('p','detail',t("The mirror detected the update in ",'镜像在')+cityName(current)+t(" at ",'时间 ')+when(e.verifiedAt)+t(". ",' 观测到额度更新。')+via+t("Timing can vary by account.",'个人到账时间可能不同。')));
  }
  if(awaiting(e)&&!personal(e))box.append(node('p','subtle',t("The deadline has passed. The mirror has yet to confirm the reset. Check your account for your own limits.",'预告时间已到，镜像尚未确认重置完成。个人到账情况请以账户显示为准。')));
  const actions=node('div','actions');
  const original=link(t("Original post",'查看原推'),e.tweetUrl);
  original.insertAdjacentHTML('afterbegin',icon('x'));actions.append(original);
  if(e.previewUrl)actions.append(link(t("Early notice",'早期预告'),e.previewUrl));
  if(e.observedVia==='preview')actions.append(link(t("Mirror record",'镜像记录'),'https://codex-reset.com/api/feed'));
  if(personal(e)){
    actions.append(button(t("Delete",'删除'),()=>{
      if(updateManual(manual().filter(m=>m.id!==e.id))){modal.close();render();toast(t("Personal entry deleted",'已删除个人记录'))}
    },'link danger'));
  }else box.append(credit());
  if(e.verifiedAt&&!personal(e)){
    actions.append(button(t('Replay on globe','地球回放'),()=>replayReset(e),'link'));
    if(postcardData(e,current))actions.append(button(t('Make postcard','制作明信片'),()=>postcard(e),'link'));
  }
  box.append(actions);
  if(e.at)box.append(button(Date.parse(e.at)>Date.now()?t("Add to calendar · remind me 10 min before the event",'加入日历 · 日程开始前 10 分钟提醒'):t("Export calendar event",'导出日历记录'),()=>exportEvent(e),'primary'));
}
function exportEvent(e){
  const start=Date.parse(e.at);
  const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z');
  const escape=s=>s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&');
  const info=[explanation(e),e.verifiedAt?t("Observed ",'镜像观测时间 ')+when(e.verifiedAt)+'（'+cityName(current)+'）':'',e.tweetUrl,personal(e)?'':'Data: codex-reset.com https://codex-reset.com/'].filter(Boolean).join('\n');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tibo Reset//ZH','BEGIN:VEVENT',
    'UID:'+e.id+'@tibo-reset-clock','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(start),'DTEND:'+stamp(start+900000),
    'SUMMARY:'+escape(eventTitle(e)),'DESCRIPTION:'+escape(info),'URL:'+e.tweetUrl,'TRANSP:TRANSPARENT'];
  if(start>Date.now())lines.push('BEGIN:VALARM','TRIGGER:-PT10M','ACTION:DISPLAY',t("DESCRIPTION:Codex reset reminder",'DESCRIPTION:Codex 重置提醒'),'END:VALARM');
  lines.push('END:VEVENT','END:VCALENDAR','');
  const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
  const a=node('a');a.href=url;a.download='Tibo-'+eventDay(e)+'.ics';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function add(day=today()){
  open(t("Add a reset",'添加重置记录'),'#entryTemplate');
  const form=$('#addForm'),time=form.elements.time,url=form.elements.url;
  $('#formZone').textContent='· '+cityName(current);
  time.value=day+'T'+hm(Date.now(),current.zone);
  form.oninput=()=>{time.setCustomValidity('');url.setCustomValidity('')};
  form.onsubmit=ev=>{
    ev.preventDefault();
    const data=Object.fromEntries(new FormData(form));
    const id=data.url.match(/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/thsottiaux\/status\/(\d{1,20})\/?(?:[?#].*)?$/i)?.[1];
    if(!id){url.setCustomValidity(t("Enter a post URL from @thsottiaux on X.",'请填入 @thsottiaux 的 X 推文链接'));url.reportValidity();return}
    const at=toInstant(data.time,current.zone);
    if(!at){time.setCustomValidity(t("This time does not exist in this zone. Check daylight saving time.",'该时区没有这个时刻，请检查夏令时切换'));time.reportValidity();return}
    const entry={title:data.title.trim()||t("Personal",'个人记录'),at,tweetUrl:'https://x.com/thsottiaux/status/'+id,
      id:'manual-'+Date.now(),postedAt:new Date().toISOString(),source:'manual',precision:data.kind,
      type:data.kind==='confirmed'?'confirmed':'deadline'};
    if(!updateManual([entry,...manual()])){box.append(node('p','detail',t("Unable to save. Check your browser storage settings.",'浏览器无法保存记录，请检查存储设置。')));return}
    modal.close();cursor=eventDay(entry).slice(0,7);render();tick();toast(t("Saved for ",'已添加到 ')+dateString(eventDay(entry)));
  };
}
const syncLabels={pending:t("Syncing",'同步中'),live:t("Synced",'已同步'),cache:t("Cached",'本地缓存'),offline:t("Offline",'离线'),error:t("Sync failed",'同步失败'),stale:t("Delayed",'镜像延迟'),limit:t("Try later",'稍后重试')};
function syncBadge(){
  const data=source;
  if(!data.status)return;
  const b=$('#sync');b.className='sync '+data.status;
  b.querySelector('span').textContent=syncLabels[data.status]+(data.status==='live'?' '+hm(data.lastChecked,current.zone):'');
}
function updateSync(data){
  source=data;
  syncBadge();
  render();tick();checkReplayLink();if(modal.open&&$('#syncInfo'))syncInfo();
}
function postReader(){
  open(t('Tibo on X','Tibo 的 X 动态'));
  const entries=(source.recentPosts||[]).filter(p=>/^\d{18,19}$/.test(p.id)&&Number.isFinite(Date.parse(p.at)));
  box.append(node('p','detail',t('This device checks @thsottiaux through the public mirror about every three minutes while the app is visible. Times below are post times in ','应用在前台时，本机会约每三分钟通过公开镜像读取 @thsottiaux 的动态。下方按发帖时间显示，时区为 ')+cityName(current)+t('. Open a post for the full text.','。点开可查看原文。')));
  const stamp=source.lastChecked?' · '+when(source.lastChecked):'';
  box.append(button((syncLabels[source.status]||t('Loading','读取中'))+stamp+'  ›',syncInfo,'link'));
  if(!entries.length)box.append(node('p','detail',t('Connect to load recent posts. Saved reset records are available in History.','联网即可读取最近的推文，已保存的重置记录可在历史中查看。')));
  for(const p of entries){
    const item=link('','https://x.com/thsottiaux/status/'+p.id,'row');
    const body=node('span');
    body.append(node('strong','','@thsottiaux · '+when(p.at)),node('small','postExcerpt',p.text+(p.text.length>=240?'…':'')));
    item.append(body);item.insertAdjacentHTML('beforeend',icon('right'));box.append(item);
  }
  const actions=node('div','actions');
  actions.append(link(t('Open X profile','打开 X 主页'),'https://x.com/thsottiaux'),credit());box.append(actions);
}
function syncInfo(){
  open(t("Mirror sync",'镜像同步'));
  const status=node('p','detail',syncLabels[source.status]||t("Loading",'正在读取'));
  status.id='syncInfo';box.append(status);
  const date=source.lastChecked||source.fetchedAt;
  if(date)box.append(node('p','subtle',(source.lastChecked?t("Last successful sync",'上次成功读取'):t("Bundled records updated",'内置记录更新于'))+' · '+when(date)+' · '+cityName(current)));
  if(source.fetchedAt)box.append(node('p','subtle',t("Mirror checked ",'镜像抓取于 ')+when(source.fetchedAt)+' · '+cityName(current)));
  box.append(node('p','detail',onDevice?t('The app checks the mirror about every three minutes. Only posts with a usable reset time and verified observations appear on the calendar.','应用约每三分钟检查一次镜像。仅将提供重置时间或已观测到重置的记录加入日历。'):t('This page checks the mirror every five minutes while open and catches up when you return. Reports can arrive late.','页面打开时每 5 分钟检查一次，回到页面时补读镜像归档。镜像可能有延迟。')));
  box.append(node('p','detail',t("The Android live watch and Windows tray check about every 3 minutes. Enable both alerts to hear about Tibo’s post and the observed reset. We aim for 10 minutes from the post. Mirror delays, sleep or network issues can take longer. Unclear posts link to X.",'安卓实时监测与 Windows 托盘约每 3 分钟检查一次。开启两项提醒可分别收到预告和重置观测通知。预告目标为发帖后 10 分钟内送达，镜像、休眠或网络问题可能导致延迟。措辞不确定时可点开 X 原帖。')));
  if(onDevice)box.append(button(t('Recent X posts on this device','本机最近的 X 动态'),postReader,'link'));
  box.append(credit());
  const b=button(t("Sync now",'立即同步'),refresh,'primary');box.append(b);
  function ready(){
    const left=Math.ceil((read('tibo:poll-after',0)-Date.now())/1000);
    b.disabled=left>0||source.status==='pending'||!navigator.onLine;
    b.textContent=!navigator.onLine?t("Waiting for a connection",'等待网络连接'):source.status==='pending'?t("Syncing",'同步中'):left>0?t("Refresh in ",'可在 ')+left+t("s",' 秒后刷新'):t("Sync now",'立即同步');
    if(b.isConnected&&left>0)setTimeout(ready,1000);
  }
  ready();
}
function phone(){
  open(t("Use on mobile",'在手机上使用'));
  const img=node('img','qr');img.src='/mobile-qr.svg';img.alt=t("Scan to open Tibo Reset",'用手机扫描打开 Tibo Reset');
  box.append(img,node('p','detail',t("Scan to open the clock on your phone.",'用手机扫码，直接打开全球重置时钟。')));
  const url='https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/';
  const links=node('div','actions');
  links.append(link(t("Open on mobile",'打开手机版'),url),link(t("Watch and share",'观看和分享短片'),url+'share.html'));
  box.append(links);
  box.append(node('p','subtle',t("On iPhone, open in Safari and choose Add to Home Screen from the Share menu. On Android, open the browser menu and select Install app or Add to Home screen.",'在 iPhone 上用 Safari 打开，从分享菜单选择「添加到主屏幕」。在 Android 上打开浏览器菜单，选择「安装应用」或「添加到主屏幕」。')));
  if(install)box.append(button(t("Install on this device",'安装到这台设备'),async()=>{modal.close();await install.prompt();install=null},'primary'));
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e});
let sharedId=replayId(location.hash);
function checkReplayLink(){
  if(!sharedId||!map)return;
  const item=observations().find(e=>e.id===sharedId);
  if(item){
    sharedId=null;
    replayReset(item);
  }else if(source.status==='live'){
    sharedId=null;
    toast(t('This observation is missing from the current archive.','当前归档中找不到这条观测。'));
  }
}
window.addEventListener('hashchange',()=>{
  sharedId=replayId(location.hash);
  checkReplayLink();
});
function postcard(item){
  const selected=map?.shown();
  const event=item??(selected?.replay?selected:observations().at(-1));
  if(!postcardData(event,current)){
    toast(t('No timed observation available yet.','暂无精确的观测记录。'));return;
  }
  showPostcard({event,city:current,dateString,open,button,art:map?.art});
}
$('#copyReplay').onclick=()=>postcard(map?.shown());
function replayReset(e){
  if(!map?.replay(e)){
    toast(t('No timed observation available yet.','暂无精确的观测记录。'));return;
  }
  if(modal.open)modal.close();
  const rect=$('#map').getBoundingClientRect();
  if(rect.top<0||rect.bottom>innerHeight)$('#map').scrollIntoView({block:'center'});
  $('#replayTime').focus({preventScroll:true});
}
const insights=mountInsights({open,button,link,credit,details,dateString,weekday,replayReset,postcard});
icons();updateDial();
$('#close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal&&e.clientX>=0){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}};
$('#prev').onclick=()=>shift(-1);$('#next').onclick=()=>shift(1);
$('#today').onclick=()=>{cursor=today().slice(0,7);calendar();showDay(today(),calendarEvents.filter(e=>eventDay(e)===today()))};
$('#all').onclick=()=>{showAll=!showAll;feed();if(!showAll)$('#timeline').scrollIntoView()};
$('#pickZone').onclick=$('#mapSearch').onclick=picker;
$('#addButton').onclick=()=>add();$('#phone').onclick=onDevice?postReader:phone;
if(onDevice){
  const b=$('#phone'),label=t('Latest X posts','最近的 X 动态');
  b.setAttribute('aria-label',label);b.title=label;
  b.innerHTML=icon('x')+'<span>@thsottiaux</span>';
  const posts=button(t('Latest on X','最近的 X 动态'),postReader,'link');
  $('.feedEnd').prepend(posts);
}
$('#sync').onclick=syncInfo;
$('#dialToggle').onclick=()=>{analog=!analog;save('tibo:analog',analog);updateDial();tick()};
document.querySelectorAll('nav a[href^="#"]').forEach(a=>a.onclick=()=>{
  document.querySelector('nav .active')?.classList.remove('active');a.classList.add('active');
});
tick();setInterval(tick,1000);
refresh=monitor(updateSync);
fetch('/land.json').then(r=>r.json()).then(land=>{
  map=mountMap(land,cities,selectCity,current,nextEvent,observations(),details);
  checkReplayLink();
}).catch(()=>{$('#orb').append(node('p','detail',t("Map unavailable. Search for a city to change time zones.",'地图暂时无法加载，请用搜索选择时区。')))});
if(!onDevice&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});

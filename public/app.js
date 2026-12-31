import { $, icon, node, pad, dayKey, parts, hm, offsetLabel, toInstant } from './ui.js';
import { upcoming,resetText,awaiting,mapTitle } from './reset.js';
import { mountInsights } from './insights.js';
import { mountMap } from './map.js';
import { monitor, read, save, manual, updateManual } from './data.js';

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
const lastObserved=()=>events.find(e=>e.verifiedAt&&e.source==='mirror');
const archived=e=>e.type==='archive';
const eventDay=e=>e.type==='day'||archived(e)?e.date:dayKey(e.at,current.zone);
const dateString=(key,year=false)=>{
  const [y,m,d]=key.split('-');
  return (year?y+' 年 ':'')+Number(m)+' 月 '+Number(d)+' 日';
};
const weekday=key=>'星期'+'日一二三四五六'[new Date(key+'T12:00Z').getUTCDay()];
const when=(at,zone=current.zone)=>dateString(dayKey(at,zone))+' '+hm(at,zone);
const dayOnly=e=>e.type==='day';
const confirmed=e=>!!e.verifiedAt||e.type==='confirmed';
const personal=e=>e.source==='manual';
const suffix=e=>({before:' 前',around:' 左右',observed:' 观测到'}[e.precision]||'');
const explanation=e=>e.id==='x-2138086935554113935'?'原推写了“by 6pm PST”，没有注明日期。发推时美西是 12 月 29 日 17:37，按当天 18:00 推算，相隔约 23 分钟。此前一条预告也指向美西 12 月 29 日。':e.detail;
const fullTime=e=>archived(e)?dateString(e.date)+'（归档）':dayOnly(e)?dateString(e.date)+'（太平洋时间）':when(e.at)+suffix(e);
const status=e=>personal(e)?'个人记录':e.verifiedAt?'已观测':confirmed(e)?'已确认':dayOnly(e)?'仅日期':Date.parse(e.at)>Date.now()?'预告':'待确认';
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
  tick();syncBadge();toast(current.name+' · '+offsetLabel(current.zone));
}
function picker(){
  open('选择时区','#zoneTemplate');
  const field=box.querySelector('input'),zones=$('#zones');
  const options=[local,utc,...cities];
  const list=options.map(c=>({c,offset:offsetLabel(c.zone,nextEvent?.at)}));
  if(nextEvent)zones.before(node('p','subtle',nextEvent.source==='manual'?'右侧为个人记录的重置时间':'右侧为各地时间 · '+mapTitle(nextEvent)));
  function search(){
    const query=field.value.trim().toLowerCase().replaceAll(' ','');
    zones.replaceChildren();
    for(const {c,offset} of list){
      const keyword=[c.name,c.en,c.zone,offset,c===cities[1]?'tibo 太平洋时间 PST PDT':''].join('|').toLowerCase().replaceAll(' ','');
      if(!keyword.includes(query))continue;
      const b=button('',()=>selectCity(c),'zoneOption');
      b.innerHTML=icon(c===current?'check':'globe');
      b.append(node('strong','',c.name),node('small','',c===local?systemZone:c.en+' · '+offset));
      if(nextEvent)b.append(node('span','',resetText(nextEvent,c.zone)));
      zones.append(b);
    }
    if(!zones.childElementCount)zones.append(node('p','subtle','找不到该地点，试试英文名或 UTC 偏移。'));
    zones.scrollTop=0;
  }
  field.oninput=search;search();field.focus();
}
function updateDial(){
  $('#time').hidden=analog;$('#dial').hidden=!analog;
  const b=$('#dialToggle');b.innerHTML=icon(analog?'digital':'clock');
  b.title=analog?'切换数字时钟':'切换指针时钟';b.setAttribute('aria-label',b.title);
}
function tick(){
  const now=new Date(),p=parts(now,current.zone),key=today();
  $('#hm').textContent=p.hour+':'+p.minute;
  $('#ss').textContent=':'+p.second;
  $('.scale').style.setProperty('--second',Number(p.second)*100/60+'%');
  if(analog){
    const hands=$('#dial').children;
    [p.hour*30+p.minute*.5,p.minute*6+p.second*.1,p.second*6].forEach((v,i)=>hands[i].style.transform=`rotate(${v}deg)`);
    $('#dialToggle').setAttribute('aria-label',hm(now,current.zone)+' 切换数字时钟');
  }
  if(currentDay!==key||lastMinute!==p.minute){
    if(!currentDay||cursor===currentDay.slice(0,7))cursor=key.slice(0,7);
    currentDay=key;lastMinute=p.minute;
    $('#dateLine').textContent=dateString(key,true)+'　'+weekday(key);
    $('#cityName').textContent=current.name;$('#utcOffset').textContent=offsetLabel(current.zone);
    map?.tick();render();
  }
  if(nextEvent?.type==='day'&&nextEvent.date<dayKey(now,PACIFIC))render();
  if(nextEvent?.at&&$('#nextTitle').classList.contains('count')){
    const diff=Math.ceil((Date.parse(nextEvent.at)-Date.now())/1000);
    if(diff<=0){render();return}
    const d=Math.floor(diff/86400);
    $('#nextTitle').textContent=(d?d+' 天 ':'')+[Math.floor(diff%86400/3600),Math.floor(diff/60)%60,diff%60].map(pad).join(':');
  }
}
function tracker(){
  nextEvent=upcoming(events);
  const next=nextEvent?.at?nextEvent:undefined;
  const vague=nextEvent?.type==='day'?nextEvent:undefined;
  map?.schedule(nextEvent,lastObserved());
  const latest=nextEvent||events.find(e=>!personal(e))||events[0];
  const pending=awaiting(next);
  $('#nextTitle').classList.toggle('count',!!next&&!pending);
  $('#trackerTitle').textContent=pending?'本次重置':next?.precision==='before'?'距预告截止':next?'距预定重置':'下次重置';
  $('#eventTag').hidden=!pending;
  $('#eventTag').textContent=pending?'待确认':'';
  if(pending)$('#nextTitle').textContent=fullTime(next);
  else if(!next)$('#nextTitle').textContent=vague?dateString(vague.date)+' · 太平洋时间':'等待下一次预告';
  const info=$('#nextDetail');info.replaceChildren();
  if(latest){
    const text=pending?'美西时间':next?(personal(next)?'个人记录':'预告时间'):vague?'具体时间待定':latest.verifiedAt?'上次观测':'上次预告';
    info.append(node('span','',text));
    const b=button(pending?when(next.at,PACIFIC)+suffix(next):vague&&!next?'查看原推':latest.verifiedAt?when(latest.verifiedAt):fullTime(latest),()=>details(latest),'');
    b.insertAdjacentHTML('beforeend',icon('right'));info.append(b);
  }else info.textContent='暂未读取到公告';
}
function calendar(){
  const [y,m]=cursor.split('-').map(Number);
  $('#month').textContent=y+' 年 '+m+' 月';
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
      b.append(node('small','',items.length>1?items.length+' 条':archived(e)?'归档':dayOnly(e)?'待定':hm(e.at,current.zone)));
    }
    b.title=day+(e?' · '+items.map(fullTime).join(' / '):'');
    b.setAttribute('aria-label',day+'，'+items.length+' 条重置记录');grid.append(b);
  }
}
function shift(n){
  const [y,m]=cursor.split('-').map(Number);
  cursor=new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);calendar();
}
const summaries={
  'x-2138086935554113935':'近期最后一次重置',
  'x-2137685978311720999':'按计划发放重置额度',
  'x-2136995950824673692':'Plus 恢复，次日再重置',
  'x-2136595292728484104':'假期第二次重置',
  'x-2136547424890200433':'圣诞节重置预告',
  'x-2134162240869916889':'GPT-6.3 Astra 重置预告',
  'x-2131494304573215049':'OpenAI 周年重置'
};
function row(e){
  if(archived(e)){
    const b=button('',()=>insights.dayDetails(e.date,[e]),'row');
    const mark=node('span','rowIcon');mark.innerHTML=icon('calendar');
    const body=node('span');
    body.append(node('strong','',e.title),node('small','',fullTime(e)+' · 仅日期'));
    b.append(mark,body);b.insertAdjacentHTML('beforeend',icon('right'));
    return b;
  }
  const b=button('',()=>details(e),'row');
  const badge=node('span','badge '+color(e),status(e));
  const mark=node('span','rowIcon '+color(e));
  mark.innerHTML=icon(personal(e)?'calendar':confirmed(e)?'check':'broadcast');
  const body=node('span'),head=node('strong','',personal(e)?e.title:summaries[e.id]||
    (
    e.precision==='observed'?'监测到额度重置':e.precision==='before'?'Codex 重置截止时间':e.precision==='around'?'Codex 预计重置时间':'Codex 重置预告'));
  head.append(badge);
  const stamp=e.verifiedAt&&e.precision!=='observed'?'预告 '+fullTime(e)+' · 观测 '+(dayKey(e.verifiedAt,current.zone)===eventDay(e)?hm(e.verifiedAt,current.zone):when(e.verifiedAt)):fullTime(e);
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
  if(!items.length)list.append(node('p','subtle','当前没有可用记录，请检查同步状态。'));
  $('#all').hidden=items.length<=4;
  $('#all').innerHTML=showAll?'收起动态'+icon('down'):'全部动态'+icon('right');
}
function showDay(day,items){
  open(dateString(day)+' · '+weekday(day));
  if(!items.length)box.append(node('p','detail','这一天没有已收录的重置公告。'));
  for(const e of items)box.append(row(e));
  if(items.some(e=>!personal(e)))box.append(credit());
  box.append(button('添加当天记录',()=>add(day),'primary'));
}
function details(e){
  open(summaries[e.id]||e.title);
  const title=node('div','detailsTitle',fullTime(e));
  title.append(node('span','badge '+color(e),status(e)));box.append(title);
  if(!dayOnly(e))box.append(node('p','subtle',current.name+' · '+offsetLabel(current.zone,e.at)));
  if(!personal(e)&&e.at&&e.precision!=='observed'){
    const table=node('div','zoneCompare');
    const action=e.precision==='before'?'预告截止':e.precision==='around'?'预计重置':'预定重置';
    const zoneName=zone=>zone===PACIFIC?'美西':zone===current.zone?current.name:'东京';
    for(const zone of new Set([PACIFIC,current.zone,'Asia/Tokyo'])){
      const tr=node('div');
      const label=node('strong','',zoneName(zone));
      label.append(node('small','',offsetLabel(zone,e.at)));
      const times=node('span','',when(e.at,zone)+suffix(e));
      times.prepend(node('small','',action));
      if(e.postedAt){
        const posted=node('span','',when(e.postedAt,zone));
        posted.prepend(node('small','','推文发布'));tr.append(label,posted,times);
      }else tr.append(label,times);
      table.append(tr);
    }
    box.append(table);
  }
  if(explanation(e))box.append(node('p','detail',explanation(e)));
  if(e.verifiedAt&&e.precision!=='observed'){
    const via=e.observedVia==='preview'?'镜像将这次观测记在早期预告下，正式推文仍缺少单独的完成确认。':'';
    box.append(node('p','detail','镜像在'+current.name+'时间 '+when(e.verifiedAt)+' 观测到额度更新。'+via+'个人到账时间可能不同。'));
  }
  if(awaiting(e)&&!personal(e))box.append(node('p','subtle','预告时间已到，镜像尚未确认重置完成。个人到账情况请以账户显示为准。'));
  const actions=node('div','actions');
  const original=link('查看原推',e.tweetUrl);
  original.insertAdjacentHTML('afterbegin',icon('x'));actions.append(original);
  if(e.previewUrl)actions.append(link('早期预告',e.previewUrl));
  if(e.observedVia==='preview')actions.append(link('镜像记录','https://codex-reset.com/api/feed'));
  if(personal(e)){
    actions.append(button('删除',()=>{
      if(updateManual(manual().filter(m=>m.id!==e.id))){modal.close();render();toast('已删除个人记录')}
    },'link danger'));
  }else box.append(credit());
  box.append(actions);
  if(e.at)box.append(button(Date.parse(e.at)>Date.now()?'加入日历 · 提前 10 分钟提醒':'导出日历记录',()=>exportEvent(e),'primary'));
}
function exportEvent(e){
  const start=Date.parse(e.at);
  const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z');
  const escape=s=>s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&');
  const info=[explanation(e),e.verifiedAt?'镜像观测时间 '+when(e.verifiedAt)+'（'+current.name+'）':'',e.tweetUrl,personal(e)?'':'Data: codex-reset.com https://codex-reset.com/'].filter(Boolean).join('\n');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tibo Reset//ZH','BEGIN:VEVENT',
    'UID:'+e.id+'@tibo-reset-clock','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(start),'DTEND:'+stamp(start+900000),
    'SUMMARY:'+escape(e.title),'DESCRIPTION:'+escape(info),'URL:'+e.tweetUrl,'TRANSP:TRANSPARENT'];
  if(start>Date.now())lines.push('BEGIN:VALARM','TRIGGER:-PT10M','ACTION:DISPLAY','DESCRIPTION:Codex 重置提醒','END:VALARM');
  lines.push('END:VEVENT','END:VCALENDAR','');
  const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
  const a=node('a');a.href=url;a.download='Tibo-'+eventDay(e)+'.ics';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function add(day=today()){
  open('添加重置记录','#entryTemplate');
  const form=$('#addForm'),time=form.elements.time,url=form.elements.url;
  $('#formZone').textContent='· '+current.name;
  time.value=day+'T'+hm(Date.now(),current.zone);
  form.oninput=()=>{time.setCustomValidity('');url.setCustomValidity('')};
  form.onsubmit=ev=>{
    ev.preventDefault();
    const data=Object.fromEntries(new FormData(form));
    const id=data.url.match(/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/thsottiaux\/status\/(\d{1,20})\/?(?:[?#].*)?$/i)?.[1];
    if(!id){url.setCustomValidity('请填入 @thsottiaux 的 X 推文链接');url.reportValidity();return}
    const at=toInstant(data.time,current.zone);
    if(!at){time.setCustomValidity('该时区没有这个时刻，请检查夏令时切换');time.reportValidity();return}
    const entry={title:data.title.trim()||'个人记录',at,tweetUrl:'https://x.com/thsottiaux/status/'+id,
      id:'manual-'+Date.now(),postedAt:new Date().toISOString(),source:'manual',precision:data.kind,
      type:data.kind==='confirmed'?'confirmed':'deadline'};
    if(!updateManual([entry,...manual()])){box.append(node('p','detail','浏览器无法保存记录，请检查存储设置。'));return}
    modal.close();cursor=eventDay(entry).slice(0,7);render();tick();toast('已添加到 '+dateString(eventDay(entry)));
  };
}
const syncLabels={pending:'同步中',live:'已同步',cache:'本地缓存',offline:'离线',error:'同步失败',stale:'镜像延迟',limit:'稍后重试'};
function syncBadge(){
  const data=source;
  if(!data.status)return;
  const b=$('#sync');b.className='sync '+data.status;
  b.querySelector('span').textContent=syncLabels[data.status]+(data.status==='live'?' '+hm(data.lastChecked,current.zone):'');
}
function updateSync(data){
  source=data;
  syncBadge();
  render();tick();if(modal.open&&$('#syncInfo'))syncInfo();
}
function syncInfo(){
  open('镜像同步');
  const status=node('p','detail',syncLabels[source.status]||'正在读取');
  status.id='syncInfo';box.append(status);
  const date=source.lastChecked||source.fetchedAt;
  if(date)box.append(node('p','subtle',(source.lastChecked?'上次成功读取':'内置记录更新于')+' · '+when(date)+' · '+current.name));
  if(source.fetchedAt)box.append(node('p','subtle','镜像抓取于 '+when(source.fetchedAt)+' · '+current.name));
  box.append(node('p','detail','页面打开时每 5 分钟检查一次，回到页面时补读镜像归档。镜像可能有延迟，仅展示能识别重置时间的推文和独立监测记录。'));
  box.append(credit());
  const b=button('立即同步',refresh,'primary');box.append(b);
  function ready(){
    const left=Math.ceil((read('tibo:poll-after',0)-Date.now())/1000);
    b.disabled=left>0||source.status==='pending'||!navigator.onLine;
    b.textContent=!navigator.onLine?'等待网络连接':source.status==='pending'?'同步中':left>0?'可在 '+left+' 秒后刷新':'立即同步';
    if(b.isConnected&&left>0)setTimeout(ready,1000);
  }
  ready();
}
function phone(){
  open('在手机上使用');
  const img=node('img','qr');img.src='/mobile-qr.svg';img.alt='用手机扫描打开 Tibo Reset';
  box.append(img,node('p','detail','用手机扫码，直接打开全球重置时钟。'));
  const url='https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/';
  const links=node('div','actions');
  links.append(link('打开手机版',url),link('观看和分享短片',url+'share.html'));
  box.append(links);
  box.append(node('p','subtle','在 iPhone 上用 Safari 打开，从分享菜单选择「添加到主屏幕」。在 Android 上打开浏览器菜单，选择「安装应用」或「添加到主屏幕」。'));
  if(install)box.append(button('安装到这台设备',async()=>{modal.close();await install.prompt();install=null},'primary'));
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e});
const insights=mountInsights({open,button,link,credit,details,dateString,weekday});
icons();updateDial();
$('#close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal&&e.clientX>=0){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}};
$('#prev').onclick=()=>shift(-1);$('#next').onclick=()=>shift(1);
$('#today').onclick=()=>{cursor=today().slice(0,7);calendar();showDay(today(),calendarEvents.filter(e=>eventDay(e)===today()))};
$('#all').onclick=()=>{showAll=!showAll;feed();if(!showAll)$('#timeline').scrollIntoView()};
$('#pickZone').onclick=$('#mapSearch').onclick=picker;
$('#addButton').onclick=()=>add();$('#phone').onclick=phone;
$('#sync').onclick=syncInfo;
$('#dialToggle').onclick=()=>{analog=!analog;save('tibo:analog',analog);updateDial();tick()};
document.querySelectorAll('nav a').forEach(a=>a.onclick=()=>{
  document.querySelector('nav .active')?.classList.remove('active');a.classList.add('active');
});
tick();setInterval(tick,1000);
refresh=monitor(updateSync);
fetch('/land.json').then(r=>r.json()).then(land=>{
  map=mountMap(land,cities,selectCity,current,nextEvent,lastObserved());
}).catch(()=>{$('#orb').append(node('p','detail','地图暂时无法加载，请用搜索选择时区。'))});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});

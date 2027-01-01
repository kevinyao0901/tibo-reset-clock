import {t,cityName} from './language.js';
import {$,node,dayKey,hm,icon} from './ui.js';
import {read,save,onDevice} from './data.js';
import {DAY,WEEK,nextWeek,validWeeklyLog,updateWeekly,currentWeekly} from './lib/weekly.mjs';
import {trackRecord} from './performance.js';

const base='https://raw.githubusercontent.com/kevinyao0901/tibo-reset-clock/weekly-log/weekly-log.json';
const cache='tibo:weekly:1',previewKey='tibo:weekly:preview:1';
const isoDay=time=>new Date(time).toISOString().slice(0,10);
const pct=f=>Math.round(f.p*100)+'%';
const newer=(a,b)=>a&&(!b||a.start>b.start||a.start===b.start&&BigInt(a.latest||0)>BigInt(b.latest||0));
async function get(url){
  const r=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw new Error('Weekly data unavailable');
  return r.json();
}

// Cartoon copy is interactive guidance, never a quotation from X.
function conversation(replayReset,postcard){
  let index=0,forecast;
  const render=()=>{
    const tips=[
      [t('Psst… want a peek at next week?','嘘……想提前看看下周吗？'),t('See forecast','看看预测'),'forecast'],
      [t('Want a postcard from the last reset?','要一张上次重置的明信片吗？'),t('Make postcard','制作明信片'),'postcard'],
      [forecast?t('My guess? '+pct(forecast)+' for a reset next week.','我猜下周重置的概率是 '+pct(forecast)+'。'):t('The next forecast is on its way.','我在等新一周的数据。'),t('See the dates','查看日期'),'forecast'],
      [t('Where was it still yesterday? Rewind the globe.','重置时，哪里还在过昨天？'),t('Replay reset','地球回放'),'map'],
      [t('Red button, big dreams. I can only track resets!','按钮够红吧？我只负责追踪重置哦！'),t('Check posts','查看推文'),'timeline'],
      [t('Blue days have no exact time. Green ones do.','蓝格只知道日期，绿格还有观测时刻。'),t('Explore history','查看历史'),'history'],
      [t('Would you trust my guess? Check my homework.','猜得准不准？来查查我的作业。'),t('See my results','查看表现'),'accuracy']
    ];
    const [line,label,target]=tips[index%tips.length];
    if($('#tiboLine').textContent!==line)$('#tiboLine').textContent=line;
    const action=$('#tiboAction');
    action.textContent=label;action.href=target==='postcard'?'#map':'#'+target;
    action.onclick=target==='map'||target==='postcard'?e=>{
      e.preventDefault();
      if(target==='map')replayReset();else postcard();
    }:null;
    action.insertAdjacentHTML('beforeend',icon('right'));
  };
  $('#tiboTalk').onclick=$('#tiboMore').onclick=()=>{index++;render()};
  render();
  return f=>{forecast=f;render()};
}

export function mountWeekly(ui){
  const {open,link,credit,dateString}=ui;
  const talk=conversation(ui.replayReset,ui.postcard);
  let dataset,log,preview,feed,city,current,displayed='',loading=true;
  const when=time=>dateString(dayKey(time,city.zone))+' '+hm(time,city.zone);
  function adopt(value){
    if(!validWeeklyLog(value)||!value.forecasts.length)return;
    const prev=log?.forecasts.at(-1),next=value.forecasts.at(-1);
    if(prev&&(next.at<prev.at||next.at===prev.at&&log.days.length>=value.days.length))return;
    log=value;save(cache,value);
  }
  function show(){
    if(!city)return;
    const now=Date.now(),published=currentWeekly(log,now);
    let source=log;
    if(validWeeklyLog(preview)&&newer(currentWeekly(preview,now),published))source=preview;
    if(dataset&&feed?.status==='live'){
      const updated=updateWeekly(source,dataset,feed,now);
      if(onDevice&&updated!==source){
        // The installed app keeps observations even on polls with no new post.
        adopt(updated);source=log;
      }else if(newer(currentWeekly(updated,now),currentWeekly(source,now))){
        preview=updated;source=updated;save(previewKey,preview);
      }
    }
    current=currentWeekly(source,now);
    const key=[city.zone,cityName(city),nextWeek(now),current?.at,current?.p,source===log,loading,feed?.status==='offline'].join('|');
    if(displayed===key)return;
    displayed=key;talk(current);
    const odds=$('#odds'),stamp=$('#forecastTime');
    odds.replaceChildren();
    if(!current){
      odds.append(node('p','forecastNotice',loading?t('Checking next week…','正在读取下周预测…'):t('Waiting for a fresh weekly forecast','等待更新下周预测')));
      stamp.textContent=t('Monday to Sunday · UTC','周一至周日 · UTC');return;
    }
    const from=Date.parse(current.start),end=from+WEEK;
    const ring=node('div','dial');
    ring.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><circle class="arc" cx="50" cy="50" r="45" pathLength="100"/></svg>';
    ring.style.setProperty('--remaining',100-current.p*100);
    ring.append(node('strong','',pct(current)));
    const description=node('div','weekCaption');
    description.append(node('strong','',dateString(current.start)+' – '+dateString(isoDay(end-DAY))+' UTC'),
      node('span','',t('Chance of at least one global reset','至少发生一次全球重置的概率')));
    const row=node('div','weekOdds');row.append(ring,description);
    const zone=node('div','weekZone');
    zone.append(node('strong','',cityName(city)),node('span','',when(from)+' → '+when(end)));
    odds.append(row,zone);
    const qualifier=feed?.status==='offline'?t('Saved ','缓存 '):current.reason==='post'?t('After post · ','新帖更新 · '):t('Updated ','更新 ');
    stamp.textContent=qualifier+when(current.at);
  }
  $('#method').onclick=()=>{
    const box=open(t('Next week’s forecast','下周预测'));
    const target=Date.parse(nextWeek(Date.now()));
    box.append(node('p','detail',t('We estimate the chance of at least one global Codex reset next Monday through Sunday, UTC. The end time below is exclusive.',
      '预测下周一至周日（UTC）至少发生一次全球 Codex 重置的概率。以下时间范围不含结束时刻。')),
      node('p','detail',cityName(city)+' · '+when(target)+' → '+when(target+WEEK)),
      node('p','detail',t('Each completed seven-day period counts once. A period four weeks older has half the weight. This method had the lowest average probability error in our weekly replay.',
        '按每个已结束的七天时段是否有重置来估算。每早四周，权重减半。这个方法在每周回测中的平均概率误差最低。')),
      node('p','detail',t('The target rolls forward every Monday. New posts from @thsottiaux trigger a refresh using the latest completed days. A post alone does not raise the odds. Announced resets appear on the clock.',
        '每周一切换到新的目标周。发现 @thsottiaux 的新帖后，用最新的完整日期重新计算。发帖本身不会提高概率，明确的预告会显示在时钟上。')),
      node('p','subtle',onDevice?t('Your device checks the public mirror about every five minutes while the app is visible. Forecasts are calculated and saved here. You may miss posts while the app is closed.','应用在前台时，设备约每五分钟读取一次公开镜像。预测在本机计算和保存。关闭应用期间可能漏帖。'):t('The page checks the mirror about every five minutes while open. The background job checks twice an hour. Either can be delayed or miss a post.',
        '页面打开时约每五分钟检查镜像，后台每小时检查两次。可能有延迟或漏帖。')));
    if(current){
      box.append(node('p','detail',pct(current)+' · '+when(current.at)+' · '+cityName(city)));
      if(current.latest)box.append(link(t('Latest post checked ↗','最近检查的推文 ↗'),'https://x.com/thsottiaux/status/'+current.latest));
    }
    const actions=node('div','actions');
    actions.append(ui.button(t('Weekly results','每周表现'),()=>$('#scoreHelp').click(),'link'),credit());
    box.append(actions);
  };
  let busy=false;
  async function sync(){
    if(document.hidden||!navigator.onLine||busy)return;
    busy=true;
    try{adopt(await get(base))}catch{}finally{busy=false;show()}
  }
  async function start(){
    adopt(read(cache,null));
    if(!onDevice)preview=read(previewKey,null);
    const [data,bundled]=await Promise.allSettled([get('/replay.json'),onDevice?null:get('/weekly-log.json')]);
    adopt(bundled?.value);
    if(data.value?.days){
      dataset=data.value;trackRecord(dataset,ui,()=>log);
    }else $('#accuracy').hidden=true;
    loading=false;show();
    if(onDevice)return;
    sync();
    setInterval(sync,30*60000);
    document.addEventListener('visibilitychange',()=>{show();sync()});
    window.addEventListener('online',sync);
  }
  start();
  return (source,selected)=>{feed=source;city=selected;show()};
}

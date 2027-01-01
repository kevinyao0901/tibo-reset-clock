import {en,t,cityName} from './language.js';
import { $, node, dayKey, hm, icon } from './ui.js';
import { historyEntries, historyGrid } from './history.js';
import {mountWeekly} from './comparison.js';

export function mountInsights({open,button,link,credit,details,dateString,weekday,replayReset,postcard}){
  const period=$('#period'),scroll=$('#heatScroll'),hint=$('#heatHint');
  let city,history,historyKey='';

  function dayDetails(day,items){
    const box=open(dateString(day,true)+' · '+weekday(day));
    for(const e of items){
      const exact=!!e.verifiedAt;
      const title=node('div','detailsTitle',exact?hm(e.verifiedAt,city.zone)+' · '+cityName(city):t("Archive date only",'仅有归档日期'));
      title.append(node('span','badge ok',exact?t("Observed",'已观测'):t("Archived",'归档')));
      const actions=node('div','actions');
      if(exact)actions.append(button(t("Replay on globe",'地球回放'),()=>replayReset(e),'link'),button(t("Time details",'时间详情'),()=>details(e),'link'),button(t('Make postcard','制作明信片'),()=>postcard(e),'link'));
      const tweet=link(t("Original post",'查看原推'),e.tweetUrl);
      tweet.insertAdjacentHTML('afterbegin',icon('x'));actions.append(tweet);
      box.append(title,node('p','detail',exact?
        t("The mirror observed a quota update at this time. Individual accounts may update later.",'镜像在此时观测到额度更新。个人账户的到账时间可能不同。'):
        t("Only the date was archived. It stays on the same day when you switch time zones.",'归档只提供这一天的日期，无法确定重置时刻。切换时区时保留原始日期。')),actions);
    }
    box.append(credit());
  }

  function explainDates(){
    const box=open(t('Date only or observed?','「仅日期」和「已观测」有什么区别？'));
    const section=(style,title,text)=>{
      const heading=node('h3','meaning '+style,title);
      box.append(heading,node('p','detail',text));
    };
    section('archiveKey',t('Date only · Archived','仅日期 · 已归档'),
      t('The archive has a reset date but no reliable time. We keep that date fixed when you change time zones.',
        '归档中有重置日期，但没有可靠的具体时刻。切换时区后，日期保持不变。'));
    section('observedKey',t('Observed','已观测'),
      t('The tracker detected a quota change at a specific time. History shows it in '+cityName(city)+', so switching cities can move it to a different day. Your account may update a little earlier or later.',
        '监测站在具体时刻检测到了额度变化。历史图按'+cityName(city)+'时间显示，切换城市后可能跨日。你自己的账号可能稍早或稍晚到账。'));
    const example=source?.events.find(e=>e.verifiedAt&&dayKey(e.verifiedAt,city.zone)!==dayKey(e.verifiedAt,'America/Los_Angeles'));
    if(example){
      const local=zone=>dateString(dayKey(example.verifiedAt,zone))+' '+hm(example.verifiedAt,zone);
      box.append(node('p','zoneExample',t('Same reset','同一次重置')+' · '+t('Pacific ','美西 ')+local('America/Los_Angeles')+' → '+cityName(city)+' '+local(city.zone)));
    }
    section('announcedKey',t('Announced · Calendar','已预告 · 月历'),
      t('The calendar keeps the announced time. A date-only announcement marked TBD uses the Pacific date and may still be pending. Open the entry to check for an observation.',
        '月历保留预告时间。若公告只给了日期，会按美西日期标为「待定」，重置可能尚未完成。点开记录可查看是否已经观测到重置。'));
    box.append(node('p','subtle',t('Choose a highlighted day for details or the total for the full list. Personal reminders and pending posts are excluded from history.',
      '点亮起的日期查看详情，点总次数打开完整列表。个人提醒和待确认预告不计入历史图。')),credit());
  }
  $('#historyInfo').onclick=explainDates;
  for(const item of document.querySelectorAll('.explainDate'))item.onclick=explainDates;
  $('#historyList').onclick=()=>{
    const box=open(t("Reset list · ",'重置列表 · ')+history.total+t(" resets",' 次'));
    box.append(node('p','subtle',history.from+t(" to ",' 至 ')+history.to+' · '+cityName(city)),credit());
    for(const {day,items} of history.cells.filter(c=>c.items.length).reverse()){
      const b=button('',()=>dayDetails(day,items),'historyRow');
      b.append(node('strong','',day),node('span','',weekday(day)),node('span','',
        items.length>1?items.length+t(" resets",' 次'):items[0].verifiedAt?hm(items[0].verifiedAt,city.zone):t("Date only",'仅日期')));
      b.insertAdjacentHTML('beforeend',icon('right'));box.append(b);
    }
  };
  function drawHistory(days,today){
    const firstYear=Number(([...days.keys()].sort()[0]||today).slice(0,4));
    const years=[];
    for(let y=Number(today.slice(0,4));y>=firstYear;y--)years.push(String(y));
    if(period.options.length!==years.length+2||period.options[2]?.value!==years[0]){
      const old=period.value;
      while(period.options.length>2)period.remove(2);
      years.forEach(y=>period.add(new Option(y+t("",' 年'),y)));
      if(years.includes(old))period.value=old;
    }
    history=historyGrid(days,today,period.value);
    const {months,cells,total,measured,weeks}=history;
    $('#historyCount').textContent=total+(en&&total===1?' reset':t(" resets",' 次'));
    $('#historyList').disabled=!total;
    $('#historyList').setAttribute('aria-label',t("View reset history, ",'查看重置历史列表，共 ')+total+t(" resets",' 次'));
    const heat=$('#heat');
    heat.style.setProperty('--weeks',weeks);
    heat.classList.toggle('compact',period.value==='90');
    $('#months').replaceChildren(...months.map(({col,month})=>{
      const label=node('span','',en?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][month-1]:month+t("",'月'));
      label.style.gridColumn=col+1;return label;
    }));
    const summary=cityName(city)+' · '+measured+t(" observed, ",' 次已观测，')+(total-measured)+t(" date only",' 次仅日期');
    const resetHint=()=>{hint.textContent=summary};
    const tiles=$('#tiles');
    tiles.onpointerleave=resetHint;
    tiles.replaceChildren(...cells.map(({day,kind,items},i)=>{
      const b=items.length?button('',()=>dayDetails(day,items),kind):node('span',kind);
      if(kind==='pad')return b;
      const desc=items.length>1?items.length+t(" resets",' 次重置'):items[0]?.verifiedAt?
        cityName(city)+' '+hm(items[0].verifiedAt,city.zone)+t(" reset observed",' 观测到重置'):
        ({archived:t("Archived reset · Date only",'重置归档 · 仅日期'),unknown:t("No coverage",'暂无历史数据'),empty:t("No record",'无记录'),future:t("Future date",'尚未到来')})[kind];
      const title=day+' · '+desc;
      b.onpointerenter=()=>{hint.textContent=title};
      if(items.length){
        b.onfocus=b.onpointerenter;b.onblur=resetHint;
        b.setAttribute('aria-label',title);
        b.style.setProperty('--delay',Math.floor(i/7)*8+'ms');
      }
      if(day===today)b.setAttribute('aria-current','date');
      return b;
    }));
    // Removing a focused tile can trigger its blur callback with the old total.
    resetHint();
    scroll.scrollLeft=scroll.scrollWidth;
  }

  const weekly=mountWeekly({open,button,link,credit,dateString,replayReset,postcard});
  let source;
  function update(data,current){
    source=data;city=current;
    const now=Date.now(),today=dayKey(now,city.zone);
    weekly(source,current);
    const days=historyEntries(source.events,source.archive||[],city.zone,now);
    const key=JSON.stringify([city.zone,cityName(city),today,period.value,[...days]]);
    if(key!==historyKey){
      drawHistory(days,today);historyKey=key;
    }
  }
  period.onchange=()=>update(source,city);
  return {update,dayDetails};
}

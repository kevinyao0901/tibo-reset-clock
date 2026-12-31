import {en,t,cityName} from './language.js';
import { $, node, dayKey, hm, icon } from './ui.js';
import { historyEntries, historyGrid } from './history.js';
import { monitorForecast } from './data.js';
import { mountPerformance } from './performance.js';
import { currentForecast } from './lib/forecast.mjs';

const signals={
  history:t("History only · No new signal",'按历史间隔估算 · 暂无新信号'),
  hint:t("Tibo hinted at a reset",'Tibo 的推文暗示可能重置'),
  commitment:t("Tibo announced a reset",'Tibo 已预告重置'),
  adjusted:t("Adjusted by the provider",'镜像已调整历史估计')
};
const confidence={low:t("low",'低'),medium:t("medium",'中等'),high:t("high",'高')};
const bounds=w=>w.bounds?w.bounds.join('–')+'%':t("Range unavailable",'区间未知');
const shortDate=key=>key.slice(5).replace('-','/');

export function mountInsights({open,button,link,credit,details,dateString,weekday}){
  const period=$('#period'),scroll=$('#heatScroll'),hint=$('#heatHint');
  let city,history,forecast,state,latest,historyKey='',forecastKey='';

  function dayDetails(day,items){
    const box=open(dateString(day,true)+' · '+weekday(day));
    for(const e of items){
      const exact=!!e.verifiedAt;
      const title=node('div','detailsTitle',exact?hm(e.verifiedAt,city.zone)+' · '+cityName(city):t("Archive date only",'仅有归档日期'));
      title.append(node('span','badge ok',exact?t("Observed",'已观测'):t("Archived",'归档')));
      const actions=node('div','actions');
      if(exact)actions.append(button(t("Time details",'时间详情'),()=>details(e),'link'));
      const tweet=link(t("Original post",'查看原推'),e.tweetUrl);
      tweet.insertAdjacentHTML('afterbegin',icon('x'));actions.append(tweet);
      box.append(title,node('p','detail',exact?
        t("The mirror observed a quota update at this time. Individual accounts may update later.",'镜像在此时观测到额度更新。个人账户的到账时间可能不同。'):
        t("Only the date was archived. It stays on the same day when you switch time zones.",'归档只提供这一天的日期，无法确定重置时刻。切换时区时保留原始日期。')),actions);
    }
    box.append(credit());
  }

  $('#historyInfo').onclick=()=>{
    const box=open(t("Reset history",'重置历史'));
    box.append(node('p','detail',t("Each tile is one day. Select a highlighted day to see the record and original post. Select the total to browse the list.",'每格代表一天。点击亮起的日期即可查看记录和原推，也可以点击标题旁的次数打开列表。')),
      node('p','detail',t("Observation times are shown for ",'「已观测」按镜像观测时刻换算到')+cityName(city)+t(". Date-only entries keep their original archive date. Multiple means more than one reset on the same day.",'。「仅日期」保留镜像的归档日，无法换算时区。「多次」表示当天有多条记录。')),
      node('p','detail',t("Pending and personal entries are excluded. Stripes mark days before the first record. Empty tiles have no recorded reset. Coverage may be incomplete.",'这里只统计镜像收录的重置记录，排除未完成预告和个人记录。斜纹表示早于首条记录，空格表示没有收录，历史可能不完整。')),credit());
  };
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

  function method(){
    const box=open(t("Experimental reset odds",'重置概率 · 实验性预测'));
    const fresh=currentForecast(forecast,Date.now(),latest);
    box.append(node('p','detail',t("The chance of at least one global Codex reset in each window. The next 48 hours include the first 24 hours, so the probabilities cannot be added.",'预测未来 24 或 48 小时内至少发生一次全球 Codex 额度重置的概率。48 小时包含前 24 小时，两项不能相加。')));
    if(fresh){
      const f=forecast;
      const when=t=>shortDate(dayKey(t,city.zone))+' '+hm(t,city.zone);
      box.append(node('p','subtle',cityName(city)+' · '+when(f.stamp)+t(" update",' 更新')+(f.confidence?t(" · Confidence ",' · 置信度')+confidence[f.confidence]:'')));
      for(const w of f.windows){
        const cutoff=when(f.stamp+w.hours*3600000);
        const tr=node('div','oddsRow');
        tr.append(node('span','',t("By ",'截至 ')+cutoff),node('strong','',w.number+'%'),node('span','',bounds(w)));box.append(tr);
      }
      box.append(node('p','detail',signals[f.signal]+(en?'. ':'。')+(f.intervals?t("The provider compared ",'镜像的近期对比样本包含 ')+f.intervals+t(" completed intervals between recent resets.",' 个已完成的重置间隔。'):'')));
      if(f.signal!=='history'&&f.windows.every(w=>w.baseline!==null)){
        box.append(node('p','subtle',t("History alone suggests ",'仅按历史间隔估算为 ')+f.windows.map(w=>w.hours+t("h ",' 小时 ')+w.baseline+'%').join(en?', ':'，')+(en?'.':'。')));
      }
    }
    box.append(node('p','detail',t("The codex-reset.com model gives recent reset intervals more weight. Specific hints and commitments from @thsottiaux can change the odds. Everyday posts and jokes are excluded.",'数据来自 codex-reset.com 的预测模型。近期重置间隔权重更高。@thsottiaux 对重置的明确暗示或预告会影响预测，日常推文和玩笑不计入。')),
      node('p','detail',t("Ranges reflect uncertainty. The sample is small, and the forecast cannot guarantee a reset for any account.",'区间表示估计的不确定性。历史样本有限，概率仅供参考，不能保证重置或个人到账。')),credit());
    const actions=node('div','actions');
    actions.append(link(t("Model guide",'模型说明'),'https://tiboreset.com/forecast'));
    if(fresh&&/^https:\/\/x\.com\/thsottiaux\/status\/\d{18,19}$/.test(forecast.url))actions.append(link(t("Related post",'相关推文'),forecast.url));
    box.append(actions);
  }
  $('#method').onclick=method;

  function drawForecast(){
    if(!city)return;
    const fresh=currentForecast(forecast,Date.now(),latest);
    const key=[city.zone,fresh,forecast?.stamp,state].join('|');
    if(key===forecastKey)return;
    forecastKey=key;
    const odds=$('#odds'),stamp=$('#forecastTime');
    odds.replaceChildren();
    if(!fresh){
      stamp.textContent=t("Experimental forecast",'实验性预测');
      const loading=!forecast&&state==='pending';
      odds.append(node('p','forecastNotice',loading?t("Loading forecast…",'正在读取预测…'):forecast?t("Waiting for a new forecast",'等待镜像更新预测'):t("Forecast unavailable",'预测暂不可用')),
        node('p','signal',loading?t("Checking reset intervals and posts",'正在同步历史间隔和推文信号'):t("Updates automatically after sync",'恢复同步后将自动更新')));
      return;
    }
    const dials=node('div','dials');
    for(const w of forecast.windows){
      const col=node('div','estimate');
      const dial=node('div','dial');
      const value=node('strong','',w.number);
      value.append(node('small','','%'));
      dial.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><circle class="arc" cx="50" cy="50" r="45" pathLength="100"/></svg>';
      dial.style.setProperty('--remaining',100-w.number);
      dial.append(value);
      col.append(node('span','',t("Next ",'未来 ')+w.hours+t(" hours",' 小时')),dial,node('small','',bounds(w)));
      dials.append(col);
    }
    const line=node('p','signal '+forecast.signal,signals[forecast.signal]);
    line.insertAdjacentHTML('afterbegin',icon('x'));
    odds.append(dials,line);
    stamp.textContent=(state==='live'?t("Updated ",'更新 '):t("Cached ",'缓存 '))+hm(forecast.stamp,city.zone)+t(" · Estimate",' · 实验性');
  }
  const performance=mountPerformance({open,link,credit});
  let source;
  monitorForecast((value,status)=>{forecast=value;state=status;drawForecast();performance(value,source)});
  function update(data,current){
    source=data;city=current;
    const now=Date.now(),today=dayKey(now,city.zone);
    latest=0;
    for(const e of source.events){
      latest=Math.max(latest,Date.parse(e.postedAt)||0,Date.parse(e.verifiedAt)||0);
    }
    drawForecast();performance(forecast,source);
    const days=historyEntries(source.events,source.archive||[],city.zone,now);
    const key=JSON.stringify([city.zone,cityName(city),today,period.value,[...days]]);
    if(key!==historyKey){
      drawHistory(days,today);historyKey=key;
    }
  }
  period.onchange=()=>update(source,city);
  return {update,dayDetails};
}

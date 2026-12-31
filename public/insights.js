import { $, node, dayKey, hm, icon } from './ui.js';
import { historyEntries, historyGrid } from './history.js';
import { monitorForecast } from './data.js';
import { currentForecast } from './lib/forecast.mjs';

const signals={
  history:'按历史间隔估算 · 暂无新信号',
  hint:'Tibo 的推文暗示可能重置',
  commitment:'Tibo 已预告重置',
  adjusted:'镜像已调整历史估计'
};
const confidence={low:'低',medium:'中等',high:'高'};
const bounds=w=>w.bounds?w.bounds.join('–')+'%':'区间未知';
const shortDate=key=>key.slice(5).replace('-','/');

export function mountInsights({open,button,link,credit,details,dateString,weekday}){
  const period=$('#period'),scroll=$('#heatScroll'),hint=$('#heatHint');
  let city,history,forecast,state,latest,historyKey='',forecastKey='';

  function dayDetails(day,items){
    const box=open(dateString(day,true)+' · '+weekday(day));
    for(const e of items){
      const exact=!!e.verifiedAt;
      const title=node('div','detailsTitle',exact?hm(e.verifiedAt,city.zone)+' · '+city.name:'仅有归档日期');
      title.append(node('span','badge ok',exact?'已观测':'归档'));
      const actions=node('div','actions');
      if(exact)actions.append(button('时间详情',()=>details(e),'link'));
      const tweet=link('查看原推',e.tweetUrl);
      tweet.insertAdjacentHTML('afterbegin',icon('x'));actions.append(tweet);
      box.append(title,node('p','detail',exact?
        '镜像在此时观测到额度更新。个人账户的到账时间可能不同。':
        '归档只提供这一天的日期，无法确定重置时刻。切换时区时保留原始日期。'),actions);
    }
    box.append(credit());
  }

  $('#historyInfo').onclick=()=>{
    const box=open('重置历史');
    box.append(node('p','detail','每格代表一天。点击亮起的日期即可查看记录和原推，也可以点击标题旁的次数打开列表。'),
      node('p','detail','「已观测」按镜像观测时刻换算到'+city.name+'。「仅日期」保留镜像的归档日，无法换算时区。「多次」表示当天有多条记录。'),
      node('p','detail','这里只统计镜像收录的重置记录，排除未完成预告和个人记录。斜纹表示早于首条记录，空格表示没有收录，历史可能不完整。'),credit());
  };
  $('#historyList').onclick=()=>{
    const box=open('重置列表 · '+history.total+' 次');
    box.append(node('p','subtle',history.from+' 至 '+history.to+' · '+city.name),credit());
    for(const {day,items} of history.cells.filter(c=>c.items.length).reverse()){
      const b=button('',()=>dayDetails(day,items),'historyRow');
      b.append(node('strong','',day),node('span','',weekday(day)),node('span','',
        items.length>1?items.length+' 次':items[0].verifiedAt?hm(items[0].verifiedAt,city.zone):'仅日期'));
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
      years.forEach(y=>period.add(new Option(y+' 年',y)));
      if(years.includes(old))period.value=old;
    }
    history=historyGrid(days,today,period.value);
    const {months,cells,total,measured,weeks}=history;
    $('#historyCount').textContent=total+' 次';
    $('#historyList').disabled=!total;
    $('#historyList').setAttribute('aria-label','查看重置历史列表，共 '+total+' 次');
    const heat=$('#heat');
    heat.style.setProperty('--weeks',weeks);
    heat.classList.toggle('compact',period.value==='90');
    $('#months').replaceChildren(...months.map(({col,month})=>{
      const label=node('span','',month+'月');
      label.style.gridColumn=col+1;return label;
    }));
    const summary=city.name+' · '+measured+' 次已观测，'+(total-measured)+' 次仅日期';
    const resetHint=()=>{hint.textContent=summary};
    const tiles=$('#tiles');
    tiles.onpointerleave=resetHint;
    tiles.replaceChildren(...cells.map(({day,kind,items},i)=>{
      const b=items.length?button('',()=>dayDetails(day,items),kind):node('span',kind);
      if(kind==='pad')return b;
      const desc=items.length>1?items.length+' 次重置':items[0]?.verifiedAt?
        city.name+' '+hm(items[0].verifiedAt,city.zone)+' 观测到重置':
        ({archived:'重置归档 · 仅日期',unknown:'暂无历史数据',empty:'无记录',future:'尚未到来'})[kind];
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
    const box=open('重置概率 · 实验性预测');
    const fresh=currentForecast(forecast,Date.now(),latest);
    box.append(node('p','detail','预测未来 24 或 48 小时内至少发生一次全球 Codex 额度重置的概率。48 小时包含前 24 小时，两项不能相加。'));
    if(fresh){
      const f=forecast;
      const when=t=>shortDate(dayKey(t,city.zone))+' '+hm(t,city.zone);
      box.append(node('p','subtle',city.name+' · '+when(f.stamp)+' 更新'+(f.confidence?' · 置信度'+confidence[f.confidence]:'')));
      for(const w of f.windows){
        const cutoff=when(f.stamp+w.hours*3600000);
        const tr=node('div','oddsRow');
        tr.append(node('span','','截至 '+cutoff),node('strong','',w.number+'%'),node('span','',bounds(w)));box.append(tr);
      }
      box.append(node('p','detail',signals[f.signal]+'。'+(f.intervals?'镜像的近期对比样本包含 '+f.intervals+' 个已完成的重置间隔。':'')));
      if(f.signal!=='history'&&f.windows.every(w=>w.baseline!==null)){
        box.append(node('p','subtle','仅按历史间隔估算为 '+f.windows.map(w=>w.hours+' 小时 '+w.baseline+'%').join('，')+'。'));
      }
    }
    box.append(node('p','detail','数据来自 codex-reset.com 的预测模型。近期重置间隔权重更高。@thsottiaux 对重置的明确暗示或预告会影响预测，日常推文和玩笑不计入。'),
      node('p','detail','区间表示估计的不确定性。历史样本有限，概率仅供参考，不能保证重置或个人到账。'),credit());
    const actions=node('div','actions');
    actions.append(link('模型说明','https://tiboreset.com/forecast'));
    if(fresh&&/^https:\/\/x\.com\/thsottiaux\/status\/\d{18,19}$/.test(forecast.url))actions.append(link('相关推文',forecast.url));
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
      stamp.textContent='实验性预测';
      const loading=!forecast&&state==='pending';
      odds.append(node('p','forecastNotice',loading?'正在读取预测…':forecast?'等待镜像更新预测':'预测暂不可用'),
        node('p','signal',loading?'正在同步历史间隔和推文信号':'恢复同步后将自动更新'));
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
      col.append(node('span','','未来 '+w.hours+' 小时'),dial,node('small','',bounds(w)));
      dials.append(col);
    }
    const line=node('p','signal '+forecast.signal,signals[forecast.signal]);
    line.insertAdjacentHTML('afterbegin',icon('x'));
    odds.append(dials,line);
    stamp.textContent=(state==='live'?'更新 ':'缓存 ')+hm(forecast.stamp,city.zone)+' · 实验性';
  }
  monitorForecast((value,status)=>{forecast=value;state=status;drawForecast()});
  let source;
  function update(data,current){
    source=data;city=current;
    const now=Date.now(),today=dayKey(now,city.zone);
    latest=0;
    for(const e of source.events){
      latest=Math.max(latest,Date.parse(e.postedAt)||0,Date.parse(e.verifiedAt)||0);
    }
    drawForecast();
    const days=historyEntries(source.events,source.archive||[],city.zone,now);
    const key=JSON.stringify([city.zone,city.name,today,period.value,[...days]]);
    if(key!==historyKey){
      drawHistory(days,today);historyKey=key;
    }
  }
  period.onchange=()=>update(source,city);
  return {update,dayDetails};
}

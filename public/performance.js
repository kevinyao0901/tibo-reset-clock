import {comparison} from './comparison.js';
import {experiment} from './lib/models.mjs';
import {t} from './language.js';
import {$,node} from './ui.js';
import {replay,recorded,summarize,validLog,performanceCsv} from './lib/performance.mjs';

const repo='https://github.com/kevinyao0901/tibo-reset-clock';
const logUrl='https://raw.githubusercontent.com/kevinyao0901/tibo-reset-clock/forecast-log/forecast-log.json';
const pct=v=>(v*100).toFixed(1)+'%';
const score=v=>v.toFixed(3);
const utc=v=>v.slice(0,16).replace('T',' ');
const cache='tibo:performance:1';
const status={pending:t("Pending",'等待核对'),gap:t("Missing check",'缺少核对数据'),unknown:t("Time unknown",'缺少时刻'),scored:t("Scored",'已核对')};
const get=async url=>{
  const r=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw new Error('Unavailable');
  return r.json();
};

function stat(label,val,style=''){
  const el=node('div','scoreStat '+style);
  el.append(node('span','',label),node('strong','',val));return el;
}

function chart(stats){
  const figure=node('div','calibration');
  const head=node('div','calHead');
  head.append(node('strong','',t("Odds band",'概率分组')),node('span','predicted',t("Avg. forecast",'平均预测')),node('span','actual',t("Observed",'实际发生')));
  figure.append(head);
  for(const b of stats.bins){
    const row=node('div','calRow');
    const label=b.band*20+'–'+(b.band+1)*20+'%';
    const tracks=node('span','tracks');
    for(const v of [b.expected,b.observed]){
      const bar=node('i');bar.style.width=pct(v);tracks.append(bar);
    }
    tracks.setAttribute('aria-hidden','true');
    const name=node('span','bucket',label);name.append(node('small','',b.events+' / '+b.n+t("",' 次')));
    row.append(name,tracks,node('span','predicted',pct(b.expected)),node('span','actual',pct(b.observed)));
    figure.append(row);
  }
  return figure;
}

function download(rows,hours,live){
  const url=URL.createObjectURL(new Blob([performanceCsv(rows,hours,live)],{type:'text/csv;charset=utf-8'}));
  const a=node('a');a.href=url;a.download='tibo-'+(live?'recorded':'replay')+'-'+hours+'h.csv';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}

export function mountPerformance({open,link,credit}){
  let hours=24,live=false,compare=true,report,feed,dataset,log,provider,started=false,loading=true;
  const body=$('#scoreBody');
  const statsFor=h=>live?recorded(log,h):replay(dataset.days,dataset.through,h);

  function showProvider(){
    const summary=provider||log?.provider;
    if(!Number.isInteger(summary?.sample)||!Number.isFinite(summary.brier)||!Number.isFinite(summary.baseline))return;
    const same=score(summary.brier)===score(summary.baseline);
    $('#providerScore').textContent=t("Provider backtest · ",'镜像回测 · ')+summary.sample+t(" samples · Brier ",' 个样本　Brier ')+score(summary.brier)+
      t(" / baseline ",' / 基准 ')+score(summary.baseline)+(same?t(" · tied at shown precision",' · 显示精度内持平'):'')+t(" · horizon unspecified",' · 未注明时长');
  }
  function show(){
    for(const h of [24,48])$('#score'+h).setAttribute('aria-pressed',String(hours===h));
    $('#compareTab').setAttribute('aria-pressed',String(compare));
    $('#replayTab').setAttribute('aria-pressed',String(!live&&!compare));
    $('#liveTab').setAttribute('aria-pressed',String(live));
    showProvider();
    if(live?!log:!dataset){
      body.replaceChildren(node('p','subtle',loading?t("Loading forecast records…",'正在读取预测记录…'):t("Records unavailable. Try again later.",'记录暂时不可用，请稍后重试。')));return;
    }
    if(compare){
      if(!report){body.replaceChildren(node('p','subtle',t('Model data unavailable. Refresh to retry.','模型数据暂不可用，请刷新重试。')));return}
      body.replaceChildren(comparison({dataset,report,hours,feed,log,open,link}));return;
    }
    const rows=statsFor(hours),s=summarize(rows);
    const area=node('div','scoreArea'),left=node('div','scoreLeft');
    const count=node('p','scoreScope');
    const actions=node('div','scoreActions');
    if(live){
      const pending=rows.filter(r=>r.status==='pending').length;
      count.textContent=t("Daily log · ",'每日留存 · ')+(s?.n||0)+t(" scored · ",' 次已核对 · ')+pending+t(" pending · ",' 次待核对 · ')+(rows.length-(s?.n||0)-pending)+t(" missing",' 次缺数据');
    }else{
      count.textContent=t("Reset intervals only · Excludes X signals · ",'按重置间隔模拟 · 未计入 X 信号 · ')+rows.length+t(" windows",' 个窗口');
    }
    left.append(count);
    if(s){
      const line=node('div','scoreFigures');
      line.append(stat(t("Avg. forecast",'平均预测'),pct(s.expected),'predicted'),stat(t("Observed",'实际发生'),pct(s.observed),'actual'),
        stat(t("Brier score",'Brier 分数'),score(s.brier)),stat(live?t("Without X",'无信号基准'):t("Base rate score",'历史频率基准'),score(s.baseline)));
      const delta=score(s.brier)-score(s.baseline);
      const conclusion=delta===0?t("Tied with baseline",'与基准持平'):delta>0?t("Higher error than baseline",'误差高于基准'):t("Lower error than baseline",'误差低于基准');
      const note=node('p','verdict');
      note.append(node('strong',delta>0?'caution':'',conclusion),document.createTextNode(' · '+s.events+' / '+s.n+t(" windows saw a reset. Lower Brier is better.",' 个窗口有重置。Brier 越低越好。')));
      left.append(line,note);
      area.append(left,chart(s));
    }else{
      left.append(node('strong','waitingScore',t("Waiting for results",'等待首批结果')),
        node('p','verdict',t("We allow 24 hours for reports after each window ends. Windows with missing data are excluded.",'每个预测窗口结束后，再留 24 小时等待观测记录。缺失数据的窗口不参与评分。')));
      area.append(left);
    }
    if(live){
      const list=node('div','receiptList');
      for(const r of rows.slice(-3).reverse()){
        const row=node('div','receipt');
        row.append(node('span','',utc(r.date)+' UTC'),node('span','predicted',t("Forecast ",'预测 ')+Math.round(r.p*100)+'%'),
          node('span','',t("Baseline ",'基准 ')+Math.round(r.base*100)+'%'),
          node('span','actual',r.y===null?status[r.status]:r.y?t("Reset observed",'观测到重置'):t("None observed",'未观测到')));
        list.append(row);
      }
      if(!s)area.append(list);else left.append(list);
      if(rows.length)actions.append(node('span','',t("Latest sample ",'最新留存于 ')+utc(rows.at(-1).date)+t(" UTC · Once per day",' UTC · 每日最多一次')));
    }else if(rows.length){
      actions.append(node('span','',rows[0].date+t(" to ",' 至 ')+rows.at(-1).date+t(" · UTC starts · Coverage may be incomplete",' · UTC 起算日 · 归档可能不完整')));
    }
    if(rows.length){
      const csv=node('button','plain',t("Download CSV",'下载明细 CSV'));
      csv.onclick=()=>download(rows,hours,live);actions.append(csv);
    }
    body.replaceChildren(area,actions);
  }

  $('#scoreHelp').onclick=()=>{
    const box=open(t("How scoring works",'如何看预测表现'));
    box.append(node('p','detail',t("For forecasts averaging 20%, about 20 in 100 should see a reset. Blue shows average odds and green shows the observed rate. Counts show windows with a reset divided by all windows in each band. Boundary values go in the higher band.",'如果一组预测平均为 20%，理想情况下每 100 次约有 20 次发生重置。图中蓝色是平均预测，绿色是实际频率。每组下方列出发生次数和总次数。分界值归入较高的一组。')),
      node('p','detail',t("The Brier score is the average squared difference between each forecast probability and the result, with 1 for a reset and 0 otherwise. Lower is better.",'Brier 分数衡量概率误差。将重置记为 1，未重置记为 0，计算预测概率与结果之差的平方，再取平均。分数越接近 0 越好。')),
      node('h3','',t("Historical replay",'历史模拟')),
      node('p','detail',t("At midnight UTC, we estimate the rate from the last eight gaps between reset days. Each interval’s weight halves every 60 days. We compare that with the reset frequency in all windows of the same length that had already ended.",'每天 UTC 零点，用此前最近 8 个重置日间隔估算重置频率，权重每 60 天减半。基准取当时已结束的同长度窗口中的重置比例。两者都只用每个起算日之前的记录。')),
      node('p','detail',t("We use UTC observation dates or the original archive date. Multiple resets on one day count once. We assume days without a record had no reset. Adjacent 48-hour windows overlap. Early records may be incomplete. This simulation cannot recover the original X signals or live odds.",'按 UTC 观测日或归档日统计，同日多次算一次。无记录的日期视为没有重置。48 小时窗口包含起算日和次日，相邻样本有重叠。早期归档可能缺失，历史模拟无法还原当时的推文和线上预测。')),
      node('h3','',t("Live record",'实测记录')),
      node('p','detail',t("Each day we save one forecast and the model’s estimate without post signals. We compare both with observed global resets. We allow 24 hours for reporting and skip windows without enough information to score.",'每天从镜像留存一组线上概率，同时保存去掉推文影响的模型基准。两者对照相同时间窗内的全球重置观测。窗口结束后再等 24 小时，缺少有效核对或只知道日期时暂不计分。')),
      node('h3','',t("Provider backtest",'镜像回测')),
      node('p','detail',t("The provider publishes an aggregate score without the forecast horizon or individual predictions. We show it separately. Scores are rounded to three decimals.",'底部是服务方提供的整体结果，未给出预测时长和逐条记录，单独列出。分数均保留三位小数。')),credit());
    const links=node('div','actions');
    links.append(link(t("Provider API",'镜像接口'),'https://codex-reset.com/api/forecast'),link(t("Replay code",'回测代码'),repo+'/blob/main/lib/performance.mjs'),
      link(t("Live record",'实测记录'),repo+'/blob/forecast-log/forecast-log.json'));
    box.append(links);
  };
  $('#mascot').onclick=$('#compareTab').onclick=()=>{compare=true;live=false;show()};
  $('#replayTab').onclick=()=>{compare=false;live=false;show()};
  $('#liveTab').onclick=()=>{compare=false;live=true;show()};
  for(const h of [24,48])$('#score'+h).onclick=()=>{hours=h;show()};

  function adopt(data){
    if(!validLog(data)||!data.forecasts.length||!data.checks.length||
      log&&data.forecasts.length<=log.forecasts.length)return;
    log=data;showProvider();if(live||compare&&report)show();
  }
  async function refresh(){
    if(document.hidden||!navigator.onLine)return;
    try{
      const next=await get(logUrl);
      adopt(next);
      if(log===next)localStorage.setItem(cache,JSON.stringify(next));
      if(live)show();
    }catch{} // Last checked log stays visible with its real sampling date.
  }
  async function start(){
    try{adopt(JSON.parse(localStorage.getItem(cache)))}catch{}
    await Promise.allSettled([
      get('/replay.json').then(data=>{if(Array.isArray(data?.days)){dataset=data;if(data.posts)report=experiment(data)}}),
      get('/forecast-log.json').then(adopt)
    ]);
    loading=false;show();refresh();
    setInterval(refresh,3600000);
    window.addEventListener('online',refresh);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&live)show()});
  }
  return (forecast,source)=>{
    const refreshTrial=source!==feed||feed?.signals&&Date.now()-Date.parse(feed.fetchedAt)>1800000;
    feed=source;
    provider=forecast?.backtest;showProvider();
    if(compare&&report&&refreshTrial)show();
    if(!started){started=true;start()}
  };
}

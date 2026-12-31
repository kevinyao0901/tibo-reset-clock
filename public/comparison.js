import {node} from './ui.js';
import {t} from './language.js';
import {historyKeys,loss,modelCsv,predict} from './lib/models.mjs';
import {recorded,summarize} from './lib/performance.mjs';

const labels={
  mention:t('History + X mentions','历史 + X 提及'),
  advance:t('History + X previews','历史 + X 预告'),
  base:t('All-time frequency','全期频率'),
  weekday:t('Weekday frequency','星期频率'),
  gap:t('Last 8 intervals','最近 8 次间隔'),
  rolling:t('Last 30 windows','最近 30 个窗口'),
  decay:t('Weighted history','加权历史')
};
const fmt=p=>p.toFixed(4);
const pct=p=>Math.round(100*p)+'%';
const models=[...historyKeys,'advance','mention'];

function ranking(rows){
  const box=node('div','modelBoard');
  const order=models.map(k=>({k,score:loss(rows,k)})).sort((a,b)=>a.score-b.score);
  const title=node('div','modelHead');
  title.append(node('strong','',t('Model comparison','模型对比')),node('span','',t('Brier score ↓ Lower is better','Brier 分数 ↓ 越低越好')));
  box.append(title);
  const list=node('ol');
  for(const [i,{k,score}] of order.entries()){
    const row=node('li',i?'':'winner');
    const bar=node('span','modelTrack');
    const fill=node('i');
    fill.style.width=(score/order.at(-1).score*100)+'%';
    bar.append(fill);bar.setAttribute('aria-hidden','true');
    row.append(node('span','modelName',labels[k]),bar,node('strong','',fmt(score)));
    list.append(row);
  }
  box.append(list);
  return box;
}

function signalSummary(rows,selected){
  const box=node('div','modelNotes');
  const base=loss(rows,selected),signal=loss(rows,'mention');
  const change=100*(signal/base-1);
  box.append(node('h3','',t('Do Tibo’s posts help?','Tibo 的推文有帮助吗？')));
  const stat=node('p','effect');
  stat.append(node('strong',change>0?'worse':'actual',(change>0?'+':'−')+Math.abs(change).toFixed(1)+'%'),
    node('span','',t('Brier error vs. weighted history','相比加权历史的 Brier 误差变化')));
  box.append(stat);
  const group=node('div','groups');
  for(const yes of [true,false]){
    const sample=rows.filter(r=>!!r.cues.mention===yes);
    const hits=sample.reduce((n,r)=>n+r.y,0);
    const cell=node('div');
    cell.append(node('span','',yes?t('Recent X mention','近期有相关推文'):t('No mention found','未发现相关推文')),
      node('strong','',sample.length?pct(hits/sample.length):'—'),node('small','',hits+' / '+sample.length+t(' with a reset',' 个窗口发生重置')));
    group.append(cell);
  }
  box.append(group,node('p','',t('Mentions in the previous 36 hours can include confirmations. The sample is small and resets cluster around holidays.',
    '统计此前 36 小时内的相关推文，含完成通知。样本较少，且部分重置集中在节日期间。')));
  return box;
}

export function comparison({dataset,report,hours,feed,log,open,link}){
  const index=hours===24?0:1;
  const result=report.results[index];
  const {rows}=result;
  const root=node('div','modelLab');
  if(!rows.length){root.append(node('p','subtle',t('No matched forecasts yet.','暂无可对比记录。')));return root}
  const now=Date.now(),trial=predict(dataset,report,feed,now);
  const strip=node('div','modelForecast');
  strip.append(node('span','',t('Experimental · History + X','实验预测 · 历史 + X')));
  if(trial){
    strip.append(node('strong','',pct(trial.odds[index])),
      node('span','',hours+t('h · History alone ',' 小时 · 仅用历史 ')+pct(trial.base[index])));
    if(trial.post)strip.append(link(t('View recent mention ↗','查看相关推文 ↗'),'https://x.com/thsottiaux/status/'+trial.post,'credit'));
    else strip.append(node('span','',t('No recent mention found','未发现近期相关推文')));
  }else strip.append(node('span','',t('Waiting for a fresh post feed','等待推文数据更新')));
  const stage=node('div','modelGrid');
  stage.append(ranking(rows),signalSummary(rows,report.selected));
  const scope=node('div','scoreScope',rows[0].at.slice(0,10)+' – '+rows.at(-1).at.slice(0,10)+' · 09:00 UTC · '+
    rows.length+t(' test windows',' 个测试窗口')+' · '+rows.filter(r=>r.y).length+t(' with a reset',' 个有重置'));
  const actions=node('div','scoreActions');
  actions.append(link(t('Posts · Codex Reset News','推文 · Codex Reset News'),dataset.posts.source,'credit'));
  const details=node('button','plain',t('Test details','回测细节'));
  details.onclick=()=>explain({dataset,report,result,open,link});
  const csv=node('button','plain',t('Download CSV','下载明细 CSV'));
  csv.onclick=()=>{
    const url=URL.createObjectURL(new Blob([modelCsv(result,report.selected)],{type:'text/csv;charset=utf-8'}));
    const el=node('a');el.href=url;el.download='tibo-models-'+hours+'h.csv';
    document.body.append(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
  };
  actions.append(details,csv);
  root.append(strip,scope,stage,actions);
  const trialRows=recorded(log,hours,now,true),scored=summarize(trialRows);
  if(trialRows.length)root.append(node('p','scoreScope trialLog',t('Live experiment · ','线上实验 · ')+
    (scored?scored.n+t(' scored · Brier ',' 次已核对 · Brier ')+fmt(scored.brier)+t(' vs. history ',' · 仅用历史 ')+fmt(scored.baseline):
      t('Waiting for completed windows','等待可核对记录'))));
  return root;
}

export function explain({dataset,report,result,open,link}){
  const box=open(t('How we tested the models','模型回测方法'));
  const section=(title,description)=>box.append(node('h3','',title),node('p','detail',description));
  const {scores,rows,validation:v}=result;
  section(t('1. Choose a history model','1. 筛选历史模型'),
    t('We compared five methods at midnight UTC from March through October 2026. Each used only completed windows. We picked the lowest average Brier score across 24 and 48 hours. Recent windows carried more weight in the winning model, with a 21-day half-life.',
      '2026 年 3 至 10 月每天 UTC 零点比较五个模型，仅使用当时已结束的窗口。按 24 和 48 小时的平均 Brier 分数选择模型。入选的加权历史模型每 21 天将旧样本的权重减半。'));
  box.append(node('p','detail',v.start+' – '+v.end+' · '+v.n+t(' validation windows',' 个验证窗口')));
  for(const k of historyKeys)box.append(node('div','detail',labels[k]+'　'+fmt(v.scores[k])));
  section(t('2. Replay the same later dates','2. 回测后续相同日期'),
    t('From November 1, each forecast starts at 09:00 UTC, near the daily log time. History uses full prior days. We count a verified global reset during the following window. Announced deadlines never count as resets. Missing reports can cause undercounts. Adjacent 48-hour windows overlap.',
    '从 11 月 1 日起，每天 UTC 09:00 起算，与每日留存时段接近。历史模型使用此前已结束的日期。仅计算窗口内观测到的全球重置。预告截止时间不计作重置。漏报会导致低估，相邻的 48 小时窗口有重叠。'));
  const count=rows.filter(r=>r.cues.advance).length;
  section(t('3. Add posts available at the time','3. 加入当时可见的推文'),
    t(`We used ${dataset.posts.count} direct X posts out of ${dataset.posts.scanned} archived items. We excluded edited posts and summaries. Only posts already seen by the archive count. The broad rule looks for reset mentions, excluding banked resets. The stricter rule looks for an upcoming reset and matched ${count} test windows.`,
    `归档 ${dataset.posts.scanned} 条记录中有 ${dataset.posts.count} 条 X 原帖。排除修订过的推文和摘要，只使用当时归档站已读取的帖子。宽松规则识别提到重置的推文，排除重置卡。严格规则要求有未到期的预告，本次匹配 ${count} 个测试窗口。`));
  box.append(node('p','detail',t('For matching windows, we blend earlier settled results with five observations at the weighted history rate. Otherwise we keep history alone. We score every method by mean squared probability error. The experiment is separate from the provider’s live odds.',
  '触发信号时，将此前已结束的同类窗口与 5 个按加权历史概率估算的样本合并，否则沿用历史概率。各方法均用概率的均方误差评分。实验与镜像提供的线上预测分别展示。')));
  const earlier=rows.filter(r=>r.at<'2026-12-24');
  section(t('4. Check the holiday effect','4. 检查节日影响'),
    t(`For the ${earlier.length} starts before December 24, X mentions scored ${fmt(loss(earlier,'mention'))} versus ${fmt(loss(earlier,report.selected))} for weighted history. With immediate access at publication, the full test score would be ${fmt(scores.instant)} instead of ${fmt(scores.mention)}. These are exploratory checks. Future saved forecasts provide an independent test.`,
    `只看 12 月 24 日前的 ${earlier.length} 次预测，加入 X 后得分为 ${fmt(loss(earlier,'mention'))}，仅加权历史为 ${fmt(loss(earlier,report.selected))}。若发帖即能读取，全期得分将从 ${fmt(scores.mention)} 变为 ${fmt(scores.instant)}。这些检查只作探索，后续每日保存的预测可用于独立验证。`));
  const links=node('div','actions');
  links.append(link(t('Model code','模型源码'),'https://github.com/kevinyao0901/tibo-reset-clock/blob/main/lib/models.mjs'),
    link('Codex Reset News',dataset.posts.source),link('Data: codex-reset.com','https://codex-reset.com/'));
  box.append(links);
}

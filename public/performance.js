import {onDevice} from './data.js';
import {t} from './language.js';
import {$,node} from './ui.js';
import {weeklyReplay,weeklyScore,weeklyCsv,publishedWeeks} from './lib/weekly.mjs';

function download(rows,name){
  const csv=new Blob([weeklyCsv(rows)],{type:'text/csv;charset=utf-8'});
  const a=node('a');a.href=URL.createObjectURL(csv);a.download='tibo-weekly-'+name+'.csv';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
const pct=p=>Math.round(100*p)+'%';
const outcome=y=>y===1?t('Reset observed','有重置'):y===0?t('No record','无记录'):t('Unscored','尚未评分');
export function trackRecord(dataset,{open,button,link,credit},getLog){
  const rows=weeklyReplay(dataset);
  if(!rows.length){$('#accuracy').hidden=true;return}
  const score=weeklyScore(rows).toFixed(3);
  $('#scoreScope').textContent=rows.length+t(' weeks replayed',' 周历史回测')+' · '+rows.filter(r=>r.y).length+t(' with a reset',' 周有重置');
  $('#trend').replaceChildren(...rows.map(r=>{
    const bar=node('i',r.y?'hit':'');
    bar.style.height=pct(r.p);
    bar.title=r.start+' · '+pct(r.p)+' · '+outcome(r.y);
    return bar;
  }));
  const slider=$('#weekSlider');
  slider.max=rows.length-1;slider.value=slider.max;
  slider.oninput=()=>{
    const index=Number(slider.value),r=rows[index];
    const label=r.start+'  ·  '+pct(r.p)+t(' predicted  ·  ',' 预测  ·  ')+outcome(r.y);
    $('#weekPreview').textContent=label;
    slider.setAttribute('aria-valuetext',label);
    for(const [n,bar] of Array.from($('#trend').children).entries())bar.classList.toggle('selected',index===n);
  };
  slider.oninput();
  $('#weekResult').replaceChildren(node('strong','',score),node('span','',t('Brier score','Brier 分数')));
  $('#scoreHelp').onclick=()=>{
    const box=open(t('Weekly forecast results','每周预测结果'));
    const live=publishedWeeks(getLog(),Date.now());
    const checked=live.filter(r=>r.y!==null);
    const table=sample=>{
      const list=node('div','weekList');
      for(const r of sample.slice(-6).reverse()){
        const item=node('div');
        item.append(node('span','',r.start),node('strong','',pct(r.p)),node('span',r.y?'positive':'',outcome(r.y)));
        list.append(item);
      }
      return list;
    };
    box.append(node('p','detail',t('Each row shows the target Monday in UTC, the probability of at least one global reset that week, and the result. We score the first saved forecast per week. Later updates never replace it.',
      '每行显示目标周的周一日期（UTC）、本周至少一次全球重置的概率与结果。实测评分只用每周首次保存的预测，后续更新不会替换它。')),
      node('h3','',onDevice?t('Forecasts on this device','本机预测记录'):t('Published forecasts','实际发布的预测')),
      node('p','subtle',checked.length?checked.length+t(' scored · Brier ',' 周已核对 · Brier ')+weeklyScore(checked).toFixed(3):
        t('Waiting for completed weeks and a follow-up check.','等待目标周结束及后续核对。')));
    if(live.length)box.append(table(live),button(t('Live CSV','实测 CSV'),()=>download(live,'published'),'link'));
    box.append(node('h3','',t('Historical replay','历史回测')),
      node('p','detail',t('At each Monday cutoff we used only earlier days to forecast the following Monday through Sunday. Taller bars indicate higher forecasts. Green marks weeks with a reset.',
        '每周一只用此前已结束的日期，预测下一周一至周日。柱越高代表预测概率越高，绿色表示该周有重置。')),
      node('p','detail',rows.length+t(' weeks · Brier ',' 周 · Brier ')+score+t('. Lower scores mean smaller errors. We used these same weeks to choose the model. Missing reports may undercount resets.',
        '。分数越低误差越小。选模型时使用了同一批样本，归档缺失也可能导致少算重置。')),
      node('p','subtle',rows[0].start+' – '+rows.at(-1).start+t(' · Target Mondays, UTC',' · 目标周一，UTC')),table(rows));
    const actions=node('div','actions');
    actions.append(button(t('Backtest CSV','回测 CSV'),()=>download(rows,'replay'),'link'),
      link(t('Model code','模型源码'),'https://github.com/kevinyao0901/tibo-reset-clock/blob/main/lib/weekly.mjs'));
    box.append(actions,credit());
  };
}

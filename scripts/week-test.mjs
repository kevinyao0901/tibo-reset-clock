import {dataset} from './dataset.mjs';
import {weeklyReplay,weeklyScore} from '../lib/weekly.mjs';
const rows=weeklyReplay(dataset,true);
console.log(rows.length,'non-overlapping target weeks',rows[0].start,'to',rows.at(-1).start);
console.table(['p','all','lastEight','interval'].map(k=>({
  model:k==='p'?'weighted':k,overall:weeklyScore(rows,k).toFixed(5),
  throughOctober:weeklyScore(rows.filter(r=>r.start<'2026-10-27'),k).toFixed(5),
  issuedSinceNov:weeklyScore(rows.filter(r=>r.at>='2026-11-02'),k).toFixed(5)
})));

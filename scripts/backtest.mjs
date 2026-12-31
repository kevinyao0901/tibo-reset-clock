import {dataset} from './dataset.mjs';
import {experiment,historyKeys,loss} from '../lib/models.mjs';
const {selected,results}=experiment(dataset);
console.log('Selected history model',selected,'· Direct posts',dataset.posts.count);
for(const {hours,rows,validation,scores} of results){
  console.log(hours+'h ·',validation.n,'validation windows ·',rows.length,'test windows ·',rows.filter(r=>r.y).length,'positive');
  const before=rows.filter(r=>r.at<'2026-12-24');
  const methods=[...historyKeys,'mention','advance'].sort((a,b)=>scores[a]-scores[b]);
  console.table(methods.map(model=>({
    model,validation:validation.scores[model]?.toFixed(5)??'—',test:scores[model].toFixed(5),
    beforeDec24:loss(before,model).toFixed(5)
  })));
  for(const key of ['mention','advance']){
    const matched=rows.filter(r=>r.cues[key]);
    console.log(key,matched.filter(r=>r.y).length,'/',matched.length,'with a reset');
  }
  console.log('Immediate access sensitivity · mentions',scores.instant.toFixed(5),'· previews',scores.instantAdvance.toFixed(5));
}

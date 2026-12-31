import {readFile} from 'node:fs/promises';
import {resetDays} from '../lib/performance.mjs';
import {archiveDay} from '../lib/mirror.mjs';

const read=name=>readFile(new URL('../data/'+name+'.json',import.meta.url),'utf8').then(JSON.parse);
export const [events,history,posts]=await Promise.all(['seed','archive','signals'].map(read));
export const archive=history.entries.map(({id,date})=>archiveDay(id,date)).filter(Boolean);
export const dataset={
  source:history.source,through:new Date(Date.parse(history.updatedAt)-86400000).toISOString().slice(0,10),
  days:resetDays(events,archive),observations:events.filter(e=>e.source==='mirror'&&e.verifiedAt).map(e=>e.verifiedAt).sort(),posts
};

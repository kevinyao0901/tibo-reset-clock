import {cp,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {resetDays} from './lib/performance.mjs';
import {archiveDay} from './lib/mirror.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const dist=path.join(root,'site','dist');
await cp(path.join(root,'public'),dist,{recursive:true});
await cp(path.join(root,'lib'),path.join(dist,'lib'),{recursive:true});
const events=JSON.parse(await readFile(path.join(root,'data','seed.json'),'utf8'));
const history=JSON.parse(await readFile(path.join(root,'data','archive.json'),'utf8'));
const archive=history.entries.map(({id,date})=>archiveDay(id,date)).filter(Boolean);
await writeFile(path.join(dist,'seed.json'),JSON.stringify({archive,
  source:'https://codex-reset.com/',fetchedAt:'2026-12-30T04:12:12.000Z',events
}));
const days=resetDays(events,archive);
await writeFile(path.join(dist,'replay.json'),JSON.stringify({
  source:history.source,through:new Date(Date.parse(history.updatedAt)-86400000).toISOString().slice(0,10),days
}));
console.log('Tibo Reset · site/dist');

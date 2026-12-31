import {cp,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {events,archive,dataset} from './scripts/dataset.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const dist=path.join(root,'site','dist');
await cp(path.join(root,'public'),dist,{recursive:true});
await cp(path.join(root,'lib'),path.join(dist,'lib'),{recursive:true});
await writeFile(path.join(dist,'seed.json'),JSON.stringify({archive,
  source:'https://codex-reset.com/',fetchedAt:'2026-12-30T04:12:12.000Z',events
}));
await writeFile(path.join(dist,'replay.json'),JSON.stringify(dataset));
console.log('Tibo Reset · site/dist');

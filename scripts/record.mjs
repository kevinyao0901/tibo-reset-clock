import {readFile,writeFile} from 'node:fs/promises';
import {MIRROR_URL,MIRROR_SOURCE,readMirror} from '../lib/mirror.mjs';
import {dataset} from './dataset.mjs';
import {appendSnapshot} from '../lib/record.mjs';

const path=process.argv[2];
if(!path)throw new Error('Specify a forecast log path');
let old;
try{old=JSON.parse(await readFile(path,'utf8'))}
catch(e){if(e.code!=='ENOENT')throw e}
const [raw,feed]=await Promise.all([MIRROR_SOURCE+'api/forecast',MIRROR_URL].map(url=>readMirror(url)));
const log=appendSnapshot(old,raw,feed,Date.now(),dataset);
await writeFile(path,JSON.stringify(log,null,2)+'\n');
console.log('Recorded UTC days',log.forecasts.length,'latest',log.forecasts.at(-1).at);

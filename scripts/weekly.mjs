import {readFile,writeFile} from 'node:fs/promises';
import {dataset} from './dataset.mjs';
import {fetchMirror} from '../lib/mirror.mjs';
import {updateWeekly,validWeeklyLog,freshFeed} from '../lib/weekly.mjs';

const path=process.argv[2];
if(!path)throw new Error('Specify a weekly log path');
let previous;
try{previous=JSON.parse(await readFile(path,'utf8'))}
catch(e){if(e.code!=='ENOENT')throw e}
const feed=await fetchMirror(),now=Date.now();
if(!freshFeed(feed,now))throw new Error('Waiting for a current mirror snapshot');
const log=updateWeekly(previous,dataset,feed,now);
if(!validWeeklyLog(log)||!log.forecasts.length)throw new Error('Missing weekly forecast');
if(previous!==log)await writeFile(path,JSON.stringify(log,null,2)+'\n');
console.log('Next UTC week',log.forecasts.at(-1).start,'· forecasts saved',log.forecasts.length);

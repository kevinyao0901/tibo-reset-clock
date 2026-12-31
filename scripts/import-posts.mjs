// Supply downloaded JSON pages of /api/v1/tibo/history (limit 100, offset 0, 100, ...).
// Keep original text out of the published dataset.
import {readFile,writeFile} from 'node:fs/promises';
import {collectPosts} from '../lib/signals.mjs';
const pages=await Promise.all(process.argv.slice(2).map(async path=>JSON.parse(await readFile(path,'utf8'))));
const items=pages.flatMap(page=>page.items);
if(items.length!==pages[0]?.total||new Set(items.map(i=>i.id)).size!==items.length)
  throw new Error('Expected all unique archive records');
const data=collectPosts(items);
await writeFile(new URL('../data/signals.json',import.meta.url),JSON.stringify(data,null,2)+'\n');
console.log('Direct X posts',data.count,'/',data.scanned,'· Signals',data.signals.length);

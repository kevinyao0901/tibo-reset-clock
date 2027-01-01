import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import './build.mjs';

const dir=path.resolve(fileURLToPath(new URL('./site/dist/',import.meta.url)));
const port=Number(process.env.PORT||4173);
const mime={'.mp4':'video/mp4','.jpg':'image/jpeg','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.html':'text/html',
  '.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.json':'application/json',
  '.vtt':'text/vtt; charset=utf-8','.webmanifest':'application/manifest+json','.txt':'text/plain'};
http.createServer(async(req,res)=>{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
  try{
    const url=new URL(req.url,'http://127.0.0.1');
    const file=path.resolve(dir,url.pathname==='/'?'index.html':'.'+url.pathname);
    const type=mime[path.extname(file)];
    if(!file.startsWith(dir+path.sep)||!type){res.writeHead(404);res.end();return}
    const body=await readFile(file);
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'});
    res.end(req.method==='HEAD'?undefined:body);
  }catch{res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('Tibo Reset http://127.0.0.1:'+port+'/'));

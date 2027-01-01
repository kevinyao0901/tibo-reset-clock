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
    const headers={'Content-Type':type,'Cache-Control':'no-cache','Content-Length':body.length};
    if(type==='video/mp4'){
      headers['Accept-Ranges']='bytes';
      const range=req.method==='GET'&&/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
      if(range&&(range[1]||range[2])){
        const start=range[1]?Number(range[1]):Math.max(0,body.length-Number(range[2]));
        const end=range[1]&&range[2]?Math.min(body.length-1,Number(range[2])):body.length-1;
        if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+body.length});res.end();return}
        headers['Content-Length']=end-start+1;
        headers['Content-Range']='bytes '+start+'-'+end+'/'+body.length;
        res.writeHead(206,headers);res.end(body.subarray(start,end+1));return;
      }
    }
    res.writeHead(200,headers);
    res.end(req.method==='HEAD'?undefined:body);
  }catch{res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('Tibo Reset http://127.0.0.1:'+port+'/'));

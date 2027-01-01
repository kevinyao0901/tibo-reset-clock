import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import ffprobe from '@ffprobe-installer/ffprobe';
import jsQR from 'jsqr';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const page=readFileSync('../public/share.html','utf8');
for(const wide of [true,false]){
  const [width,height]=wide?[1920,1080]:[1080,1920];
  const file='../public/tibo-reset'+(wide?'-wide':'')+'.mp4';
  const crop=wide?'scale=960:540,crop=300:300:570:80':'scale=540:960,crop=300:300:120:290';
  const streams=JSON.parse(execFileSync(ffprobe.path,['-v','error','-show_streams','-of','json',file],{windowsHide:true})).streams;
  const [v,a]=streams;
  assert.deepEqual([v.width,v.height,v.codec_name,v.pix_fmt,v.nb_frames],[width,height,'h264','yuv420p','840']);
  assert.equal(a.codec_name,'aac');
  for(const stream of streams)assert(Math.abs(Number(stream.duration)-28)<.05);
  execFileSync(ffmpeg.path,['-loglevel','error','-xerror','-i',file,'-f','null','-'],{windowsHide:true});
  console.log('Full decode OK · 28 s · '+width+' × '+height+' · 840 frames · H.264 / AAC');

  for(const sec of [24.4,25.8,27.8]){
    const bytes=execFileSync(ffmpeg.path,['-loglevel','error','-ss',String(sec),'-i',file,'-frames:v','1','-vf',crop,'-pix_fmt','rgba','-f','rawvideo','pipe:1'],{windowsHide:true});
    const code=jsQR(new Uint8ClampedArray(bytes),300,300);
    assert.equal(code?.data,'https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/share.html');
    assert(page.includes('rel="canonical" href="'+code.data+'"'));
  }
  console.log('The QR code resolves to the public share page in all three half-size samples.');
}

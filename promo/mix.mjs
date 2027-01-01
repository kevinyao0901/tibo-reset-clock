import ffmpeg from '@ffmpeg-installer/ffmpeg';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
import {mkdirSync} from 'node:fs';
const [theme]=process.argv.slice(2);
if(!theme)throw Error('Pass the instrumental WAV as the first argument.');
mkdirSync('.tmp',{recursive:true});
// Preserve the opening clock pulse and the downbeat at the first scene change.
execFileSync(ffmpeg.path,[
  '-y','-loglevel','error','-i',theme,'-map','0:a:0',
  '-af','apad,atrim=0:28,afade=out:st=27.5:d=0.5','-c:a','pcm_s16le','-ar','48000','.tmp/instrumental.wav'
],{windowsHide:true});

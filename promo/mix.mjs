import ffmpeg from '@ffmpeg-installer/ffmpeg';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const [theme,expressive,closing]=process.argv.slice(2);
if(!closing)throw Error('Pass the music bed, Mandarin anime-style take and closing take as WAV paths');
const filter=[
  "[0:a]volume='if(lt(t,0.15),0.36,if(lt(t,26.15),0.24,0.52))':eval=frame:precision=float[music]",
  '[1:a]atrim=0:21.93,afade=out:st=21.8:d=0.1,volume=5dB,apad[v1]',
  '[2:a]asplit=2[a][b]',
  '[a]atrim=22.88:24.11,asetpts=PTS-STARTPTS,volume=10dB,afade=in:st=0:d=0.02,afade=out:st=1.16:d=0.06,adelay=22250|22250,apad[v2]',
  '[b]atrim=24.20:26.30,asetpts=PTS-STARTPTS,afade=in:st=0:d=0.04,afade=out:st=2:d=0.09,volume=10dB,adelay=24380|24380,apad[v3]',
  '[music][v1][v2][v3]amix=inputs=4:duration=first:dropout_transition=0,volume=4,alimiter=limit=0.91:attack=3:release=70:level=0,afade=out:st=27.6:d=0.35[final]'
].join(';');
execFileSync(ffmpeg.path,['-y','-loglevel','error','-i',theme,'-i',expressive,'-i',closing,'-filter_complex',filter,'-map','[final]','-c:a','pcm_s16le','-ar','48000','.tmp/mix.wav'],{windowsHide:true});

import {t} from './language.js';
const button = document.getElementById('copy');
const field = document.getElementById('link');
const label = button.querySelector('span');
const shareLink = new URL(document.querySelector('link[rel="canonical"]').href);
shareLink.searchParams.set('lang',t('en','zh'));
let reset;
button.hidden = false;
button.addEventListener('click', async () => {
  const url=shareLink.href;
  clearTimeout(reset);
  try {
    await navigator.clipboard.writeText(url);
    field.hidden = true;
    label.textContent = t("Copied",'已复制');
  } catch {
    field.value = url;
    field.hidden = false;
    field.focus();
    field.select();
    label.textContent = t("Copy manually",'请手动复制');
  }
  reset = setTimeout(() => { label.textContent = t("Copy link",'复制链接'); }, 2500);
});
const video=document.querySelector('video');
const main=document.querySelector('main');
const download=document.querySelector('.download');
const formats=document.querySelector('.formats');
const selectors=[...formats.querySelectorAll('button')];
function setCut(format,manual=false){
  const wide=format==='wide';
  const file=wide?'/tibo-reset-wide.mp4':'/tibo-reset.mp4';
  const position=video.ended?0:video.currentTime;
  const resume=!video.paused&&!video.ended;
  main.classList.toggle('wide',wide);
  download.href=file;
  download.download=wide?'Tibo-Reset-16x9.mp4':'Tibo-Reset-9x16.mp4';
  for(const el of selectors)el.setAttribute('aria-pressed',String(el.dataset.format===format));
  if(manual){
    const url=new URL(location.href);
    url.searchParams.set('format',format);
    history.replaceState(null,'',url);
    shareLink.searchParams.set('format',format);
    field.hidden=true;
  }
  if(video.getAttribute('src')===file)return;
  video.poster=wide?'/tibo-cover-wide.jpg':'/tibo-cover.jpg';
  video.preload='metadata';
  video.src=file;
  if(position)video.currentTime=position;
  if(resume)video.play().catch(()=>{video.controls=true});
}
const requested=new URL(location.href).searchParams.get('format');
if(['wide','tall'].includes(requested)){
  shareLink.searchParams.set('format',requested);
  setCut(requested);
}else setCut(matchMedia('(max-width: 760px) and (orientation: portrait)').matches?'tall':'wide');
for(const el of selectors)el.onclick=()=>setCut(el.dataset.format,true);
formats.hidden=false;
const scenes=[...document.querySelectorAll('[data-time]')];
for(const scene of scenes)scene.onclick=()=>{
  video.currentTime=Number(scene.dataset.time);
  video.play().catch(()=>{video.controls=true});
  if(video.getBoundingClientRect().top<0)video.scrollIntoView({block:'center',behavior:'instant'});
};
video.addEventListener('timeupdate',()=>{
  for(const [i,scene] of scenes.entries()){
    const active=video.currentTime>=Number(scene.dataset.time)&&video.currentTime<Number(scenes[i+1]?.dataset.time??24);
    if(active)scene.setAttribute('aria-current','true');else scene.removeAttribute('aria-current');
  }
});

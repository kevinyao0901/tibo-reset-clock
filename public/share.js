import {t} from './language.js';
const button = document.getElementById('copy');
const field = document.getElementById('link');
const label = button.querySelector('span');
const url = document.querySelector('link[rel="canonical"]').href+t('','?lang=zh');
let reset;
button.hidden = false;
button.addEventListener('click', async () => {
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

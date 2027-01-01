// Translate only this app's blob downloads into an Android document picker.
if(window.TiboFiles){
  document.addEventListener('click',async event=>{
    const a=event.target.closest('a[download]');
    if(!a||!a.href.startsWith('blob:'+location.origin+'/'))return;
    event.preventDefault();
    try{
      const blob=await fetch(a.href).then(r=>r.blob());
      const reader=new FileReader();
      reader.onload=()=>window.TiboFiles.save(a.download,reader.result.split(',')[1]);
      reader.readAsDataURL(blob);
    }catch{
      const label=document.documentElement.lang==='en'?'Unable to save file':'无法保存文件';
      const parent=document.querySelector('dialog[open] #content')||document.body;
      const message=document.createElement('p');message.textContent=label;
      parent.append(message);
    }
  },true);
}
// Exit codes for a clean-profile Windows installation check. No personal data leaves the app.
if(location.search==='?check=1'&&window.chrome?.webview){
  const inspect=()=>{
    const state=document.querySelector('#sync')?.classList;
    const localReady=document.querySelector('#list .row')&&document.querySelector('#grid .day')&&document.querySelector('#weekResult strong');
    if(!localReady)return;
    if(state.contains('live')&&document.querySelector('#odds .dial strong'))window.chrome.webview.postMessage('live');
    else if(state.contains('offline'))window.chrome.webview.postMessage('offline');
    else if(state.contains('error')||state.contains('limit')||state.contains('stale'))window.chrome.webview.postMessage('error');
  };
  setInterval(inspect,500);
}

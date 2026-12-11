const events=[];
export function note(label,state,detail=''){
 events.unshift({label,state,detail,time:new Date().toLocaleTimeString()}); if(events.length>12)events.pop();
 const panel=document.querySelector('#proof-list');if(!panel)return;
 panel.replaceChildren(...events.map(e=>{const li=document.createElement('li');li.textContent=`${e.time} · ${e.label} — ${e.state}${e.detail?' · '+e.detail:''}`;return li;}));
}
export function peerTiming(url){
 const prefix=url.slice(0,url.lastIndexOf('/')+1);
 return performance.getEntriesByType('resource').filter(x=>x.name.startsWith(prefix)).length;
}

import {installMeter} from '../vendor/byok-meter.js';
export function mountMeter(engineFor,scope){
 const priceHome='https://openrouter.ai/api/v1';
 let catalog, pending;
 async function price(model,root){
  if(root!==priceHome)return null;
  if(model==='openrouter/free'||model.endsWith(':free'))return {input:0,output:0};
  if(!catalog){pending??=fetch(priceHome+'/models',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(5000)}).then(r=>{if(!r.ok)throw Error('Pricing unavailable');return r.json();}).then(j=>new Map(j.data.map(x=>[x.id,x.pricing]))).catch(()=>null);catalog=await pending;if(!catalog){pending=null;return null;}}
  const p=catalog.get(model);if(!p?.prompt||!p.completion||Number(p.request??0)>0)return null;
  return {input:Number(p.prompt),output:Number(p.completion)};
 }
 const read=document.querySelector('#meter-read'), detail=document.querySelector('#meter-detail'), cap=document.querySelector('#meter-cap');
 const met=installMeter({router:()=>engineFor()?.userRouter?.baseUrl??priceHome,price,scope,onUpdate:s=>{read.textContent=`${s.tokens} reported + ${s.estimated} estimated tokens · $${s.spent.toFixed(3)} used · $${s.held.toFixed(3)} held`;detail.textContent=s.last+(s.lines.length?` · Last: ${s.lines.at(-1).label}, ${s.lines.at(-1).tokens} tokens`:'');}});
 cap.oninput=()=>{if(cap.checkValidity()&&Number.isFinite(cap.valueAsNumber))met.setCap(cap.valueAsNumber);};return met;
}

import {App} from './app.js';
import {boot} from './runtime/index.js';
import {guardRequest} from './js/egress-guard.js';
import {note,peerTiming} from './js/proof.js';
import {mountMeter} from './js/meter-loader.js';
import deployment from './deployment.json' with {type:'json'};
const $=s=>document.querySelector(s), siteBase=new URL('./',import.meta.url).href;
const el=(tag,text)=>{const x=document.createElement(tag);if(text)x.textContent=text;return x;};
const peers=Object.entries(deployment.peers).map(([url,label])=>({url,label,name:url.split('/').at(-1),host:new URL(url).host}));
const lookupName=name=>peers.find(x=>x.name===name);
let engine, active='Assistant';
mountMeter(()=>engine,()=>active);
function review(title,detail,exact,ok,no){
 return new Promise(resolve=>{
  const previous=document.activeElement, d=el('dialog');d.className='paper';d.style.width='min(520px, calc(100% - 24px))';
  const h=el('h2',title);h.id='review-title';h.tabIndex=-1;d.setAttribute('aria-labelledby',h.id);
  const code=el('pre',exact);code.className='caution';const yes=el('button',ok), cancel=el('button',no);cancel.className='plain';
  const actions=el('div');actions.className='row';actions.append(yes,cancel);d.append(h,el('p',detail),code,actions);
  yes.onclick=()=>d.close('allow');cancel.onclick=()=>d.close('decline');d.onclose=()=>{const answer=d.returnValue==='allow';d.remove();previous?.focus();resolve(answer);};
  document.body.append(d);d.showModal();h.focus();
 });
}
function validate(peer,req){return guardRequest(peer?.name,req,App.page.privateValues(),['2017 Toyota Prius']);}
async function consent(peer,req,demo=false){
 const result=validate(peer,req);
 if(!result.ok){note(peer?.label??'Unknown destination','Blocked',result.reason);$('#peer-status').textContent=result.reason;return 'decline';}
 const allow=await review(`Contact ${peer.label}?`,demo?'No-key lookup. Only public files and a read action will be used.':'The peer network runs here in your browser using the selected model provider, not on the peer’s server.',`${new URL(peer.url).origin}\n${peer.url}\n\n${result.request}`,'Allow once','Decline');
 note(peer.label,allow?'Allowed once':'Declined',allow?result.request:'Nothing sent');return allow?'allow':'decline';
}
function guardRemote(rawResolve){
 return (ref,chain,parent,manifest,sourceBase=engine.top.base)=>{
  const absolute=new URL(ref,sourceBase.endsWith('/')?sourceBase:sourceBase+'/').href;
  const peer=peers.find(x=>x.url===absolute);
  if(!peer||sourceBase.replace(/\/$/,'')!==engine.top.base.replace(/\/$/,''))throw Error('Network not on the exact peer allowlist.');
  return {async invoke(request,options){
   const text=request?.user_message?.text;
   if(new URL(peer.url).origin===new URL(siteBase).origin){
    const start=Date.now();let answer;try{answer=await consent(peer,text);}finally{if(Number.isFinite(options?.composition?.deadline))options.composition.deadline+=Date.now()-start;}
    if(answer!=='allow')return {text:'Peer request blocked or declined. Nothing was sent.'};
   }else if(!validate(peer,text).ok)throw Error('Peer request no longer meets public lookup policy.');
   const s=await rawResolve(absolute,chain,parent,manifest,sourceBase);const before=active;active=peer.label;
   try{const result=await s.invoke({user_message:{type:request.user_message.type,text},sly_data:{},chat_filter:{chat_filter_type:'MINIMAL'}},options);note(peer.label,'Named network returned',`${peerTiming(peer.url)} browser resources observed; no private context passed`);return result;}
   catch(e){note(peer.label,'Network execution failed');throw e;}
   finally{active=before;}
  }};
 };
}
async function preview(rawResolve, name, request){
 const peer=lookupName(name);$('#peer-result').replaceChildren();
 if(await consent(peer,request,true)!=='allow'){if(validate(peer,request).ok)$('#peer-status').textContent='Declined. No peer request was made.';return;}
 $('#peer-status').textContent='Loading approved public capabilities…';
 try{
  const session=await rawResolve(peer.url,[],undefined,engine.top.manifest,engine.top.base);
  const scope={base:session.base,network:session.network.name};
  const entry=engine.actions.catalog(scope).find(a=>a.effect==='read'&&a.name===(name==='mile_cost_desk'?'get_gas_price':'typical_block'));
  if(!entry)throw Error('Expected public read not found.');
  const args=name==='mile_cost_desk'?{region:'Midwest'}:{shift:'AM'};
  const plan=engine.actions.prepare({kind:'action',action:entry.ref,arguments:args});
  const receipts=await engine.actions.execute(plan,items=>items.length===1&&items[0].effect==='read'&&items[0].origin===new URL(peer.url).origin,crypto.randomUUID());
  const receipt=receipts?.[0], r=receipt?.result;
  if(receipt?.status!=='succeeded'||!r||r.ok===false)throw Error(receipt?.error??r?.reason??'Public read unavailable.');
  $('#peer-status').textContent=`${peer.label} · ${name} validated · no model used`;
  if(name==='mile_cost_desk')$('#peer-result').textContent=`${r.region} regular fuel: $${r.usdPerGallon.toFixed(3)}/gal · week of ${r.observed}.`;
  else{
   $('#peer-result').append(document.createTextNode(`${r.label} AM · ${r.routeMiles.p50} mi median · ${r.overrunMinutes} min overrun · ${r.reportCount} reports · ${r.sample?'illustrative sample, not measured':'publisher observations'}. `));
   const apply=el('button','Use as route estimate');apply.className='plain';apply.type='button';apply.onclick=()=>{const form=$('#offer');form.routeMiles.value=r.routeMiles.p50;form.overrunMinutes.value=r.overrunMinutes;form.station.value=r.label+(r.sample?' · Sample':'');form.dispatchEvent(new Event('input'));$('#main').scrollIntoView();};$('#peer-result').append(apply);
  }
  note(peer.label,'Public read succeeded',`${peerTiming(peer.url)} browser resources observed · no model or private payload`);
 }catch(e){$('#peer-status').textContent=`Peer unavailable: ${e.message}`;note(peer.label,'Unavailable');}
}
function wireBtn(id,task){const b=$(id);b.onclick=async()=>{b.disabled=true;try{await task();}finally{b.disabled=false;}};}
try{
 const booted=await boot('#agent-app',{originUrl:siteBase,sandboxWorkerUrl:new URL('runtime/sandbox-worker.js',siteBase).href});engine=booted.engine;
 const rawResolve=engine.resolveRemote.bind(engine);
 engine.resolveRemote=guardRemote(rawResolve);
 engine.onLinkRequired=async()=>null;
 engine.onConsent=info=>{const peer=peers.find(x=>x.label===info.peerLabel&&x.host===info.peerOrigin);return consent(peer,info.requestText);};
 const run=engine.runTurn.bind(engine);engine.runTurn=(text,opts={})=>run(text,{...opts,slyData:{...opts.slyData,driver_private_values:App.page.privateValues()}});
 engine.onActionConfirm=async items=>{
  if(items.length!==1)return false;const item=items[0], args=item.arguments??{};
  if(item.origin!==location.origin)return false;
  if(args.expectedVersion!==App.page.state().version)throw Error('The desk changed since review. Read current state first.');
  if(['delete_ledger_entries','clear_all_data'].includes(item.action)){
   const check=App.page.checkDelete(args);if(!check.ok)throw Error(check.reason);
  }
  return review('Apply this change?',`${item.action.replaceAll('_',' ')} on ${item.origin}. The assistant cannot commit this without you.`,JSON.stringify(args,null,2),'Apply change','Keep as is');
 };
 $('#assistant-status').textContent=engine.byokKey?'Assistant ready with your saved model setup.':'No model key is configured. The desk and public lookups still work.';
 wireBtn('#peer-cost',()=>preview(rawResolve,'mile_cost_desk','Fuel price: Midwest'));
 wireBtn('#peer-station',()=>preview(rawResolve,'station_desk','Typical block: AM'));
 wireBtn('#peer-block',()=>consent(lookupName('mile_cost_desk'),`Fuel price: Midwest $${$('#plan').target.value}`,true));
}catch(e){$('#assistant-status').textContent='Assistant unavailable. Calculator, planner and ledger still work.';console.error(e);for(const id of ['#peer-cost','#peer-station','#peer-block'])$(id).disabled=true;}

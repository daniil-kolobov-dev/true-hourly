import {AgentNetwork, validateNetwork, filterSlyData} from './runtime/kernel.js';
import {Engine, selectPeerRouter} from './runtime/engine.js';
import {RemoteRegistry} from './runtime/remote.js';
import {consumeRemoteBudget} from './runtime/runner.js';
import {publicAction} from './js/action-defs.js';
const read=async name=>{const r=await fetch(new URL(name,import.meta.url),{credentials:'omit',redirect:'error'});if(!r.ok)throw Error(`HTTP ${r.status} loading ${name}`);return r.json();};
const check=(b,text)=>{if(!b)throw Error(text);};
const checks=[
 ['Validate published graph',async()=>{const m=await read('agent-manifest.json'),entry=m.networks[0], net=new AgentNetwork(await read(entry.hocon),entry.name),v=validateNetwork(net);check(!v.errors.length&&net.specMap.size===3,'Graph invalid');return `${net.specMap.size} agents · ${v.externals.length} peer references.`;}],
 ['Run a grounded local action',()=>{const result=publicAction.execute({pay:72,hours:3,routeMiles:65,commuteMiles:10,commuteMinutes:18,overrunMinutes:15,irsCents:76});check(result.ok!==false,'Invalid calculator response');return `Fixture offer result: $${result.hourly.toFixed(2)}/h after vehicle cost; no model.`;}],
 ['Review a peer before contact',()=> 'Use the public lookup on the driver’s desk. The deployed projects share an origin; this does not demonstrate cross-origin isolation.'],
 ['Check caller router inheritance',()=>{const r=selectPeerRouter({baseUrl:'https://router.example/v1',mock:false,publisherFunded:false,apiKey:'fixture-only'});check(r.baseUrl==='https://router.example/v1'&&!('apiKey' in r),'Router metadata leak');return 'Fixture: uses caller router metadata and no key property; real inference not attempted.';}],
 ['Drop private context',()=>{const data=filterSlyData({floor_per_hour:37.5,ledger:[{pay:42}]},[]);check(Object.keys(data).length===0,'Private fields survived');return 'Fixture: zero private fields passed by the default filter.';}],
 ['Reject malformed network and composition cycle',async()=>{const f=await read('fixtures/invalid.network.json'),v=validateNetwork(new AgentNetwork(f,'invalid'));check(v.errors.length>0,'Malformed fixture was not rejected');const rr=new RemoteRegistry(),a=await read('fixtures/cycle_a.json'),b=await read('fixtures/cycle_b.json');try{rr.checkCycle(a.path.map(name=>rr.cacheKey(location.origin,name)),location.origin,b.path.at(-1));}catch(e){check(e.code==='COMPOSITION_CYCLE',e.message);return `Rejected invalid network. ${e.message}`;}throw Error('Cycle was accepted');}],
 ['Reject over-budget and denied origins',async()=>{const lim=consumeRemoteBudget({deadline:Date.now()+5000,remoteCalls:4,maxRemoteCalls:4,peerCalls:new Map(),maxCallsPerPeer:1},'fixture');check(lim,'Accepted above budget');const e=new Engine({originUrl:new URL('./',import.meta.url).href});const man=await read('agent-manifest.json');try{e._assertAllowedPeer('https://denied.example',man);}catch(err){return `Blocked locally: ${lim}; ${err.message}`;}throw Error('Denied origin was accepted');}],
];
const checksRoot=document.querySelector('#checks');
for(const [label,run] of checks){const section=document.createElement('article'), b=document.createElement('button'), out=document.createElement('p');b.type='button';b.textContent=label;out.setAttribute('role','status');b.onclick=async()=>{b.disabled=true;try{out.textContent=await run();}catch(e){out.textContent=`Check failed: ${e.message}`;}finally{b.disabled=false;}};section.append(b,out);checksRoot.append(section);}

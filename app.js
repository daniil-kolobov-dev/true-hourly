import {makeStore} from './js/store.js';
import {number,money,costPerMile,trueHourly,mileageRate} from './js/calc.js';
import {plan} from './js/planner.js';
import {today,validDay,period,totals,csv} from './js/ledger.js';
import data from './data/defaults.json' with {type:'json'};
const $=s=>document.querySelector(s), browser=typeof document!=='undefined';
let storage;try{if(browser)storage=localStorage;}catch{}
const store=makeStore(storage), latest=data.irs.rates.at(-1);
const dollars=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}), usd=n=>dollars.format(n);
const elem=(tag,text,cl)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cl)el.className=cl;return el;};
const dayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const id=()=>globalThis.crypto.randomUUID().slice(0,12);
const fail=reason=>({ok:false,reason});
const wrap=fn=>{try{return fn();}catch(e){return fail(e.message);}};
const string=(s,n=45)=>String(s??'').trim().slice(0,n);
const date=(s)=>{if(!validDay(s))throw new RangeError('Use a valid date.');return s;};
const time=s=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s??''))throw new RangeError('Use a valid shift start.');return s;};
const seed=()=>({mode:'irs',floor:15,irsCents:latest.centsPerMile,irsOverride:false,mpg:data.referenceVehicle.mpg,gasPrice:data.gasoline.regions.Midwest,maintenance:0,depreciation:0,taxPercent:data.irs.tax.taxPercent,taxablePercent:data.irs.tax.taxablePercent});
const configFor=(day,c=store.read().cost??seed())=>({...c,irsCents:c.irsOverride?c.irsCents:(mileageRate(data.irs.rates,day)??latest).centsPerMile});
const normalizedOffer=o=>({pay:number(o.pay,'offered pay',0,10000),hours:number(o.hours,'scheduled hours',.02,24),routeMiles:number(o.routeMiles,'route miles',0,1500),commuteMiles:number(o.commuteMiles??0,'commute miles',0,500),commuteMinutes:number(o.commuteMinutes??0,'commute minutes',0,600),overrunMinutes:number(o.overrunMinutes??0,'overrun minutes',0,600),date:date(o.date),time:time(o.time),station:string(o.station)});
const results=()=>store.read().offers.map(o=>({...o,...trueHourly(o,configFor(o.date))})).sort((a,b)=>b.hourly-a.hourly||b.net-a.net);
function status(result){if(browser&&result.ok){renderLists();refresh();}return result;}
const selectedPeriod=()=>store.read().periodDate??today();
export const App={page:{
 state(){const s=store.read();const d=today();return {version:s.version,date:d,weekday:dayNames[new Date(d+'T12:00Z').getUTCDay()],offerCount:s.offers.length,offers:s.offers.map(({id,date,time,station})=>({id,date,time,station})),vehicleCostMode:(s.cost??seed()).mode,floorSet:(s.cost??seed()).floor>0,ledgerCount:s.ledger.length};},
 computeOffer({offerId}){return wrap(()=>results().find(x=>x.id===offerId)??fail('Choose a saved offer ID.'));},
 computeDraft(args){return wrap(()=>{const o=normalizedOffer(args);return trueHourly(o,configFor(o.date));});},
 compareOffers(){return {offers:results()};},
 planWeek({target,blockedDays=[],weekOf=selectedPeriod()}){return wrap(()=>{if(!Array.isArray(blockedDays)||blockedDays.some(x=>!Number.isInteger(x)||x<0||x>6))return fail('Use weekday numbers 0–6.');const range=period(weekOf,'week');return {...plan(results(),target,blockedDays,range),range};});},
 ledgerSummary({mode='week',refDate=today()}={}){return wrap(()=>{const range=period(refDate,mode);return {range,...totals(store.read().ledger,range)};});},
 addOffer(args){return wrap(()=>{const o=normalizedOffer(args);const ref=id();const r=status(store.change(s=>{if(s.offers.length>=100)throw Error('At most 100 saved shifts.');s.offers.push({...o,id:ref});},args.expectedVersion));return r.ok?{...r,id:ref}:r;});},
 updateOffer(args){return wrap(()=>{const o=normalizedOffer(args);return status(store.change(s=>{const i=s.offers.findIndex(x=>x.id===args.offerId);if(i<0)throw Error('Offer not found.');s.offers[i]={...o,id:args.offerId};},args.expectedVersion));});},
 removeOffer(offerId){return status(store.change(s=>{s.offers=s.offers.filter(o=>o.id!==offerId);}));},
 setVehicleCosts(args){return wrap(()=>{const {expectedVersion,...c}=args;const cfg={...seed(),...(store.read().cost??{}),...c};delete cfg.expectedVersion;costPerMile(cfg);number(cfg.floor,'hourly floor',0,10000);number(cfg.irsCents,'mileage rate',0,400);number(cfg.taxPercent,'SE rate',0,100);number(cfg.taxablePercent,'taxable share',0,100);return status(store.change(s=>{s.cost=cfg;},expectedVersion));});},
 setFloor({floor,expectedVersion}){return this.setVehicleCosts({floor,expectedVersion});},
 logBlock(args){return wrap(()=>{const {pay,routeMiles,miles,minutes}=args;const d=date(args.date);number(pay,'pay',0,10000);number(routeMiles,'route miles',0,1500);number(miles,'total miles',routeMiles,2500);number(minutes,'total minutes',1,2640);const ref=id();const row={id:ref,date:d,pay,routeMiles,miles,minutes,station:string(args.station),net:money(pay-money(miles*costPerMile(configFor(d))))};const r=status(store.change(s=>{if(s.ledger.length>=2000)throw Error('Ledger full. Export before clearing entries.');s.ledger.push(row);},args.expectedVersion));return r.ok?{...r,id:ref}:r;});},
 checkDelete({ids,expectedVersion}={}){const s=store.read();if(s.version!==expectedVersion)return fail('Data changed since review. Refresh the current version.');if(ids!==undefined&&(!ids.length||new Set(ids).size!==ids.length||ids.some(x=>!s.ledger.some(r=>r.id===x))))return fail('Select valid ledger entry IDs.');return {ok:true,offers:s.offers.length,ledger:ids?.length??s.ledger.length,version:s.version};},
 deleteLedger(args){const valid=this.checkDelete(args);if(!valid.ok)return valid;return status(store.change(s=>{s.ledger=s.ledger.filter(r=>!args.ids.includes(r.id));},args.expectedVersion));},
 clearAll(args){const valid=this.checkDelete(args);if(!valid.ok)return valid;return status(store.change(s=>Object.assign(s,{offers:[],ledger:[],cost:null,target:null,periodDate:null,blocked:[]}),args.expectedVersion));},
 privateValues(){const s=store.read();const form=browser?$('#offer'):null;return [s.cost?.floor,s.target,...(form?[form.commuteMiles.valueAsNumber,$('#cost').floor.valueAsNumber,$('#plan').target.valueAsNumber]:[]),...s.ledger.flatMap(r=>[r.pay,r.net,r.miles,r.routeMiles]),...s.offers.map(r=>r.commuteMiles)];},
}};
const formFields=form=>Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,form.elements[k]?.type==='number' ? form.elements[k].valueAsNumber:v]));
let editing, initialIrs, dataReady=false;
function readCost(){const c=formFields($('#cost'));return {...c,irsOverride:c.irsCents!==initialIrs || Boolean(store.read().cost?.irsOverride)};}
function writeForm(form,entries){for(const [k,v] of Object.entries(entries))if(form.elements[k]?.tagName)form.elements[k].value=v;}
function show(sc){$('#feedback').textContent=sc;}
function initializeCost(day=$('#offer').date.value){const c=configFor(day);initialIrs=c.irsCents;writeForm($('#cost'),c);}
function refresh(){
 if(!dataReady)return;
 const cost=readCost(), o=formFields($('#offer'));
 for(const l of document.querySelectorAll('[data-mode]'))l.hidden=l.dataset.mode!==cost.mode;
 try{const r=trueHourly(o,cost);const cells={hourly:usd(r.hourly),vehicle:usd(r.vehicle),minutes:`${r.minutes} min`,miles:`${r.miles.toFixed(1)} mi`,net:usd(r.net),tax:usd(r.tax)};for(const [k,v] of Object.entries(cells))$('#'+k).textContent=v;
 const verdict=$('#verdict');verdict.dataset.status=r.verdict;verdict.textContent={above:'Meets your floor',near:'Close to floor',below:'Below your floor'}[r.verdict];
 $('#mode-note').textContent=cost.mode==='irs'?`${cost.irsCents}¢ per mile · ${cost.irsOverride?'your override':mileageRate(data.irs.rates,o.date)?'2026 standard mileage proxy':'2026 reference; choose your own rate for other years'}`:`Fuel + wear: ${(r.perMile*100).toFixed(1)}¢ per mile`;
 }catch{for(const k of ['hourly','vehicle','minutes','miles','net','tax'])$('#'+k).textContent='—';$('#verdict').textContent='Check inputs';delete $('#verdict').dataset.status;$('#mode-note').textContent='Enter valid values to estimate the shift.';}
}
function smallButton(title,onclick){const b=elem('button',title,'plain');b.type='button';b.onclick=onclick;return b;}
function resetEdit(){editing=null;$('#save-offer').textContent='Save to compare';$('#cancel-edit').hidden=true;}
function renderLists(){
 const l=$('#offer-list'), rows=results();l.replaceChildren();if(!rows.length)l.append(elem('p','No saved offers. Save this block or load sample shifts.'));
 for(const o of rows){const box=elem('article'), info=elem('div'), actions=elem('div',undefined,'row');info.append(elem('strong',`${usd(o.hourly)}/h · ${o.station||'Unnamed station'}`),elem('p',`${o.date} ${o.time} · ${usd(o.net)} after vehicle cost · ${o.minutes} min`));actions.append(smallButton('Edit',()=>{editing=o.id;writeForm($('#offer'),o);initializeCost();refresh();$('#save-offer').textContent='Save edit';$('#cancel-edit').hidden=false;$('#offer').pay.focus();}),smallButton('Remove',()=>App.page.removeOffer(o.id)));box.append(info,actions);l.append(box);}
 const log=$('#log-list'), summary=$('#log-summary');log.replaceChildren();summary.replaceChildren();
 for(const mode of ['week','quarter']){const t=App.page.ledgerSummary({mode,refDate:$('#log').date.value||today()});if(t.ok!==false)summary.append(elem('p',`${mode==='week'?'Week':'Quarter'} · ${t.count} blocks · ${t.miles} mi · ${usd(t.net)} before tax reserve`));}
 for(const r of store.read().ledger.slice(-10).reverse()){const box=elem('article');box.append(elem('span',`${r.date} · ${r.miles} mi · ${r.minutes} min · ${usd(r.pay)}`),smallButton('Delete',()=>{const expectedVersion=store.read().version;if(confirm(`Delete the ${r.date} ledger entry from this browser?`)){const x=App.page.deleteLedger({ids:[r.id],expectedVersion});show(x.ok?'Entry deleted.':x.reason);}}));log.append(box);}
}
function wire(){
 const offer=$('#offer'),cost=$('#cost'),planner=$('#plan'),log=$('#log'), s=store.read();
 offer.date.value=log.date.value=today();planner.date.value=s.periodDate??today();if(s.target!==null)planner.target.value=s.target;
 for(const [offset,n] of ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].entries()){const i=(offset+1)%7,l=elem('label'),input=elem('input');input.name='blocked';input.type='checkbox';input.value=i;input.checked=s.blocked.includes(i);l.append(input,n);$('#days').append(l);}
 const source=(label,url)=>{const a=elem('a',label);a.href=url;const li=elem('li');li.append(a);$('#sources').append(li);};
 for(const r of data.irs.rates) source(`IRS ${r.from} through ${r.to}: ${r.centsPerMile}¢ per mile`,r.source);
 source(`EPA combined baseline: ${data.referenceVehicle.year} reference hybrid, ${data.referenceVehicle.mpg} mpg · retrieved ${data.referenceVehicle.retrievedAt}`,data.referenceVehicle.source);
 source(`EIA regular fuel · Midwest · week of ${data.gasoline.observed}`,data.gasoline.source);source('IRS self-employment tax assumptions',data.irs.tax.source);
 initializeCost();dataReady=true;refresh();renderLists();
 cost.addEventListener('input',refresh);offer.addEventListener('input',e=>{if(e.target===offer.date&&!readCost().irsOverride){const r=configFor(offer.date.value);cost.irsCents.value=initialIrs=r.irsCents;}refresh();});log.date.onchange=renderLists;
 cost.onsubmit=e=>{e.preventDefault();const r=App.page.setVehicleCosts(readCost());show(r.ok?(r.persisted?'Cost settings saved on this device.':'Cost settings kept in this tab only.'):r.reason);};
 offer.onsubmit=e=>{e.preventDefault();const args=formFields(offer),costResult=App.page.setVehicleCosts(readCost());if(!costResult.ok)return show(costResult.reason);const r=editing?App.page.updateOffer({...args,offerId:editing}):App.page.addOffer(args);if(r.ok)resetEdit();show(r.ok?'Saved to compare.':r.reason);};
 $('#cancel-edit').onclick=resetEdit;
 log.onsubmit=e=>{e.preventDefault();const r=App.page.logBlock(formFields(log));if(r.ok){log.reset();log.date.value=today();renderLists();}show(r.ok?'Block logged.':r.reason);};
 planner.onsubmit=e=>{e.preventDefault();const goal=planner.target.valueAsNumber, weekOf=planner.date.value, blockedDays=[...new FormData(planner).getAll('blocked')].map(Number);const r=App.page.planWeek({target:goal,blockedDays,weekOf});if(r.ok!==false)store.change(s=>Object.assign(s,{target:goal,periodDate:weekOf,blocked:blockedDays}));const names=results().filter(o=>r.ids?.includes(o.id)).map(o=>o.station||o.date).join(', ');$('#plan-result').textContent=r.ok===false?r.reason:`${r.met?'Goal met':'Goal not reached'} · ${usd(r.net)} in ${r.minutes} total minutes.${names?' Pick: '+names+'.':''}`;};
 $('#csv').onclick=()=>{const a=elem('a');a.href=URL.createObjectURL(new Blob([csv(store.read().ledger)],{type:'text/csv'}));a.download='true-hourly-mileage.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);};
 $('#delete-all').onclick=()=>{const expectedVersion=store.read().version;if(confirm('Clear all saved offers, settings and ledger entries from this browser? Export first if you need a copy.')){const r=App.page.clearAll({expectedVersion});initializeCost();refresh();show(r.ok?'Local desk data cleared.':r.reason);}};
 $('#sample').onclick=()=>{const first=period(planner.date.value,'week')[0], set=new Set(store.read().offers.map(o=>o.station));for(const [i,name,pay,hours,miles] of [[0,'Sample · Creek',110,2,26],[1,'Sample · North',85,2.5,34],[2,'Sample · Harbor',125,3,48]]){if(set.has(name))continue;const date=new Date(first+'T12:00Z');date.setUTCDate(date.getUTCDate()+i);App.page.addOffer({station:name,date:date.toISOString().slice(0,10),time:'09:00',pay,hours,routeMiles:miles,commuteMiles:4,commuteMinutes:8,overrunMinutes:10});}resetEdit();show('Three clearly labelled sample shifts are available to compare.');};
}
if(browser&&$('#offer'))wire();

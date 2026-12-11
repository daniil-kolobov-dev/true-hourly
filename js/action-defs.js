import {trueHourly} from './calc.js';
const s={type:'string',maxLength:45}, d={type:'string',format:'date'}, version={type:'integer',minimum:0}, n=(max,min=0)=>({type:'number',minimum:min,maximum:max});
const schema=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const offer={pay:n(10000),hours:n(24,.02),routeMiles:n(1500),commuteMiles:n(500),commuteMinutes:n(600),overrunMinutes:n(600),date:d,time:{type:'string',minLength:5,maxLength:5,description:'24-hour local time HH:MM.'},station:s};
const required=['pay','hours','routeMiles','date','time'];
const config={mode:{type:'string',enum:['actual','irs']},irsCents:n(400),mpg:n(300,1),gasPrice:n(30),maintenance:n(400),depreciation:n(400),floor:n(10000),taxPercent:n(100),taxablePercent:n(100)};
export const publicAction={name:'compute_true_hourly',description:'Compute an anonymous offer from explicit mileage-rate and shift inputs. No saved data.',effect:'read',inputSchema:schema({pay:offer.pay,hours:offer.hours,routeMiles:offer.routeMiles,commuteMiles:offer.commuteMiles,commuteMinutes:offer.commuteMinutes,overrunMinutes:offer.overrunMinutes,irsCents:config.irsCents},['pay','hours','routeMiles','irsCents']),execute:({irsCents,...arg})=>{
 try{return trueHourly(arg,{mode:'irs',irsCents});}catch(e){return {ok:false,reason:e.message};}
}};
export function localDefs(page){
 const read=(name,description,inputSchema,method)=>({name,description,inputSchema,effect:'read',execute:args=>page[method](args)});
 const review=(name,description,inputSchema,method)=>({...read(name,description,inputSchema,method),effect:'irreversible'});
 return [publicAction,
  read('get_state','Read saved shift IDs, date, weekday and settings status. Get expectedVersion from version.',schema({}),'state'),
  read('compute_offer','Use saved shift ID to compute hourly and vehicle cost.',schema({offerId:s}),'computeOffer'),
  read('compute_draft','Compute a typed offer without saving.',schema(offer,required),'computeDraft'),
  read('compare_offers','Rank saved offers with hourly estimates.',schema({}),'compareOffers'),
  read('plan_week','Find fewest minutes to meet a target with nonoverlapping offers; 0 Sunday through 6 Saturday.',schema({target:n(10000,.01),blockedDays:{type:'array',items:{type:'integer',minimum:0,maximum:6},maxItems:7},weekOf:d},['target']),'planWeek'),
  read('ledger_summary','Read aggregate mileage and earnings for the week or quarter.',schema({mode:{type:'string',enum:['week','quarter']},refDate:d},[]),'ledgerSummary'),
  read('check_delete','Preflight destructive operations from specific ledger IDs or all local desk data.',schema({ids:{type:'array',items:s,minItems:1},expectedVersion:version},['expectedVersion']),'checkDelete'),
  review('add_offer','Propose saving an offer; read the current version first. Browser asks before executing.',schema({...offer,expectedVersion:version},[...required,'expectedVersion']),'addOffer'),
  review('update_offer','Propose updating an offer; review final values and version before changing data.',schema({...offer,offerId:s,expectedVersion:version},[...required,'offerId','expectedVersion']),'updateOffer'),
  review('set_vehicle_costs','Propose cost inputs; wear inputs in cents per mile. Read current version first.',schema({...config,expectedVersion:version},['expectedVersion','mode']),'setVehicleCosts'),
  review('set_floor','Propose changing the hourly floor in USD, with current version.',schema({floor:config.floor,expectedVersion:version}),'setFloor'),
  review('log_block','Propose logging actual route miles, total miles and total minutes; read version first.',schema({date:d,pay:offer.pay,routeMiles:offer.routeMiles,miles:n(2500),minutes:n(2640,1),station:s,expectedVersion:version},['date','pay','routeMiles','miles','minutes','expectedVersion']),'logBlock'),
  review('delete_ledger_entries','Delete exact ledger entry IDs after checking and browser review.',schema({ids:{type:'array',items:s,minItems:1},expectedVersion:version}),'deleteLedger'),
  review('clear_all_data','Clear the desk only, not BYOK profiles, after checking and browser review.',schema({expectedVersion:version}),'clearAll'),
 ];
}

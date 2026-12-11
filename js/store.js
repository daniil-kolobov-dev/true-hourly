const key='true-hourly:driver-desk:v1';
const fresh=()=>({version:0,offers:[],ledger:[],cost:null,target:null,blocked:[],periodDate:null});
export function makeStore(storage){
 let current=fresh();
 const load=()=>{try{const p=JSON.parse(storage?.getItem(key)??'null');if(Number.isInteger(p?.version)&&Array.isArray(p.offers)&&Array.isArray(p.ledger)&&p.version>=current.version) current={...fresh(),...p};}catch{ /* storage unavailable; keep session state */ }};
 return {read(){load();return structuredClone(current);},change(fn,expectedVersion){
   load(); if(expectedVersion!==undefined&&expectedVersion!==current.version) return {ok:false,reason:'Data changed since review. Read the current version and try again.'};
   const copy=structuredClone(current);
   try{fn(copy);}catch(e){return {ok:false,reason:e.message};}
   copy.version++; current=copy; let persisted=false;
   try{if(storage){storage.setItem(key,JSON.stringify(copy));persisted=true;}}catch{ /* memory only */ }
   return {ok:true,version:copy.version,persisted};
 }};
}

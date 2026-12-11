import { money } from './calc.js';
const day=d=>d.toISOString().slice(0,10);
export const today=(d=new Date())=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map((x,i)=>String(x).padStart(i?2:4,'0')).join('-');
export function validDay(value){return typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && day(new Date(value))===value;}
export function period(date,mode){
 if(!validDay(date)) throw new RangeError('Enter a valid date.');
 const d=new Date(date+'T12:00Z'), y=d.getUTCFullYear(), q=3*Math.floor(d.getUTCMonth()/3);
 if(mode==='quarter') return [day(new Date(Date.UTC(y,q,1))),day(new Date(Date.UTC(y,q+3,0)))];
 d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7)); const start=day(d); d.setUTCDate(d.getUTCDate()+6); return [start,day(d)];
}
export function totals(rows,[start,end]){
 const acc={count:0,routeMiles:0,miles:0,minutes:0,pay:0,net:0};
 for(const r of rows) if(r.date>=start && r.date<=end){ acc.count++; for(const k of ['routeMiles','miles','minutes','pay','net']) acc[k]+=r[k]; }
 for(const k in acc) acc[k]=money(acc[k]); return acc;
}
export function csv(rows){
 const cell=v=>'"'+(/^[\s]*[=+@-]/.test(v??'')?"'":'')+String(v??'').replaceAll('"','""')+'"';
 return ['date,route_miles,total_vehicle_miles,total_minutes,pay_usd,net_before_tax_usd,station',...rows.map(r=>[r.date,r.routeMiles,r.miles,r.minutes,r.pay,r.net,cell(r.station)].join(','))].join('\r\n')+'\r\n';
}

import { number, money } from './calc.js';
const cents = n => Math.round(n * 100);
export function plan(offers,target,blockedDays=[],range=['0000','9999']) {
  const goal=cents(number(target,'weekly target',.01,10000));
  const rows=offers.filter(o=>o.net>0 && o.date>=range[0] && o.date<=range[1] && !blockedDays.includes(new Date(o.date+'T12:00Z').getUTCDay()))
    .map(o=>{const start=Date.parse(`${o.date}T${o.time??'09:00'}:00Z`)/60000-(o.commuteMinutes??0);return {...o,start,end:start+o.minutes};}).sort((a,b)=>a.end-b.end);
  if (rows.length>18) throw new RangeError('Plan at most 18 offers in one week.');
  const states=[new Map([[0,{ids:[],net:0,minutes:0}]])];
  rows.forEach((o,i)=>{
    let j=i; while(j>0 && rows[j-1].end>o.start) --j;
    const next=new Map(states[i]);
    for(const p of states[j].values()) {
      if(p.net>=goal) continue;
      const net=p.net+cents(o.net), minutes=p.minutes+o.minutes, key=Math.min(net,goal), old=next.get(key);
      if(!old || minutes<old.minutes || (minutes===old.minutes && old.net<net)) next.set(key,{ids:[...p.ids,o.id],net,minutes});
    }
    states.push(next);
  });
  const end=states.at(-1);
  const best=end.get(goal)??[...end.values()].reduce((a,b)=>b.net>a.net?b:a);
  return {...best,net:money(best.net/100),target,met:best.net>=goal};
}

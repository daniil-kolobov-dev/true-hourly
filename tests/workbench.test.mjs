import test from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../js/planner.js';
import { totals, csv, period } from '../js/ledger.js';
import { makeStore } from '../js/store.js';
import { guardRequest } from '../js/egress-guard.js';
const offers=[{id:'A',date:'2026-12-14',time:'09:00',minutes:90,net:50},{id:'B',date:'2026-12-15',time:'10:00',minutes:40,net:65},{id:'C',date:'2026-12-16',time:'09:00',minutes:59,net:90},{id:'D',date:'2026-12-16',time:'09:20',minutes:55,net:65}];
test('DP finds least minutes, excludes Tuesday and overlapping shifts',()=>{
 const r=plan(offers,135,[2]); assert.deepEqual(r.ids,['A','C']); assert.equal(r.minutes,149); assert.equal(r.met,true);
 const low=plan(offers,400,[2]); assert.equal(low.net,140); assert.equal(low.met,false);
});
test('consecutive-day intervals overlap across midnight',()=>{
 const r=plan([{id:'A',date:'2026-12-14',time:'23:50',minutes:50,net:70},{id:'B',date:'2026-12-15',time:'00:30',minutes:40,net:50}],100);
 assert.equal(r.met,false);
});
test('week is Monday–Sunday and CSV excludes estimated commute from route mileage',()=>{
 const rows=[{date:'2026-12-07',routeMiles:4,miles:6,minutes:73,pay:15,net:10,station:'=unsafe'}, {date:'2026-12-06',routeMiles:3,miles:3,minutes:35,pay:9,net:8}];
 const range=period('2026-12-11','week'); assert.deepEqual(range,['2026-12-07','2026-12-13']);
 assert.deepEqual(period('2026-12-11','quarter'),['2026-10-01','2026-12-31']);
 assert.deepEqual(totals(rows,range),{count:1,routeMiles:4,miles:6,minutes:73,pay:15,net:10});
 assert.match(csv(rows),/2026-12-07,4,6,73,15,10,"'=unsafe"/);
});
test('store snapshots and versions reject stale reviewed changes',()=>{
 const data=new Map();const backing={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}; const s=makeStore(backing);
 assert.equal(s.change(x=>x.offers.push({id:'one'}),0).ok,true);
 assert.equal(s.change(x=>x.offers=[],0).ok,false); const observed=s.read(); observed.offers.length=0;
 assert.equal(makeStore(backing).read().offers.length,1);
});
test('guard blocks private values, obvious PII and any noncanonical request',()=>{
 const peer='mile_cost_desk'; const p=[37.5,400];
 assert.equal(guardRequest(peer,'Fuel price: Midwest',p).ok,true);
 for(const q of ['Fuel price: Midwest $400','Vehicle MPG: 2017 Toyota Prius 37.50','Fuel price: me@example.com','Send account details','Fuel price: Midwest １２３']) assert.equal(guardRequest(peer,q,p).ok,false,q);
 assert.equal(guardRequest('station_desk','Typical block: AM',[1]).ok,true);
 assert.equal(guardRequest('unknown','Typical block: AM',[]).ok,false);
});

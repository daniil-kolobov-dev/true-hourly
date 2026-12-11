import test from 'node:test';
import assert from 'node:assert/strict';
import { trueHourly, costPerMile, mileageRate } from '../js/calc.js';
const offer = {pay:72,hours:3,routeMiles:65,commuteMiles:10,commuteMinutes:18,overrunMinutes:15};
test('round trip miles and minutes are included; tax reserve is separate', () => {
 const r = trueHourly(offer,{mode:'irs',irsCents:76,floor:15,taxPercent:15.3,taxablePercent:92.35});
 assert.deepEqual([r.miles,r.minutes,r.vehicle,r.net,r.hourly,r.tax,r.verdict],[85,231,64.6,7.4,1.92,1.05,'below']);
});
test('actual vehicle costs add fuel, maintenance and depreciation once',()=> {
 assert.equal(costPerMile({mode:'actual',mpg:30,gasPrice:3,maintenance:7,depreciation:13}),.3);
});
test('rounding does not change a floor verdict',()=> {
 assert.equal(trueHourly({...offer,pay:14.999,hours:1,routeMiles:0,commuteMiles:0,commuteMinutes:0,overrunMinutes:0},{mode:'irs',irsCents:76,floor:15}).verdict,'near');
});
test('loss makes no reserve; rejects a zero duration and invalid numbers',()=>{
 assert.equal(trueHourly({...offer,pay:0},{mode:'irs',irsCents:76,taxPercent:15.3,taxablePercent:92.35}).tax,0);
 assert.throws(()=>trueHourly({...offer,hours:0},{mode:'irs',irsCents:76}),/hours/);
 assert.throws(()=>costPerMile({mode:'actual',mpg:0,gasPrice:3,maintenance:0,depreciation:0}),/mpg/);
});
test('IRS cost proxy respects both published effective date ranges',()=> {
 const rows=[{from:'2026-01-01',to:'2026-06-30',centsPerMile:72.5},{from:'2026-07-01',to:'2026-12-31',centsPerMile:76}];
 assert.equal(mileageRate(rows,'2026-06-30').centsPerMile,72.5);
 assert.equal(mileageRate(rows,'2026-07-01').centsPerMile,76);
 assert.equal(mileageRate(rows,'2027-01-01'),null);
});

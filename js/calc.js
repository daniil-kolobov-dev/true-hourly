export function number(value, field, min = 0, max = 100000) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new RangeError(`${field}: enter a number from ${min} to ${max}.`);
  return value;
}
export const money = n => Math.round((n + Math.sign(n) * Number.EPSILON) * 100) / 100;
export function mileageRate(rows, day) { return rows.find(r => r.from <= day && day <= r.to) ?? null; }
export function costPerMile(c) {
  if (c.mode === 'irs') return number(c.irsCents,'mileage rate',0,400) / 100;
  if (c.mode !== 'actual') throw new RangeError('Choose a cost mode.');
  return ((100 * number(c.gasPrice,'gas price',0,30) / number(c.mpg,'mpg',1,300)) + number(c.maintenance,'maintenance',0,400) + number(c.depreciation,'depreciation',0,400)) / 100;
}
export function trueHourly(o, c) {
  const pay = number(o.pay,'pay',0,10000);
  const miles = number(o.routeMiles,'route miles',0,1500) + 2 * number(o.commuteMiles ?? 0,'one-way commute miles',0,500);
  const minutes = Math.round(number(o.hours,'scheduled hours',1/60,24)*60 + 2 * number(o.commuteMinutes ?? 0,'one-way commute minutes',0,600) + number(o.overrunMinutes ?? 0,'overrun minutes',0,600));
  const perMile = costPerMile(c), vehicle = money(perMile * miles), net = money(pay - vehicle), raw = (pay - vehicle) * 60 / minutes;
  const floor = number(c.floor ?? 0,'hourly floor',0,10000);
  const tax = money(Math.max(0,net) * number(c.taxPercent ?? 0,'tax percentage',0,100) * number(c.taxablePercent ?? 0,'taxable share',0,100) / 10000);
  return {pay, miles, minutes, perMile, vehicle, net, hourly:money(raw), tax, afterReserve:money(net-tax), verdict:raw >= floor ? 'above' : raw >= floor*.9 ? 'near' : 'below'};
}

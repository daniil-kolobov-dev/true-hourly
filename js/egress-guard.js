// Fail closed: only purpose-specific, non-free-form requests to the two approved networks.
export const regions=['U.S.','East Coast','New England','Central Atlantic','Lower Atlantic','Midwest','Gulf Coast','Rocky Mountain','West Coast','West Coast less California'];
const pii=/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s.()-]*){9,}|https?:|\b[0-9]{1,6}\s+[\w -]+\s+(?:Street|Avenue|Road|Boulevard|Lane|Drive)\b/i;
const num=/\d+(?:,\d{3})*(?:\.\d+)?/g;
export function guardRequest(peer,request,privateValues=[],vehicles=[]){
 const refusal=reason=>({ok:false,reason});
 if(typeof request!=='string'||request.length>140||!request.length||/[^\x20-\x7e]/.test(request)) return refusal('Use a short plain-text public lookup.');
 if(pii.test(request)) return refusal('This request looks like it contains personal contact information.');
 const values=new Set(privateValues.filter(v=>typeof v==='number'&&Number.isFinite(v)&&v!==0));
 if([...request.matchAll(num)].some(m=>values.has(Number(m[0].replaceAll(',',''))))) return refusal('A number in this request matches a private value. It was not sent.');
 if(peer==='mile_cost_desk'&&(request==='Business mileage rate' || regions.some(r=>request===`Fuel price: ${r}`) || vehicles.some(v=>request===`Vehicle MPG: ${v}`))) return {ok:true,request};
 if(peer==='station_desk'&&['Typical block: AM','Typical block: PM','Public station facts','Open observation form'].includes(request)) return {ok:true,request};
 return refusal('Not an approved public lookup. Remove free text and use the fixed request shown on the desk.');
}

/** Dependency-free session budget guard. Prices are ceilings supplied by the caller. */
export function installMeter({target=globalThis,router,price,cap=.05,maxOutput=800,onUpdate=()=>{},scope=()=> 'Assistant'}){
 const original=target.fetch, real=original.bind(target), enc=new TextEncoder();
 let spent=0,held=0,tokens=0,estimated=0,last='Ready'; const pending=new Set(), lines=[];
 const snapshot=()=>({cap,spent,held,tokens,estimated,last,lines:[...lines]});
 const update=()=>onUpdate(snapshot());
 const reject=reason=> {last=reason;update();return new Response(reason,{status:429,headers:{'Content-Type':'text/plain'}});};
 target.fetch=async function(input,init){
  const url=new URL(input instanceof Request?input.url:String(input),globalThis.location?.href??'https://unused.invalid');
  const base=String(router()??'').replace(/\/$/,'');
  if(url.href!==base+'/chat/completions')return real(input,init);
  let body;try{body=JSON.parse(init?.body??await input.clone().text());}catch{return reject('Budget guard blocked an unreadable model request.');}
  if(!body?.model||!Array.isArray(body.messages))return reject('Budget guard blocked a missing model or message list.');
  let rates;try{rates=await price(body.model,base);}catch{rates=null;}
  if(!rates||![rates.input,rates.output].every(n=>Number.isFinite(n)&&n>=0)) return reject('Budget guard blocked this model: no verified price ceiling. Pick a priced model or keep using the no-key tools.');
  const label=scope(), max=Math.min(maxOutput, Number(body.max_completion_tokens||body.max_tokens)||maxOutput);
  if(!Number.isInteger(max)||max<1)return reject('Budget guard blocked an invalid output limit.');
  delete body.max_completion_tokens; body.max_tokens=max;
  if(body.stream && !base.includes('otari.ai'))body.stream_options={...body.stream_options,include_usage:true};
  const raw=JSON.stringify(body), bytes=enc.encode(raw).byteLength;
  const ceiling=(bytes+256)*rates.input+max*rates.output;
  if(spent+held+ceiling>cap+Number.EPSILON)return reject(`You set a $${cap.toFixed(3)} session cap. This request would exceed it.`);
  held+=ceiling; last='Reserved before calling the router'; update();
  const newInit={body:raw,credentials:'omit',redirect:'error'};
  let resp;try{resp=await (input instanceof Request ? real(new Request(input,{...init,...newInit})) : real(input,{...init,...newInit}));}
  catch(e){last='No final usage; reservation retained';update();throw e;}
  if(!resp.ok){last=`Router returned ${resp.status}; reservation retained`;update();return resp;}
  const track=async()=>{
   let usage=null, chars=0;
   try{
    if((resp.headers.get('content-type')??'').includes('text/event-stream')){
     const reader=resp.clone().body.pipeThrough(new TextDecoderStream()).getReader(); let rest='';
     for(;;){const r=await reader.read();if(r.done)break; rest+=r.value;const rows=rest.split('\n');rest=rows.pop();if(rest.length>1_000_000){await reader.cancel();break;}
      for(const line of rows){if(!line.startsWith('data:'))continue;try{const j=JSON.parse(line.slice(5));if(j.usage)usage=j.usage;const d=j.choices?.[0]?.delta;if(d)chars+=JSON.stringify(d).length;}catch{ /* [DONE] or invalid row */ }}
     }
    }else{const j=await resp.clone().json();usage=j.usage;chars=JSON.stringify(j.choices??[]).length;}
   }catch{ /* treat absence of usage conservatively */ }
   const a=usage?.prompt_tokens, b=usage?.completion_tokens;
   if(Number.isSafeInteger(a)&&a>=0&&Number.isSafeInteger(b)&&b>=0){const charge=Math.max(a*rates.input+b*rates.output,Number(usage.cost)||0);held=Math.max(0,held-ceiling);spent+=charge; tokens+=a+b;lines.push({label,tokens:a+b,dollars:charge,estimated:false});last='Usage reported by router';}
   else{const count=Math.ceil((bytes+chars)/4);estimated+=count;lines.push({label,tokens:count,dollars:ceiling,estimated:true});last='Estimated tokens; cost reservation retained';}
   if(lines.length>20)lines.shift();update();
  };
  const job=track();pending.add(job);void job.finally(()=>pending.delete(job));return resp;
 };
 update();
 return {snapshot,setCap(value){if(!Number.isFinite(value)||value<0||value>10)throw new RangeError('Use a session cap between $0 and $10.');cap=value;update();},settled:()=>Promise.all([...pending]),close(){target.fetch=original;}};
}

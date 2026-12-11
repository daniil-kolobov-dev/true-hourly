import test from 'node:test';
import assert from 'node:assert/strict';
import { installMeter } from '../vendor/byok-meter.js';
const router='https://model.example/v1', payload={method:'POST',body:JSON.stringify({model:'example',messages:[{content:'x'}],stream:true})};
const sse='data: {"choices":[{"delta":{"content":"abc"}}]}\n\ndata: {"usage":{"prompt_tokens":7,"completion_tokens":3}}\n\ndata: [DONE]\n\n';
test('reserves before fetch, reconciles usage, and never sends a denied call', async()=>{
 let calls=0;
 const ctx={fetch:async(_url,init)=>{calls++;assert.equal(JSON.parse(init.body).max_tokens,10);return new Response(sse,{headers:{'content-type':'text/event-stream'}});}};
 const meter=installMeter({target:ctx,router:()=>router,price:async()=>({input:.001,output:.001}),cap:1,maxOutput:10});
 const resp=await ctx.fetch(router+'/chat/completions',payload); assert.equal(await resp.text(),sse);
 await meter.settled(); assert.equal(meter.snapshot().tokens,10); assert.equal(meter.snapshot().spent,.01);
 meter.setCap(.01); const denied=await ctx.fetch(router+'/chat/completions',payload); assert.equal(denied.status,429);assert.match(await denied.text(),/cap/);assert.equal(calls,1);
});
test('retains a reservation on ambiguous router failure; ignores non-router requests',async()=>{
 const ctx={fetch:async url=>{if(url.startsWith(router))throw new TypeError('unexpected disconnect');return new Response('public');}};
 const meter=installMeter({target:ctx,router:()=>router,price:async()=>({input:.0001,output:.0001}),cap:1});
 assert.equal(await (await ctx.fetch('https://other.example/index.json')).text(),'public');
 await assert.rejects(ctx.fetch(router+'/chat/completions',payload)); assert.ok(meter.snapshot().held>0);
});

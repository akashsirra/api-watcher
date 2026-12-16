import {checkTarget,targetFor,stats,scanAccess} from "./uptime.ts";
function eq(a:unknown,b:unknown){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error("Assertion failed");}
Deno.test("unapproved targets never reach network",async()=>{
  let calls=0;const fake=(async()=>{calls++;return new Response("ok");}) as typeof fetch;
  eq(targetFor("example-api"),undefined);
  try{await checkTarget("https://example.com",fake);throw Error("unexpected success");}catch(e){eq((e as Error).message,"Unapproved target");}
  eq(calls,0);
});
Deno.test("approved probe uses fixed GET and refuses redirects",async()=>{
  const fake=(async(url,init)=>{eq(url,"https://akashsirra.github.io/");eq(init?.method,"GET");eq(init?.redirect,"manual");eq(Boolean(init?.signal),true);return new Response(null,{status:302,headers:{location:"https://example.com"}});}) as typeof fetch;
  const r=await checkTarget("ash-portfolio",fake);eq(r.ok,false);eq(r.status_code,302);
});
Deno.test("successful and failed probes preserve health semantics",async()=>{
  const ok=(async()=>new Response("ok")) as typeof fetch;
  eq((await checkTarget("forgeai-web",ok)).ok,true);
  const bad=(async()=>{throw Error("private details");}) as typeof fetch;
  const r=await checkTarget("forgeai-web",bad);eq(r.ok,false);eq(r.error,"request_failed");
});
Deno.test("stats distinguish no samples and failed probes",()=>{
  eq(stats([]),{checks:0,uptime:null,avg_latency:null});
  eq(stats([{ok:true,latency_ms:100},{ok:false,latency_ms:400}]),{checks:2,uptime:50,avg_latency:100});
});
Deno.test("uptime scanner requires the private token",async()=>{
  const token="a".repeat(64);eq(await scanAccess(undefined,null),503);eq(await scanAccess(token,null),401);eq(await scanAccess(token,"Bearer "+"b".repeat(64)),401);eq(await scanAccess(token,"Bearer "+token),200);
});

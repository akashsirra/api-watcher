// Owner-operated monitoring only. No user-supplied destinations, headers, or methods.
export const TARGETS = Object.freeze([
  Object.freeze({slug:"ash-portfolio",name:"Akash portfolio",url:"https://akashsirra.github.io/"}),
  Object.freeze({slug:"forgeai-web",name:"ForgeAI",url:"https://forgeai-dun.vercel.app/"}),
]);
export type Target = typeof TARGETS[number];
export function targetFor(slug:string|null){return TARGETS.find(t=>t.slug===slug);}
export async function checkTarget(slug:string,fetcher:typeof fetch=fetch){
  const t=targetFor(slug);
  if(!t)throw new Error("Unapproved target");
  const start=performance.now();
  try{
    const response=await fetcher(t.url,{method:"GET",redirect:"manual",signal:AbortSignal.timeout(10000),headers:{"user-agent":"API-Watcher-Uptime/2.0"}});
    await response.body?.cancel();
    return {ok:response.status===200,status_code:response.status,latency_ms:Math.round(performance.now()-start),error:null};
  }catch{
    return {ok:false,status_code:null,latency_ms:Math.round(performance.now()-start),error:"request_failed"};
  }
}
export function stats(rows:{ok:boolean,latency_ms:number|null}[]){
  const valid=rows.filter(r=>r.ok&&typeof r.latency_ms==="number"&&Number.isFinite(r.latency_ms)&&r.latency_ms>=0);
  return {checks:rows.length,uptime:rows.length?Math.round(rows.filter(r=>r.ok).length/rows.length*10000)/100:null,avg_latency:valid.length?Math.round(valid.reduce((a,r)=>a+r.latency_ms!,0)/valid.length):null};
}
export async function scanAccess(expected:string|undefined,header:string|null){
  if(!expected||expected.length<32)return 503;
  if(!header?.startsWith("Bearer ")||header.length>512)return 401;
  const hash=async(v:string)=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)));
  const [a,b]=await Promise.all([hash(expected),hash(header.slice(7))]);
  let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
  return diff===0?200:401;
}

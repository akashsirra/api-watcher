import {createClient} from "npm:@supabase/supabase-js@2";
import {targetFor,stats} from "../_shared/uptime.ts";
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
Deno.serve(async(req)=>{
  if(req.method!=="GET")return new Response("GET required",{status:405});
  const q=new URL(req.url).searchParams,t=targetFor(q.get("slug")),metric=q.get("metric")??"uptime";
  if(!t||!["uptime","latency"].includes(metric))return new Response("Monitor not found",{status:404});
  const {data:m,error}=await db.from("monitors").select("id").eq("slug",t.slug).eq("enabled",true).maybeSingle();
  if(error)return new Response("Service unavailable",{status:503});
  if(!m)return new Response("Monitor not found",{status:404});
  const {data:rows,error:readError}=await db.from("uptime_checks").select("ok,latency_ms").eq("monitor_id",m.id).gte("checked_at",new Date(Date.now()-86400000).toISOString()).order("checked_at",{ascending:false}).limit(1000);
  if(readError)return new Response("Service unavailable",{status:503});
  const s=stats(rows??[]),value=metric==="uptime"?(s.uptime===null?"no data":s.uptime+"%"):(s.avg_latency===null?"no data":s.avg_latency+" ms");
  const color=s.uptime===null?"#777":s.uptime===100?"#398348":"#a56b20";
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="156" height="20" role="img"><title>${metric}: ${value}</title><rect width="65" height="20" fill="#555"/><rect x="65" width="91" height="20" fill="${color}"/><text x="32" y="14" text-anchor="middle" font-size="11" fill="white">${metric}</text><text x="110" y="14" text-anchor="middle" font-size="11" fill="white">${value}</text></svg>`;
  return new Response(svg,{headers:{"content-type":"image/svg+xml; charset=utf-8","cache-control":"public, max-age=60","x-content-type-options":"nosniff"}});
});

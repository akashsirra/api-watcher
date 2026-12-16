import {createClient} from "npm:@supabase/supabase-js@2";
import {targetFor,stats} from "../_shared/uptime.ts";
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
Deno.serve(async(req)=>{
  if(req.method!=="GET")return Response.json({error:"GET required"},{status:405});
  const t=targetFor(new URL(req.url).searchParams.get("slug"));
  if(!t)return Response.json({error:"Monitor not found"},{status:404});
  const {data:m,error}=await db.from("monitors").select("id,last_status,last_latency_ms,last_checked_at").eq("slug",t.slug).eq("enabled",true).maybeSingle();
  if(error)return Response.json({error:"Service unavailable"},{status:503});
  if(!m)return Response.json({error:"Monitor not found"},{status:404});
  const {data:rows,error:readError}=await db.from("uptime_checks").select("ok,latency_ms").eq("monitor_id",m.id).gte("checked_at",new Date(Date.now()-86400000).toISOString()).order("checked_at",{ascending:false}).limit(1000);
  if(readError)return Response.json({error:"Service unavailable"},{status:503});
  return Response.json({monitor:{...t,last_status:m.last_status,last_latency_ms:m.last_latency_ms,last_checked_at:m.last_checked_at},stats:stats(rows??[])},{headers:{"cache-control":"public, max-age=60"}});
});

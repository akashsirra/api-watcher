import {createClient} from "npm:@supabase/supabase-js@2";
import {TARGETS,checkTarget,scanAccess} from "../_shared/uptime.ts";
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
Deno.serve(async(req)=>{
  if(req.method!=="POST")return Response.json({error:"POST required"},{status:405});
  const auth=await scanAccess(Deno.env.get("WATCHER_SCAN_TOKEN"),req.headers.get("authorization"));
  if(auth!==200)return Response.json({error:auth===503?"Scanner not configured":"Unauthorized"},{status:auth});
  const results=[];
  for(const target of TARGETS){
    try{
      const {data:m,error}=await db.from("monitors").select("id,slug").eq("slug",target.slug).eq("enabled",true).maybeSingle();
      if(error||!m)throw new Error("monitor_missing");
      const result=await checkTarget(target.slug);
      const checkedAt=new Date().toISOString();
      const {error:saveError}=await db.rpc("record_approved_uptime_check",{p_monitor_id:m.id,p_checked_at:checkedAt,p_ok:result.ok,p_status_code:result.status_code,p_latency_ms:result.latency_ms,p_error:result.error});
      if(saveError)throw new Error("write_failed");
      results.push({slug:target.slug,...result,checkedAt});
    }catch{results.push({slug:target.slug,error:"monitor_check_failed",persisted:false});}
  }
  const failed=results.filter(r=>r.persisted===false).length;
  return Response.json({failed,results},{status:failed?502:200});
});

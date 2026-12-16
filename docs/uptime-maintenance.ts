// Temporary containment for the unfinished uptime subsystem. No database access or outbound network requests.
Deno.serve(() => Response.json({error:"Uptime monitoring is temporarily unavailable for maintenance."},{status:503,headers:{"cache-control":"no-store"}}));

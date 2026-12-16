// Arbitrary customer-supplied URLs are not supported by this MVP.
Deno.serve(()=>Response.json({error:"Custom monitor creation is temporarily unavailable."},{status:503,headers:{"cache-control":"no-store"}}));

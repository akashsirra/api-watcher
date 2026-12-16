// Hash both inputs before comparing fixed-length digests.
export async function scanAccess(expected:string|undefined,header:string|null):Promise<number>{
  if(!expected || expected.length<32)return 503;
  if(!header?.startsWith("Bearer ")||header.length>512)return 401;
  const digest=async(s:string)=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
  const [a,b]=await Promise.all([digest(expected),digest(header.slice(7))]);
  let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
  return diff===0?200:401;
}
export function cleanText(html:string):string{
  return html.replace(/<!--[\s\S]*?-->/g," ").replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/\s+/g," ").trim();
}

export function sourceByteLimit(slug:string):number{
  return slug==="stripe"?12_000_000:2_000_000;
}
export class SourceError extends Error {
  constructor(readonly code:string){super(code);}
}
export async function readSourceText(response:Response,slug:string):Promise<string>{
  if(!response.ok) {
    await response.body?.cancel();
    throw new SourceError("upstream_http_"+response.status);
  }
  const reader=response.body?.getReader();
  if(!reader)throw new SourceError("empty_response");
  const decoder=new TextDecoder();let size=0;
  const chunks:string[]=[];
  try {
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>sourceByteLimit(slug)){await reader.cancel();throw new SourceError("response_too_large");}
      chunks.push(decoder.decode(value,{stream:true}));
    }
    chunks.push(decoder.decode());
  }finally{reader.releaseLock();}
  const html=chunks.join("");
  // Stripe's full document includes a large client-side data payload.
  // Prefer visible main content when present; do not hash script/style data.
  const main=slug==="stripe"?html.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i)?.[1]:undefined;
  const content=cleanText(main??html);
  if(content.length<100)throw new SourceError("insufficient_content");
  if(slug==="stripe"&&!/changelog|breaking changes|api version/i.test(content))throw new SourceError("unexpected_content");
  return content;
}
export function safeSourceError(error:unknown):string{
  if(error instanceof SourceError)return error.code;
  if(error instanceof Error&&(error.name==="TimeoutError"||error.name==="AbortError"))return "fetch_timeout";
  return "source_check_failed";
}

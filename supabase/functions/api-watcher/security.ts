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

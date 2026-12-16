import {scanAccess,cleanText,readSourceText,safeSourceError,sourceByteLimit} from "./security.ts";
function equal(actual:unknown,expected:unknown){if(actual!==expected)throw new Error("Assertion failed: "+JSON.stringify(actual)+" != "+JSON.stringify(expected));}
const token="a".repeat(48);
Deno.test("missing or weak configuration fails closed",async()=>{equal(await scanAccess(undefined,null),503);equal(await scanAccess("weak","Bearer weak"),503);});
Deno.test("missing and invalid credentials are denied",async()=>{for(const header of [null,"Basic "+token,"Bearer wrong","Bearer "+"b".repeat(48),"Bearer "+"a".repeat(600)])equal(await scanAccess(token,header),401);});
Deno.test("only the configured token succeeds",async()=>{equal(await scanAccess(token,"Bearer "+token),200);});
Deno.test("non-content markup does not cause changes",()=>{equal(cleanText('<main>Hello <script>random()</script><style>x</style><!--noise--><noscript>noise</noscript> world &amp; API</main>'),"Hello world & API");});
Deno.test("real changes remain distinguishable",()=>{if(cleanText("<p>v1</p>")===cleanText("<p>v2</p>"))throw new Error("Change lost");});

const stripeMain="<main><h1>Stripe API changelog</h1><p>"+ "New API release notes. ".repeat(10)+"</p></main>";
Deno.test("Stripe accepts a large document but hashes visible content",async()=>{
  const html="<html><script>"+ "x".repeat(2_100_000)+"</script>"+stripeMain+"</html>";
  equal(await readSourceText(new Response(html),"stripe"),cleanText(stripeMain));
  try{await readSourceText(new Response(html),"github");throw Error("Expected rejection");}catch(e){equal(safeSourceError(e),"response_too_large");}
});
Deno.test("Stripe remains bounded and rejects unexpected content",async()=>{
  equal(sourceByteLimit("stripe"),12_000_000);
  try{await readSourceText(new Response("x".repeat(12_000_001)),"stripe");throw Error("Expected rejection");}catch(e){equal(safeSourceError(e),"response_too_large");}
  try{await readSourceText(new Response("Not the expected page. ".repeat(12)),"stripe");throw Error("Expected rejection");}catch(e){equal(safeSourceError(e),"unexpected_content");}
});
Deno.test("upstream errors are categorized without exposing private data",async()=>{
  try{await readSourceText(new Response("private text",{status:403}),"stripe");throw Error("Expected rejection");}catch(e){equal(safeSourceError(e),"upstream_http_403");}
  equal(safeSourceError(new DOMException("private text","TimeoutError")),"fetch_timeout");
  equal(safeSourceError(new Error("private text")),"source_check_failed");
});

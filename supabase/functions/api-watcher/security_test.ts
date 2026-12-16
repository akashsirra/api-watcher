import {scanAccess,cleanText} from "./security.ts";
function equal(actual:unknown,expected:unknown){if(actual!==expected)throw new Error("Assertion failed: "+JSON.stringify(actual)+" != "+JSON.stringify(expected));}
const token="a".repeat(48);
Deno.test("missing or weak configuration fails closed",async()=>{equal(await scanAccess(undefined,null),503);equal(await scanAccess("weak","Bearer weak"),503);});
Deno.test("missing and invalid credentials are denied",async()=>{for(const header of [null,"Basic "+token,"Bearer wrong","Bearer "+"b".repeat(48),"Bearer "+"a".repeat(600)])equal(await scanAccess(token,header),401);});
Deno.test("only the configured token succeeds",async()=>{equal(await scanAccess(token,"Bearer "+token),200);});
Deno.test("non-content markup does not cause changes",()=>{equal(cleanText('<main>Hello <script>random()</script><style>x</style><!--noise--><noscript>noise</noscript> world &amp; API</main>'),"Hello world & API");});
Deno.test("real changes remain distinguishable",()=>{if(cleanText("<p>v1</p>")===cleanText("<p>v2</p>"))throw new Error("Change lost");});

import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
const TTL=7*86400;
export function equal(a,b){const x=Buffer.from(a||""),y=Buffer.from(b||"");return x.length===y.length&&timingSafeEqual(x,y)}
const sign=(token,payload)=>createHmac("sha256",token).update("kirw-owner-session:"+payload).digest("base64url");
export function issueSession(token,now=Date.now()){if(!token)throw Error("Owner not configured");const payload=Math.floor(now/1000+TTL)+"."+randomBytes(24).toString("base64url");return payload+"."+sign(token,payload)}
export function validSession(token,value,now=Date.now()){if(!token||typeof value!=="string"||value.length>200)return false;const [exp,nonce,mac,...rest]=value.split(".");return !rest.length&&/^\d+$/.test(exp)&&/^[A-Za-z0-9_-]{32}$/.test(nonce||"")&&Number(exp)>now/1000&&Number(exp)<=now/1000+TTL&&equal(mac,sign(token,exp+"."+nonce))}
export function sessionCookie(value,maxAge=TTL){return "__Host-kirw_owner="+value+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+maxAge}
export function cookieValue(header=""){return header.split(";").map(x=>x.trim()).find(x=>x.startsWith("__Host-kirw_owner="))?.slice(18)||""}

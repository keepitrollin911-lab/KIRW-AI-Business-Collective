import test from "node:test";
import assert from "node:assert/strict";
import {fresh,pause,execute} from "../server/automation-core.js";
import {factoryCatalog,factoryProduct,reviewFactory,factoryListing,factoryArchive,cover} from "../server/automation-factory.js";
import {crc32} from "../public/gold-rush/zip.mjs";
function unzip(bytes){const files={};let i=0;while(bytes.readUInt32LE(i)===0x04034b50){const n=bytes.readUInt16LE(i+26),extra=bytes.readUInt16LE(i+28),size=bytes.readUInt32LE(i+18),name=bytes.subarray(i+30,i+30+n).toString(),start=i+30+n+extra,data=bytes.subarray(start,start+size);assert.equal(crc32(data),bytes.readUInt32LE(i+14));files[name]=data.toString();i=start+size;}assert.equal(bytes.readUInt32LE(i),0x02014b50);return files;}
test("Master GO outputs automatically populate factory; review gates exact ZIPs and listing",()=>{
 const s=fresh();pause(s,false);const run=execute(s,{scope:"all",key:"factory-test",topic:"Mobile business"});
 const catalog=factoryCatalog(s);assert.ok(catalog.products.length>=2);
 for(const division of ["digital","prompts"]){
  const p=factoryProduct(s,run.id,division);assert.equal(p.costCents,0);assert.equal(p.externalActions,false);assert.equal(p.quality.failures,0);assert.ok(p.workers.length>0);assert.match(p.cover,/<svg/);
  assert.throws(()=>factoryArchive(s,run.id,division,"buyer"),/review/);
  assert.throws(()=>reviewFactory(s,run.id,division,{fingerprint:"stale",approved:true}),/fingerprint/);
  const review={fingerprint:p.fingerprint,approved:true,reviewedCover:true,reviewedContents:true,reviewedRights:true,reviewedClaims:true};
  assert.equal(reviewFactory(s,run.id,division,review).approved,true);
  const buyer=unzip(factoryArchive(s,run.id,division,"buyer").bytes);assert.deepEqual(Object.keys(buyer),p.files.map(f=>f.name));
  const seller=unzip(factoryArchive(s,run.id,division,"seller").bytes);assert.equal(seller["COVER.svg"],p.cover);assert.ok(seller["LISTING.txt"]);
  const listing=factoryListing(s,run.id,division,{fingerprint:p.fingerprint,priceCents:p.suggestedPriceCents});assert.equal(listing.state,"handoff_ready");assert.equal(listing.productUrl,null);
  reviewFactory(s,run.id,division,{fingerprint:p.fingerprint,approved:false});assert.throws(()=>factoryArchive(s,run.id,division,"buyer"),/review/);
 }
});
test("cover escapes markup and contains no active external resources",()=>{const svg=cover({topic:'<script>alert(1)</script> & "test"',artifacts:{format:"prompts"}});assert.doesNotMatch(svg,/<script|<image|href=/);assert.match(svg,/&lt;script&gt;/);});

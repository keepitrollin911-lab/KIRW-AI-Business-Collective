import test from "node:test";import assert from "node:assert/strict";import {fresh,pause,execute} from "../server/automation-core.js";import {readiness,reviewBuyer} from "../server/automation-packaging.js";import {prepareListing,recordListingLink,retireListing,listingStatus,verifyPayhip,normalizeProductLink} from "../server/automation-storefront.js";
function fixture(){const s=fresh();pause(s,false);const r=execute(s,{scope:"all",key:"store"});return {s,r};}
function approve(s,r,division){const q=readiness(s,r.id,division);reviewBuyer(s,r.id,division,{fingerprint:q.buyer.fingerprint,approved:true,reviewedContents:true,reviewedRights:true,reviewedClaims:true});}
test("store handoff requires approval, preserves exact files and integer price",()=>{const {s,r}=fixture(),input={runId:r.id,division:"digital",priceCents:1900};assert.throws(()=>prepareListing(s,input));approve(s,r,"digital");const x=prepareListing(s,input);assert.equal(x.priceCents,1900);assert.equal(x.files.length,4);assert.equal(x.state,"handoff_ready");assert.ok(!x.description.includes("Seller:"));assert.equal(prepareListing(s,input).id,x.id);assert.throws(()=>prepareListing(s,{...input,priceCents:1.5}));});
test("owner-reported links never imply verified sales or publication",()=>{const {s,r}=fixture();approve(s,r,"digital");const x=prepareListing(s,{runId:r.id,division:"digital",priceCents:0});assert.throws(()=>recordListingLink(s,x.id,{productUrl:"https://payhip.com/b/abc"}));recordListingLink(s,x.id,{productUrl:"https://payhip.com/b/abc",uploadedExactFiles:true,verifiedStorefront:true});assert.equal(listingStatus(s)[0].state,"owner_reported_listed");assert.equal(listingStatus(s)[0].publicationVerified,false);const q=readiness(s,r.id,"digital");reviewBuyer(s,r.id,"digital",{fingerprint:q.buyer.fingerprint,approved:false});assert.equal(listingStatus(s)[0].state,"review_required");retireListing(s,x.id);assert.equal(listingStatus(s)[0].state,"retired");});
test("product link allowlist rejects misleading links",()=>{assert.equal(normalizeProductLink("https://payhip.com/b/Ab12").key,"Ab12");for(const u of ["http://payhip.com/b/abc","https://payhip.com.evil.test/b/a","https://evil.test/b/a","https://evil@payhip.com/b/a","https://payhip.com/b/a?redirect=x","https://payhip.com/product/edit/a"])assert.throws(()=>normalizeProductLink(u));});
test("Payhip read-only coupon connection, no secret returned",async()=>{assert.equal((await verifyPayhip()).state,"not_connected");const r=await verifyPayhip({apiKey:"secret-test",fetcher:async(u,o)=>{assert.equal(u,"https://payhip.com/api/v2/coupons?limit=1&offset=0");assert.equal(o.method,"GET");assert.equal(o.headers["payhip-api-key"],"secret-test");assert.equal(o.redirect,"error");return new Response(JSON.stringify({data:{coupons:[{code:"private"}]}}));}});assert.equal(r.state,"coupon_read_verified");assert.equal(r.productCreation,"unsupported");assert.ok(!JSON.stringify(r).includes("private"));});

test("retired handoffs can be replaced without rewriting historical Payhip matches",async()=>{
 const {ingestEvent,orderStatus,parseEvent}=await import("../server/automation-orders.js");
 const {s,r}=fixture();
 approve(s,r,"digital");
 const original={runId:r.id,division:"digital",priceCents:900};
 const terms={...original,priceCents:1200};
 const link={productUrl:"https://payhip.com/b/Synth12",uploadedExactFiles:true,verifiedStorefront:true};
 const old=prepareListing(s,original);
 assert.throws(()=>prepareListing(s,terms),/retire previous handoff/);
 recordListingLink(s,old.id,link);
 const paid=(id,price)=>parseEvent({id,type:"paid",price,currency:"USD",date:1700000000,items:[{product_key:"Synth12",quantity:1}]});
 const before=paid("synthetic-before",900);
 ingestEvent(s,before,1700000001000);
 retireListing(s,old.id);
 const replacement=prepareListing(s,terms);
 assert.notEqual(replacement.id,old.id);
 assert.equal(replacement.state,"handoff_ready");
 assert.equal(replacement.productUrl,null);
 assert.equal(prepareListing(s,terms).id,replacement.id);
 assert.equal(listingStatus(s).find(l=>l.id===old.id).state,"retired");
 recordListingLink(s,replacement.id,link);
 assert.equal(ingestEvent(s,before).duplicate,true);
 ingestEvent(s,paid("synthetic-after",1200),1700000002000);
 const orders=orderStatus(s);
 assert.deepEqual(orders.map(o=>o.matches[0].listingId),[replacement.id,old.id]);
 assert.ok(orders.every(o=>!o.settlementVerified));
});

test("same-price replacement never returns a retired handoff and still requires current approval",()=>{
 const {s,r}=fixture(), terms={runId:r.id,division:"digital",priceCents:900};
 approve(s,r,"digital");
 const old=prepareListing(s,terms);
 retireListing(s,old.id);
 const q=readiness(s,r.id,"digital");
 reviewBuyer(s,r.id,"digital",{fingerprint:q.buyer.fingerprint,approved:false});
 assert.throws(()=>prepareListing(s,terms),/reviewed first/);
 approve(s,r,"digital");
 const replacement=prepareListing(s,terms);
 assert.notEqual(replacement.id,old.id);
 assert.equal(replacement.state,"handoff_ready");
 assert.equal(prepareListing(s,terms).id,replacement.id);
});

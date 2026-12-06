import test from "node:test";
import assert from "node:assert/strict";
import { validateContentRequest } from "../server/content-engine.js";

const good={sourceUrl:"https://example.com/video",rightsBasis:"owner",title:"My owned tutorial",platforms:["youtube-shorts"]};
test("accepts a complete rights-attested content request",()=>assert.equal(validateContentRequest(good),null));
test("rejects missing rights basis",()=>assert.match(validateContentRequest({...good,rightsBasis:""}),/rights basis/i));
test("rejects non-http source URLs",()=>assert.match(validateContentRequest({...good,sourceUrl:"javascript:alert(1)"}),/HTTP or HTTPS/i));
test("rejects empty platform selection",()=>assert.match(validateContentRequest({...good,platforms:[]}),/platform/i));
test("rejects excessively long titles",()=>assert.match(validateContentRequest({...good,title:"x".repeat(181)}),/3–180/i));
